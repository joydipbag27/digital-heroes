import mongoose from "mongoose";
import Lead from "../Models/leadModel.js";
import User from "../Models/userModel.js";
import { createLeadSchema, assignLeadSchema, updateStatusSchema } from "../validators/leadSchema.js";
import { successResponse, errorResponse } from "../utils/response.js";
import { LEAD_STATUS_TRANSITIONS } from "../utils/leadStatus.js";

// CREATE LEAD
export const createLead = async (req, res) => {
  const { success, data, error } = createLeadSchema.safeParse(req.body);
  if (!success) return errorResponse(res, 400, error.issues[0].message);

  const { name, email, phone, company, message } = data;

  try {
    const lead = await Lead.create({
      name,
      email,
      phone,
      company,
      message,
      createdBy: req.user ? req.user._id : null,
      assignedTo: null,
    });

    return successResponse(res, 201, "Lead created successfully", lead);
  } catch (err) {
    console.error("[createLead] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to create lead. Please try again.");
  }
};

// GET LEADS (LIST WITH PAGINATION, FILTERS, SEARCH, RBAC)
export const getLeads = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, assignedTo, search } = req.query;

    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.max(1, Math.min(parseInt(limit, 10) || 20, 100));
    const skip = (parsedPage - 1) * parsedLimit;

    // 1. RBAC Constraints
    const query = {};
    if (req.user.role === "MEMBER") {
      query.assignedTo = req.user._id;
    } else if (req.user.role === "ADMIN") {
      if (assignedTo) {
        query.assignedTo = assignedTo;
      }
    }

    // 2. Filters
    if (status) {
      query.status = status;
    }

    // 3. Search (case-insensitive regex match on name, email, company)
    if (search) {
      const searchRegex = new RegExp(search, "i");
      query.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { company: searchRegex },
      ];
    }

    const [leads, totalItems] = await Promise.all([
      Lead.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .populate("assignedTo", "username email")
        .populate("createdBy", "username email")
        .lean(),
      Lead.countDocuments(query),
    ]);

    const totalPages = Math.ceil(totalItems / parsedLimit);
    const hasNextPage = parsedPage < totalPages;
    const hasPreviousPage = parsedPage > 1;

    return res.status(200).json({
      success: true,
      message: "Leads fetched successfully",
      data: leads,
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        totalItems,
        totalPages,
        hasNextPage,
        hasPreviousPage,
      },
    });
  } catch (err) {
    console.error("[getLeads] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to fetch leads");
  }
};

// GET LEAD BY ID (WITH RBAC)
export const getLeadById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const lead = await Lead.findById(id)
      .populate("assignedTo", "username email")
      .populate("createdBy", "username email")
      .lean();

    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    // RBAC constraint: MEMBER can only access if they are the assignee
    if (req.user.role === "MEMBER" && (!lead.assignedTo || lead.assignedTo._id.toString() !== req.user._id.toString())) {
      return errorResponse(res, 403, "You do not have permission to view this lead");
    }

    return successResponse(res, 200, "Lead fetched successfully", lead);
  } catch (err) {
    console.error("[getLeadById] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to fetch lead");
  }
};

// ASSIGN LEAD (ADMIN ONLY)
export const assignLead = async (req, res) => {
  const { success, data, error } = assignLeadSchema.safeParse(req.body);
  if (!success) return errorResponse(res, 400, error.issues[0].message);

  const { assignedTo } = data;
  const { id } = req.params;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const [lead, targetUser] = await Promise.all([
      Lead.findById(id),
      User.findById(assignedTo),
    ]);

    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    if (!targetUser) {
      return errorResponse(res, 404, "User not found");
    }

    if (targetUser.role !== "MEMBER") {
      return errorResponse(res, 403, "Leads can only be assigned to MEMBER users");
    }

    lead.assignedTo = targetUser._id;
    await lead.save();

    const populatedLead = await Lead.findById(lead._id)
      .populate("assignedTo", "username email")
      .populate("createdBy", "username email")
      .lean();

    return successResponse(res, 200, "Lead assigned successfully", populatedLead);
  } catch (err) {
    console.error("[assignLead] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to assign lead");
  }
};

// UPDATE LEAD STATUS
export const updateLeadStatus = async (req, res) => {
  const { success, data, error } = updateStatusSchema.safeParse(req.body);
  if (!success) return errorResponse(res, 400, error.issues[0].message);

  const { status } = data;
  const { id } = req.params;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const lead = await Lead.findById(id);
    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    // RBAC: MEMBER can only update if assigned to them. ADMIN can update any.
    if (req.user.role === "MEMBER" && (!lead.assignedTo || lead.assignedTo.toString() !== req.user._id.toString())) {
      return errorResponse(res, 403, "You do not have permission to update this lead's status");
    }

    // Status transition validation
    const currentStatus = lead.status;
    const allowedTransitions = LEAD_STATUS_TRANSITIONS[currentStatus] || [];
    if (!allowedTransitions.includes(status)) {
      return errorResponse(res, 400, `Cannot transition lead from ${currentStatus} to ${status}.`);
    }

    lead.status = status;
    await lead.save();

    const populatedLead = await Lead.findById(lead._id)
      .populate("assignedTo", "username email")
      .populate("createdBy", "username email")
      .lean();

    return successResponse(res, 200, "Lead status updated successfully", populatedLead);
  } catch (err) {
    console.error("[updateLeadStatus] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to update lead status");
  }
};

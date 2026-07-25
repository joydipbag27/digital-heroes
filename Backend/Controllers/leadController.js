import mongoose from "mongoose";
import Lead from "../Models/leadModel.js";
import User from "../Models/userModel.js";
import Note from "../Models/noteModel.js";
import Activity from "../Models/activityModel.js";
import { createLeadSchema, assignLeadSchema, updateStatusSchema, updateLeadSchema, createNoteSchema } from "../validators/leadSchema.js";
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

    await Activity.create({
      leadId: lead._id,
      type: "CREATED",
      description: "Lead created",
      performedBy: req.user ? req.user._id : null,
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

    await Activity.create({
      leadId: lead._id,
      type: "ASSIGNED",
      description: `Lead assigned to ${targetUser.username}`,
      performedBy: req.user._id,
    });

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

    await Activity.create({
      leadId: lead._id,
      type: "STATUS_UPDATED",
      description: `Lead status changed from ${currentStatus} to ${status}`,
      performedBy: req.user._id,
    });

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

// UPDATE LEAD
export const updateLead = async (req, res) => {
  const { success, data, error } = updateLeadSchema.safeParse(req.body);
  if (!success) return errorResponse(res, 400, error.issues[0].message);

  const { id } = req.params;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const lead = await Lead.findById(id);
    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    if (req.user.role === "MEMBER" && (!lead.assignedTo || lead.assignedTo.toString() !== req.user._id.toString())) {
      return errorResponse(res, 403, "You do not have permission to update this lead");
    }

    Object.assign(lead, data);
    await lead.save();

    await Activity.create({
      leadId: lead._id,
      type: "UPDATED",
      description: "Lead details updated",
      performedBy: req.user._id,
    });

    const populatedLead = await Lead.findById(lead._id)
      .populate("assignedTo", "username email")
      .populate("createdBy", "username email")
      .lean();

    return successResponse(res, 200, "Lead updated successfully", populatedLead);
  } catch (err) {
    console.error("[updateLead] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to update lead");
  }
};

// DELETE LEAD
export const deleteLead = async (req, res) => {
  const { id } = req.params;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const lead = await Lead.findById(id);
    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    await Promise.all([
      Note.deleteMany({ leadId: id }),
      Activity.deleteMany({ leadId: id }),
      Lead.findByIdAndDelete(id),
    ]);

    return successResponse(res, 200, "Lead deleted successfully");
  } catch (err) {
    console.error("[deleteLead] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to delete lead");
  }
};

// ADD NOTE TO LEAD
export const addNote = async (req, res) => {
  const { success, data, error } = createNoteSchema.safeParse(req.body);
  if (!success) return errorResponse(res, 400, error.issues[0].message);

  const { text } = data;
  const { id } = req.params;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const lead = await Lead.findById(id).lean();
    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    // RBAC: ADMIN or MEMBER assigned to the lead
    if (req.user.role === "MEMBER" && (!lead.assignedTo || lead.assignedTo.toString() !== req.user._id.toString())) {
      return errorResponse(res, 403, "You do not have permission to add a note to this lead");
    }

    const note = await Note.create({
      leadId: id,
      text,
      createdBy: req.user._id,
    });

    // Log Activity
    await Activity.create({
      leadId: id,
      type: "NOTE_ADDED",
      description: "Added a note",
      performedBy: req.user._id,
    });

    const populatedNote = await Note.findById(note._id)
      .populate("createdBy", "username email")
      .lean();

    return successResponse(res, 201, "Note added successfully", populatedNote);
  } catch (err) {
    console.error("[addNote] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to add note");
  }
};

// GET LEAD NOTES
export const getLeadNotes = async (req, res) => {
  const { id } = req.params;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const lead = await Lead.findById(id).lean();
    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    // RBAC: ADMIN or MEMBER assigned to lead
    if (req.user.role === "MEMBER" && (!lead.assignedTo || lead.assignedTo.toString() !== req.user._id.toString())) {
      return errorResponse(res, 403, "You do not have permission to view notes for this lead");
    }

    const notes = await Note.find({ leadId: id })
      .sort({ createdAt: -1 })
      .populate("createdBy", "username email")
      .lean();

    return successResponse(res, 200, "Notes fetched successfully", notes);
  } catch (err) {
    console.error("[getLeadNotes] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to fetch notes");
  }
};

// GET LEAD ACTIVITIES
export const getLeadActivities = async (req, res) => {
  const { id } = req.params;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return errorResponse(res, 400, "Invalid Lead ID");
    }

    const lead = await Lead.findById(id).lean();
    if (!lead) {
      return errorResponse(res, 404, "Lead not found");
    }

    // RBAC: ADMIN or MEMBER assigned to lead
    if (req.user.role === "MEMBER" && (!lead.assignedTo || lead.assignedTo.toString() !== req.user._id.toString())) {
      return errorResponse(res, 403, "You do not have permission to view activities for this lead");
    }

    const activities = await Activity.find({ leadId: id })
      .sort({ createdAt: -1 })
      .populate("performedBy", "username email")
      .lean();

    return successResponse(res, 200, "Activities fetched successfully", activities);
  } catch (err) {
    console.error("[getLeadActivities] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to fetch activities");
  }
};

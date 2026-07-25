import Lead from "../Models/leadModel.js";
import { createLeadSchema } from "../validators/leadSchema.js";
import { successResponse, errorResponse } from "../utils/response.js";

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

import express from "express";
import {
  createLead,
  getLeads,
  getLeadById,
  assignLead,
  updateLeadStatus,
  updateLead,
  deleteLead,
  addNote,
  getLeadNotes,
  getLeadActivities,
} from "../Controllers/leadController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorize } from "../middlewares/authorize.js";
import { roles } from "../config/roles.js";
import { customRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

// Public endpoint for lead creation
router.post("/", customRateLimit(1, 10), createLead);

// Authenticated endpoint for listing leads
router.get("/", authenticate, customRateLimit(1, 40), getLeads);

// Authenticated endpoint for viewing a single lead by ID
router.get("/:id", authenticate, customRateLimit(1, 40), getLeadById);

// Authenticated admin-only endpoint for assigning a lead
router.patch("/:id/assign", authenticate, authorize(roles.ADMIN), customRateLimit(1, 20), assignLead);

// Authenticated endpoint for updating lead status
router.patch("/:id/status", authenticate, customRateLimit(1, 20), updateLeadStatus);

// Authenticated endpoint for updating lead details (name, email, phone, company, message)
router.patch("/:id", authenticate, customRateLimit(1, 20), updateLead);

// Authenticated admin-only endpoint for deleting a lead
router.delete("/:id", authenticate, authorize(roles.ADMIN), customRateLimit(1, 10), deleteLead);

// Authenticated endpoints for lead notes
router.post("/:id/notes", authenticate, customRateLimit(1, 10), addNote);
router.get("/:id/notes", authenticate, customRateLimit(1, 20), getLeadNotes);

// Authenticated endpoint for lead activities
router.get("/:id/activities", authenticate, customRateLimit(1, 20), getLeadActivities);

export default router;

import express from "express";
import { createLead, getLeads, getLeadById, assignLead, updateLeadStatus } from "../Controllers/leadController.js";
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

export default router;

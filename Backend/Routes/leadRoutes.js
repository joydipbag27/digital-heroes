import express from "express";
import { createLead } from "../Controllers/leadController.js";
import { customRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

// Public endpoint for lead creation
router.post("/", customRateLimit(1, 10), createLead);

export default router;

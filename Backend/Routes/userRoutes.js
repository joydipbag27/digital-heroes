import express from "express";
import { searchMembers } from "../Controllers/userController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorize } from "../middlewares/authorize.js";
import { roles } from "../config/roles.js";
import { customRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

router.get(
  "/search",
  authenticate,
  authorize(roles.ADMIN),
  customRateLimit(1, 20),
  searchMembers
);

export default router;

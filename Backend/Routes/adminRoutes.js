import express from "express";
import { authorize } from "../middlewares/authorize.js";
import { roles } from "../config/roles.js";
import {
  getAllUsers,
  blockUser,
  deleteUser,
  forceLogout,
} from "../Controllers/adminController.js";
import { customRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

// All admin routes require authenticate (applied in app.js) + ADMIN role
router.get("/users", customRateLimit(1, 10), authorize(roles.ADMIN), getAllUsers);

router.patch("/users/block", customRateLimit(1, 5), authorize(roles.ADMIN), blockUser);

router.delete("/users/delete", customRateLimit(1, 3), authorize(roles.ADMIN), deleteUser);

router.post("/users/logout", customRateLimit(1, 3), authorize(roles.ADMIN), forceLogout);

export default router;

import express from "express";
import { Register, Login, Logout, getMe } from "../Controllers/authController.js";
import { authenticate } from "../middlewares/authenticate.js";
import { customRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

router.post("/register", customRateLimit(1, 5), Register);

router.post("/login", customRateLimit(1, 5), Login);

router.post("/logout", authenticate, Logout);

router.get("/me", authenticate, customRateLimit(1, 20), getMe);

export default router;

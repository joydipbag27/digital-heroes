import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../Models/userModel.js";
import { Session } from "../Models/sessionModel.js";
import { loginSchema, registerSchema } from "../validators/authSchema.js";
import { successResponse, errorResponse } from "../utils/response.js";

const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days in ms

// REGISTER
export const Register = async (req, res) => {
  const { success, data, error } = registerSchema.safeParse(req.body);
  if (!success) return errorResponse(res, 400, error.issues[0].message);

  const { username, email, password } = data;

  try {
    const hashedPassword = await bcrypt.hash(password, 11);
    const userId = new mongoose.Types.ObjectId();

    await User.create({ _id: userId, username, email, password: hashedPassword });

    return successResponse(res, 201, "User registered successfully");
  } catch (err) {
    if (err.code === 11000 && err.keyValue?.email) {
      return errorResponse(res, 409, "User already exists with this email");
    }
    if (err.code === 11000 && err.keyValue?.username) {
      return errorResponse(res, 409, "User already exists with this username");
    }
    console.error("[Register] Unexpected error:", err);
    return errorResponse(res, 500, "Registration failed. Please try again.");
  }
};

// LOGIN
export const Login = async (req, res) => {
  const { success, data, error } = loginSchema.safeParse(req.body);
  if (!success) return errorResponse(res, 400, error.issues[0].message);

  const { email, password } = data;

  try {
    const user = await User.findOne({ email }).lean();
    if (!user) return errorResponse(res, 401, "No account found with this email");
    if (user.isBlocked) return errorResponse(res, 403, "Your account has been banned. Please contact support if you believe this is a mistake");

    const isAuthenticated = await bcrypt.compare(password, user.password);
    if (!isAuthenticated) return errorResponse(res, 401, "Invalid credentials");

    // Create session document in MongoDB
    const session = await Session.create({
      userId: user._id,
      isBlocked: user.isBlocked,
      expiresAt: new Date(Date.now() + SESSION_MAX_AGE),
    });

    // Set cookie with session ID
    res.cookie("sid", session._id.toString(), {
      httpOnly: true,
      signed: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: SESSION_MAX_AGE,
    });

    return successResponse(res, 200, "User logged in");
  } catch (err) {
    console.error("[Login] Unexpected error:", err);
    return errorResponse(res, 500, "Login failed. Please try again.");
  }
};

// GET CURRENT USER (/auth/me)
export const getMe = async (req, res) => {
  try {
    const userId = req.user._id;

    const user = await User.findById(userId).select("username email role").lean();
    if (!user) return errorResponse(res, 404, "User not found");

    return successResponse(res, 200, "User fetched", user);
  } catch (err) {
    console.error("[getMe] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to fetch user");
  }
};

// LOGOUT
export const Logout = async (req, res) => {
  try {
    const { sid } = req.signedCookies;
    if (sid) {
      await Session.findByIdAndDelete(sid);
    }
    res.clearCookie("sid");
    return successResponse(res, 200, "Logged out successfully");
  } catch (err) {
    console.error("[Logout] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to logout");
  }
};

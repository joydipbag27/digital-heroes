import mongoose from "mongoose";
import User from "../Models/userModel.js";
import { Session } from "../Models/sessionModel.js";
import { successResponse, errorResponse } from "../utils/response.js";

/**
 * Helper: Invalidate all MongoDB sessions for a given userId.
 */
const invalidateUserSessions = async (userId) => {
  try {
    const result = await Session.deleteMany({ userId: new mongoose.Types.ObjectId(userId) });
    return result.deletedCount;
  } catch (err) {
    console.error(`[invalidateUserSessions] Failed for user ${userId}:`, err);
    return 0;
  }
};

/**
 * Validates that an admin can manage a target user.
 * Prevents self-targeting and ensures target is a MEMBER.
 */
const assertAdminCanManageUser = (actor, target) => {
  if (actor._id.toString() === target._id.toString()) {
    throw {
      isOperational: true,
      statusCode: 403,
      message: "You cannot perform administrative operations on yourself",
    };
  }

  if (target.role !== "MEMBER") {
    throw {
      isOperational: true,
      statusCode: 403,
      message: "Administrative user-management operations can only target MEMBER accounts",
    };
  }
};

// GET ALL MANAGEABLE USERS (MEMBER accounts only)
export const getAllUsers = async (req, res) => {
  const ownId = req.user._id;
  const { cursor } = req.query;

  let limit = Math.max(1, Math.min(parseInt(req.query.limit) || 10, 50));

  if (cursor && !mongoose.isValidObjectId(cursor)) {
    return errorResponse(res, 400, "Invalid cursor");
  }

  const query = { _id: { $ne: ownId }, role: "MEMBER" };
  if (cursor) query._id = { ...query._id, $lt: cursor };

  try {
    const allUsers = await User.find(query)
      .select("username _id email role isBlocked createdAt")
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = allUsers.length > limit;
    const users = hasMore ? allUsers.slice(0, limit) : allUsers;
    const nextCursor = hasMore ? users[users.length - 1]._id : null;

    return successResponse(res, 200, "Users fetched", {
      users,
      nextCursor,
      hasMore,
    });
  } catch (err) {
    console.error("[getAllUsers] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to fetch users");
  }
};

// BLOCK / UNBLOCK
export const blockUser = async (req, res) => {
  const { userId, isBlocked } = req.body;
  if (!mongoose.isValidObjectId(userId)) return errorResponse(res, 400, "Invalid userId");

  try {
    const targetUser = await User.findById(userId);
    if (!targetUser) return errorResponse(res, 404, "User not found");

    try {
      assertAdminCanManageUser(req.user, targetUser);
    } catch (err) {
      if (err.isOperational) {
        return errorResponse(res, err.statusCode, err.message);
      }
      throw err;
    }

    const targetBlockedState = typeof isBlocked === "boolean" ? isBlocked : !targetUser.isBlocked;

    if (targetUser.isBlocked === targetBlockedState) {
      return successResponse(res, 200, `${targetUser.username} is already ${targetBlockedState ? "blocked" : "unblocked"}`, {
        userId,
        isBlocked: targetUser.isBlocked,
      });
    }

    if (targetBlockedState) {
      await invalidateUserSessions(userId);
      // Mark active sessions in Session model as blocked too
      await Session.updateMany({ userId: targetUser._id }, { isBlocked: true });
    } else {
      await Session.updateMany({ userId: targetUser._id }, { isBlocked: false });
    }

    targetUser.isBlocked = targetBlockedState;
    await targetUser.save();

    return successResponse(res, 200, `${targetUser.username} has been ${targetBlockedState ? "blocked" : "unblocked"}`, {
      userId,
      isBlocked: targetUser.isBlocked,
    });
  } catch (err) {
    console.error("[blockUser] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to update user block status");
  }
};

// DELETE USER
export const deleteUser = async (req, res) => {
  const { userId } = req.body;
  if (!mongoose.isValidObjectId(userId)) return errorResponse(res, 400, "Invalid userId");

  try {
    const targetUser = await User.findById(userId);
    if (!targetUser) return errorResponse(res, 404, "User not found");

    try {
      assertAdminCanManageUser(req.user, targetUser);
    } catch (err) {
      if (err.isOperational) {
        return errorResponse(res, err.statusCode, err.message);
      }
      throw err;
    }

    const sessionsInvalidated = await invalidateUserSessions(userId);
    await User.findByIdAndDelete(userId);

    return successResponse(res, 200, "User deleted successfully", {
      userId,
      sessionsInvalidated,
    });
  } catch (err) {
    console.error("[deleteUser] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to delete user");
  }
};

// FORCE LOGOUT (admin action)
export const forceLogout = async (req, res) => {
  const { userId } = req.body;
  if (!mongoose.isValidObjectId(userId)) return errorResponse(res, 400, "Invalid userId");

  try {
    const targetUser = await User.findById(userId);
    if (!targetUser) return errorResponse(res, 404, "User not found");

    try {
      assertAdminCanManageUser(req.user, targetUser);
    } catch (err) {
      if (err.isOperational) {
        return errorResponse(res, err.statusCode, err.message);
      }
      throw err;
    }

    const sessionsInvalidated = await invalidateUserSessions(userId);

    return successResponse(res, 200, "User logged out successfully", {
      userId,
      sessionsInvalidated,
    });
  } catch (err) {
    console.error("[forceLogout] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to logout user");
  }
};

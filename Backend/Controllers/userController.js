import User from "../Models/userModel.js";
import { successResponse, errorResponse } from "../utils/response.js";

// SEARCH MEMBERS (ADMIN ONLY)
export const searchMembers = async (req, res) => {
  try {
    const { query = "", limit = 10 } = req.query;

    const parsedLimit = Math.max(1, Math.min(parseInt(limit, 10) || 10, 50));

    // Filter active users with the role "MEMBER" matching query (case-insensitive username or email)
    const filter = {
      role: "MEMBER",
      isBlocked: false,
    };

    if (query) {
      const searchRegex = new RegExp(query, "i");
      filter.$or = [
        { username: searchRegex },
        { email: searchRegex },
      ];
    }

    const users = await User.find(filter)
      .limit(parsedLimit)
      .select("username email")
      .lean();

    // Map username to name as requested: { _id, name: username, email }
    const mappedUsers = users.map((u) => ({
      _id: u._id,
      name: u.username,
      email: u.email,
    }));

    return successResponse(res, 200, "Members fetched successfully", mappedUsers);
  } catch (err) {
    console.error("[searchMembers] Unexpected error:", err);
    return errorResponse(res, 500, "Failed to search members");
  }
};

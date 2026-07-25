import { Session } from "../Models/sessionModel.js";
import User from "../Models/userModel.js";

export const authenticate = async (req, res, next) => {
  try {
    const { sid } = req.signedCookies;

    if (!sid) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Lookup session in custom MongoDB sessions collection
    const session = await Session.findById(sid);
    if (!session) {
      res.clearCookie("sid");
      return res.status(401).json({ error: "Session expired" });
    }

    if (session.expiresAt < new Date()) {
      await Session.findByIdAndDelete(sid);
      res.clearCookie("sid");
      return res.status(401).json({ error: "Session expired" });
    }

    // Check target user status
    const user = await User.findById(session.userId).lean();
    if (!user) {
      await Session.findByIdAndDelete(sid);
      res.clearCookie("sid");
      return res.status(401).json({ error: "User not found" });
    }

    if (user.isBlocked || session.isBlocked) {
      return res.status(403).json({
        error: "Your account has been banned. Please contact support if you believe this is a mistake",
      });
    }

    req.user = {
      _id: user._id,
      role: user.role,
      isBlocked: user.isBlocked,
    };
    next();
  } catch (error) {
    next(error);
  }
};

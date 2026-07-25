import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { authenticate } from "./middlewares/authenticate.js";
import authRoutes from "./Routes/authRoutes.js";
import adminRoutes from "./Routes/adminRoutes.js";
import leadRoutes from "./Routes/leadRoutes.js";
import userRoutes from "./Routes/userRoutes.js";

const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(cookieParser(process.env.SESSION_SECRET));
app.use(express.json());

const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(",")
  : [];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);

// Routes
app.use("/auth", authRoutes);
app.use("/admin", authenticate, adminRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/users", userRoutes);

// Global error handler
app.use((error, req, res, next) => {
  // Mongoose validation errors
  if (error.name === "ValidationError") {
    const message = Object.values(error.errors)[0].message;
    return res.status(400).json({ error: message });
  }

  // Mongo duplicate key errors
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue)[0];
    return res.status(409).json({
      error: `${field} already exists`,
    });
  }

  // Custom operational errors
  if (error.isOperational) {
    return res.status(error.statusCode || 400).json({ error: error.message });
  }

  // Unknown / programming errors
  console.error("INTERNAL ERROR:", error);

  return res.status(500).json({
    error: "Something went wrong",
  });
});

export default app;

import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../Models/userModel.js";
import { Session } from "../Models/sessionModel.js";

let mongoServer;

export async function startDb() {
  if (mongoose.connection.readyState !== 0) return;
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}

export async function stopDb() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function clearDb() {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
}

export async function createUser(userData = {}) {
  const password = userData.password || "Password123";
  const hashedPassword = await bcrypt.hash(password, 11);
  return User.create({
    username: "testuser",
    email: "test@example.com",
    password: hashedPassword,
    role: "MEMBER",
    isBlocked: false,
    ...userData,
    password: hashedPassword,
  });
}

export async function createSession(userId, overrides = {}) {
  return Session.create({
    userId,
    isBlocked: false,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    ...overrides,
  });
}

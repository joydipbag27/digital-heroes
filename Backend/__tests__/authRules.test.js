import request from "supertest";
import app from "../app.js";
import { startDb, stopDb, clearDb, createUser } from "./helpers.js";

describe("Auth Rules", () => {
  beforeAll(async () => {
    await startDb();
  });

  afterAll(async () => {
    await stopDb();
  });

  afterEach(async () => {
    await clearDb();
  });

  describe("Public endpoints (no auth required)", () => {
    it("should allow creating a lead without authentication", async () => {
      const res = await request(app)
        .post("/api/leads")
        .send({ name: "Jane", email: "jane@test.com", phone: "1234567890" });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it("should allow registration without authentication", async () => {
      const res = await request(app)
        .post("/auth/register")
        .send({ username: "newuser", email: "new@test.com", password: "Password123" });

      expect(res.status).toBe(201);
    });

    it("should allow login without authentication", async () => {
      const password = await import("bcryptjs").then(m => m.hash("Password123", 11));
      await (await import("../Models/userModel.js").then(m => m.default.create({
        username: "loginuser", email: "login@test.com", password,
        role: "MEMBER",
      })));

      const res = await request(app)
        .post("/auth/login")
        .send({ email: "login@test.com", password: "Password123" });

      expect(res.status).toBe(200);
      expect(res.headers["set-cookie"]).toBeDefined();
    });
  });

  describe("Unauthenticated access (401)", () => {
    it("should reject GET /api/leads without auth", async () => {
      const res = await request(app).get("/api/leads");
      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Unauthorized");
    });

    it("should reject GET /api/leads/:id without auth", async () => {
      const res = await request(app).get("/api/leads/507f1f77bcf86cd799439011");
      expect(res.status).toBe(401);
    });

    it("should reject POST /auth/logout without auth", async () => {
      const res = await request(app).post("/auth/logout");
      expect(res.status).toBe(401);
    });

    it("should reject GET /auth/me without auth", async () => {
      const res = await request(app).get("/auth/me");
      expect(res.status).toBe(401);
    });

    it("should reject PATCH /api/leads/:id/status without auth", async () => {
      const res = await request(app)
        .patch("/api/leads/507f1f77bcf86cd799439011/status")
        .send({ status: "CONTACTED" });
      expect(res.status).toBe(401);
    });

    it("should reject admin routes without auth", async () => {
      const res = await request(app).get("/admin/users");
      expect(res.status).toBe(401);
    });

    it("should reject PATCH /api/leads/:id without auth", async () => {
      const res = await request(app)
        .patch("/api/leads/507f1f77bcf86cd799439011")
        .send({ name: "Hacked" });
      expect(res.status).toBe(401);
    });

    it("should reject DELETE /api/leads/:id without auth", async () => {
      const res = await request(app).delete("/api/leads/507f1f77bcf86cd799439011");
      expect(res.status).toBe(401);
    });
  });

  describe("Role-based access (MEMBER vs ADMIN)", () => {
    it("should reject MEMBER from admin endpoints with 403", async () => {
      const member = await createUser({ username: "member1", email: "member1@test.com" });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "member1@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .get("/admin/users")
        .set("Cookie", cookie);

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/don't have permission/i);
    });

    it("should reject MEMBER from assigning leads with 403", async () => {
      const member = await createUser({ username: "member2", email: "member2@test.com" });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "member2@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .patch("/api/leads/507f1f77bcf86cd799439011/assign")
        .set("Cookie", cookie)
        .send({ assignedTo: "507f1f77bcf86cd799439012" });

      expect(res.status).toBe(403);
    });

    it("should reject MEMBER from viewing unassigned lead with 403", async () => {
      const member = await createUser({ username: "member3", email: "member3@test.com" });
      const Lead = (await import("../Models/leadModel.js")).default;
      const lead = await Lead.create({
        name: "Lead", email: "lead@test.com", phone: "123",
      });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "member3@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .get(`/api/leads/${lead._id}`)
        .set("Cookie", cookie);

      expect(res.status).toBe(403);
    });

    it("should reject MEMBER from deleting a lead with 403", async () => {
      const member = await createUser({ username: "memberdel", email: "memberdel@test.com" });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "memberdel@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .delete("/api/leads/507f1f77bcf86cd799439011")
        .set("Cookie", cookie);

      expect(res.status).toBe(403);
    });

    it("should allow ADMIN to access admin endpoints", async () => {
      const admin = await createUser({
        username: "admin1", email: "admin@test.com", role: "ADMIN",
      });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "admin@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .get("/admin/users")
        .set("Cookie", cookie);

      expect(res.status).toBe(200);
    });
  });

  describe("Blocked user access (403)", () => {
    it("should reject blocked user with 403", async () => {
      const user = await createUser({
        username: "blockeduser", email: "blocked@test.com", isBlocked: true,
      });

      const res = await request(app)
        .post("/auth/login")
        .send({ email: "blocked@test.com", password: "Password123" });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/banned/i);
    });

    it("should block access after user gets blocked mid-session", async () => {
      const user = await createUser({
        username: "midblock", email: "midblock@test.com",
      });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "midblock@test.com", password: "Password123" });

      expect(loginRes.status).toBe(200);
      const cookie = loginRes.headers["set-cookie"];

      const before = await request(app)
        .get("/api/leads")
        .set("Cookie", cookie);
      expect(before.status).toBe(200);

      const UserModel = (await import("../Models/userModel.js")).default;
      const { Session } = await import("../Models/sessionModel.js");
      await UserModel.findByIdAndUpdate(user._id, { isBlocked: true });
      await Session.updateMany({ userId: user._id }, { isBlocked: true });

      const after = await request(app)
        .get("/api/leads")
        .set("Cookie", cookie);

      expect(after.status).toBe(403);
      expect(after.body.error).toMatch(/banned/i);
    });
  });

  describe("Session expiry (401)", () => {
    it("should reject expired session with 401", async () => {
      const user = await createUser({ username: "expiry", email: "expiry@test.com" });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "expiry@test.com", password: "Password123" });

      expect(loginRes.status).toBe(200);
      const cookie = loginRes.headers["set-cookie"];

      const { Session } = await import("../Models/sessionModel.js");
      const session = await Session.findOne({ userId: user._id });
      expect(session).toBeDefined();

      await Session.findByIdAndUpdate(session._id, { expiresAt: new Date(0) });

      const res = await request(app)
        .get("/api/leads")
        .set("Cookie", cookie);

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/expired/i);
    });
  });
});

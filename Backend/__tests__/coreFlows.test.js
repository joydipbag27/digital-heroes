import request from "supertest";
import app from "../app.js";
import { startDb, stopDb, clearDb, createUser } from "./helpers.js";

describe("Core Flows", () => {
  beforeAll(async () => {
    await startDb();
  });

  afterAll(async () => {
    await stopDb();
  });

  afterEach(async () => {
    await clearDb();
  });

  describe("Flow 1: Public lead submission", () => {
    it("should allow a visitor to create a lead", async () => {
      const res = await request(app)
        .post("/api/leads")
        .send({
          name: "Alice Smith",
          email: "alice@example.com",
          phone: "+1234567890",
          company: "Tech Corp",
          message: "Interested in your product",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe("Alice Smith");
      expect(res.body.data.assignedTo).toBeNull();
      expect(res.body.data.createdBy).toBeNull();
      expect(res.body.data.status).toBe("NEW");
    });

    it("should reject lead creation with missing required fields", async () => {
      const res = await request(app)
        .post("/api/leads")
        .send({ name: "No Email" });

      expect(res.status).toBe(400);
    });
  });

  describe("Flow 2: Register → Login → Get profile", () => {
    it("should complete the full auth lifecycle", async () => {
      const registerRes = await request(app)
        .post("/auth/register")
        .send({
          username: "johndoe",
          email: "john@example.com",
          password: "SecurePass123",
        });

      expect(registerRes.status).toBe(201);

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "john@example.com", password: "SecurePass123" });

      expect(loginRes.status).toBe(200);
      const cookie = loginRes.headers["set-cookie"];
      expect(cookie).toBeDefined();

      const meRes = await request(app)
        .get("/auth/me")
        .set("Cookie", cookie);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.username).toBe("johndoe");
      expect(meRes.body.data.email).toBe("john@example.com");
      expect(meRes.body.data.role).toBe("MEMBER");
    });

    it("should reject login with wrong password", async () => {
      await request(app)
        .post("/auth/register")
        .send({ username: "janedoe", email: "jane@example.com", password: "RealPass123" });

      const res = await request(app)
        .post("/auth/login")
        .send({ email: "jane@example.com", password: "WrongPass123" });

      expect(res.status).toBe(401);
    });
  });

  describe("Flow 3: Admin creates & assigns lead → Member sees & updates", () => {
    it("should complete the full lead lifecycle", async () => {
      const member = await createUser({
        username: "member_lifecycle", email: "member@lifecycle.com",
      });

      const admin = await createUser({
        username: "admin_lifecycle", email: "admin@lifecycle.com", role: "ADMIN",
      });

      const adminLogin = await request(app)
        .post("/auth/login")
        .send({ email: "admin@lifecycle.com", password: "Password123" });

      const adminCookie = adminLogin.headers["set-cookie"];

      const memberLogin = await request(app)
        .post("/auth/login")
        .send({ email: "member@lifecycle.com", password: "Password123" });

      const memberCookie = memberLogin.headers["set-cookie"];

      const createRes = await request(app)
        .post("/api/leads")
        .send({ name: "Bob", email: "bob@test.com", phone: "+1234567890" });

      expect(createRes.status).toBe(201);
      const leadId = createRes.body.data._id;

      const assignRes = await request(app)
        .patch(`/api/leads/${leadId}/assign`)
        .set("Cookie", adminCookie)
        .send({ assignedTo: member._id.toString() });

      expect(assignRes.status).toBe(200);
      expect(assignRes.body.data.assignedTo._id).toBe(member._id.toString());

      const memberLeads = await request(app)
        .get("/api/leads")
        .set("Cookie", memberCookie);

      expect(memberLeads.status).toBe(200);
      expect(memberLeads.body.data).toHaveLength(1);
      expect(memberLeads.body.data[0]._id).toBe(leadId);

      const statusRes = await request(app)
        .patch(`/api/leads/${leadId}/status`)
        .set("Cookie", memberCookie)
        .send({ status: "CONTACTED" });

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.status).toBe("CONTACTED");

      const invalidRes = await request(app)
        .patch(`/api/leads/${leadId}/status`)
        .set("Cookie", memberCookie)
        .send({ status: "WON" });

      expect(invalidRes.status).toBe(400);

      const detailRes = await request(app)
        .get(`/api/leads/${leadId}`)
        .set("Cookie", memberCookie);

      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.status).toBe("CONTACTED");
    });
  });

  describe("Flow 4: Admin blocks a user → user loses access", () => {
    it("should block user and revoke access immediately", async () => {
      const member = await createUser({
        username: "blockme", email: "blockme@test.com",
      });

      const admin = await createUser({
        username: "blocker", email: "blocker@test.com", role: "ADMIN",
      });

      const memberLogin = await request(app)
        .post("/auth/login")
        .send({ email: "blockme@test.com", password: "Password123" });

      const memberCookie = memberLogin.headers["set-cookie"];

      const adminLogin = await request(app)
        .post("/auth/login")
        .send({ email: "blocker@test.com", password: "Password123" });

      const adminCookie = adminLogin.headers["set-cookie"];

      const blockRes = await request(app)
        .patch("/admin/users/block")
        .set("Cookie", adminCookie)
        .send({ userId: member._id.toString(), isBlocked: true });

      expect(blockRes.status).toBe(200);

      const after = await request(app)
        .get("/api/leads")
        .set("Cookie", memberCookie);

      expect(after.status).toBe(401);
    });
  });

  describe("Flow 5: Update a lead via PATCH", () => {
    it("should allow assigned member to update lead fields", async () => {
      const member = await createUser({
        username: "updater", email: "updater@test.com",
      });

      const Lead = (await import("../Models/leadModel.js")).default;
      const lead = await Lead.create({
        name: "Original", email: "orig@test.com", phone: "+1234567890",
        assignedTo: member._id,
      });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "updater@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .patch(`/api/leads/${lead._id}`)
        .set("Cookie", cookie)
        .send({ name: "Updated Name", company: "New Corp" });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe("Updated Name");
      expect(res.body.data.company).toBe("New Corp");
      expect(res.body.data.email).toBe("orig@test.com");
    });

    it("should reject updating a lead the member is not assigned to", async () => {
      const member = await createUser({
        username: "noupdate", email: "noupdate@test.com",
      });
      const otherMember = await createUser({
        username: "other", email: "other@test.com",
      });

      const Lead = (await import("../Models/leadModel.js")).default;
      const lead = await Lead.create({
        name: "Others Lead", email: "otherlead@test.com", phone: "+1234567890",
        assignedTo: otherMember._id,
      });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "noupdate@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .patch(`/api/leads/${lead._id}`)
        .set("Cookie", cookie)
        .send({ name: "Hacked" });

      expect(res.status).toBe(403);
    });
  });

  describe("Flow 6: Delete a lead (admin only)", () => {
    it("should allow admin to delete a lead", async () => {
      const admin = await createUser({
        username: "deladmin", email: "deladmin@test.com", role: "ADMIN",
      });

      const Lead = (await import("../Models/leadModel.js")).default;
      const lead = await Lead.create({
        name: "Delete Me", email: "delete@test.com", phone: "+1234567890",
      });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "deladmin@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .delete(`/api/leads/${lead._id}`)
        .set("Cookie", cookie);

      expect(res.status).toBe(200);

      const deleted = await Lead.findById(lead._id);
      expect(deleted).toBeNull();
    });

    it("should return 404 when deleting non-existent lead", async () => {
      const admin = await createUser({
        username: "deladmin2", email: "deladmin2@test.com", role: "ADMIN",
      });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ email: "deladmin2@test.com", password: "Password123" });

      const cookie = loginRes.headers["set-cookie"];

      const res = await request(app)
        .delete("/api/leads/507f1f77bcf86cd799439011")
        .set("Cookie", cookie);

      expect(res.status).toBe(404);
    });
  });
});

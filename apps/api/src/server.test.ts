import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./server.js";
import { resetDatabase } from "./store.js";
import type { Asset } from "./types.js";
import { validateAsset } from "./validation.js";

const app = createApp();

async function login(account = "marketing") {
  const response = await request(app).post("/api/auth/login").send({ account });
  return response.body.data.token as string;
}

async function createCampaign(token: string) {
  const response = await request(app).post("/api/campaigns")
    .set("Authorization", `Bearer ${token}`)
    .send({
      eventType: "Webinar",
      program: "Online MBA",
      title: "Discover Your Future with Connected University",
      date: "2027-01-14",
      time: "18:00",
      audience: "Prospective MBA students",
      goal: 500,
      budget: 4000
    });
  return response.body.data.id as string;
}

async function planAndAssets(token: string) {
  const id = await createCampaign(token);
  await request(app).post(`/api/campaigns/${id}/recommendations`).set("Authorization", `Bearer ${token}`);
  await request(app).post(`/api/campaigns/${id}/approve-plan`).set("Authorization", `Bearer ${token}`);
  await request(app).post(`/api/campaigns/${id}/generate-assets`).set("Authorization", `Bearer ${token}`);
  return id;
}

beforeEach(() => resetDatabase());

describe("Compliance validation", () => {
  it("rejects Google headlines over 30 characters", () => {
    const asset: Asset = { id: "1", campaignId: "c", channel: "Google Search", type: "ad", approved: false, updatedAt: "", content: { headline: "This Connected University headline is intentionally much too long" } };
    expect(validateAsset(asset).some((error) => error.includes("headline"))).toBe(true);
  });

  it("rejects Google descriptions over 90 characters", () => {
    const asset: Asset = { id: "1", campaignId: "c", channel: "Google Search", type: "ad", approved: false, updatedAt: "", content: { description: "A".repeat(91) } };
    expect(validateAsset(asset).some((error) => error.includes("description"))).toBe(true);
  });

  it("rejects guaranteed admission claims", () => {
    const asset: Asset = { id: "1", campaignId: "c", channel: "Meta Ads", type: "ad", approved: false, updatedAt: "", content: { primaryText: "We guarantee admission." } };
    expect(validateAsset(asset).some((error) => error.includes("Prohibited"))).toBe(true);
  });

  it("rejects guaranteed outcome claims", () => {
    const asset: Asset = { id: "1", campaignId: "c", channel: "Email Marketing", type: "ad", approved: false, updatedAt: "", content: { description: "Guaranteed career success for every graduate." } };
    expect(validateAsset(asset).some((error) => error.includes("Prohibited"))).toBe(true);
  });

  it("requires an email-consent field", () => {
    const asset: Asset = { id: "1", campaignId: "c", channel: "Registration Form", type: "form", approved: false, updatedAt: "", content: { fields: [{ name: "email" }] } };
    expect(validateAsset(asset).some((error) => error.includes("email-consent"))).toBe(true);
  });
});

describe("Server workflow and access", () => {
  it("blocks approval of an invalid asset", async () => {
    const token = await login();
    const id = await planAndAssets(token);
    const campaign = await request(app).get(`/api/campaigns/${id}`).set("Authorization", `Bearer ${token}`);
    const google = campaign.body.data.assets.find((asset: Asset) => asset.channel === "Google Search");
    await request(app).put(`/api/assets/${google.id}`).set("Authorization", `Bearer ${token}`).send({ content: { headline: "A".repeat(31), description: "Valid description", primaryText: "Text", cta: "Register" } });
    const response = await request(app).post(`/api/assets/${google.id}/approve`).set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(400);
  });

  it("cannot launch before plan approval", async () => {
    const token = await login();
    const id = await createCampaign(token);
    const response = await request(app).post(`/api/campaigns/${id}/launch`).set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(409);
  });

  it("cannot launch while an asset is pending", async () => {
    const token = await login();
    const id = await planAndAssets(token);
    const response = await request(app).post(`/api/campaigns/${id}/launch`).set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(409);
  });

  it("allows marketing users to access planner APIs", async () => {
    const token = await login("marketing");
    const response = await request(app).get("/api/campaigns").set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
  });

  it("returns 403 to admissions advisors", async () => {
    const token = await login("advisor");
    const response = await request(app).post("/api/campaigns").set("Authorization", `Bearer ${token}`).send({});
    expect(response.status).toBe(403);
  });

  it("launches valid campaigns after every asset is approved", async () => {
    const token = await login();
    const id = await planAndAssets(token);
    const campaign = await request(app).get(`/api/campaigns/${id}`).set("Authorization", `Bearer ${token}`);
    for (const asset of campaign.body.data.assets as Asset[]) {
      const response = await request(app).post(`/api/assets/${asset.id}/approve`).set("Authorization", `Bearer ${token}`);
      expect(response.status).toBe(200);
    }
    const launch = await request(app).post(`/api/campaigns/${id}/launch`).set("Authorization", `Bearer ${token}`);
    expect(launch.status).toBe(200);
    expect(launch.body.data.campaign.status).toBe("Launched");
  });

  it("creates persistent audit logs after approvals and launch", async () => {
    const token = await login();
    const id = await planAndAssets(token);
    const campaign = await request(app).get(`/api/campaigns/${id}`).set("Authorization", `Bearer ${token}`);
    for (const asset of campaign.body.data.assets as Asset[]) {
      await request(app).post(`/api/assets/${asset.id}/approve`).set("Authorization", `Bearer ${token}`);
    }
    await request(app).post(`/api/campaigns/${id}/launch`).set("Authorization", `Bearer ${token}`);
    const logs = await request(app).get("/api/audit-logs").set("Authorization", `Bearer ${token}`);
    expect(logs.body.data.some((log: { action: string }) => log.action === "Asset approved")).toBe(true);
    expect(logs.body.data.some((log: { action: string }) => log.action === "Campaign launched")).toBe(true);
  });
});

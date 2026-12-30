import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import crypto from "node:crypto";
import type { Asset, AuditLog, Campaign, Role, User } from "./types.js";
import { findAsset, getCampaign, getDatabase, resetDatabase, saveDatabase } from "./store.js";
import { buildRecommendations, createTextGenerator } from "./generation.js";
import { validateAsset } from "./validation.js";

const sessions = new Map<string, User>();

function getRequestUser(req: Request): User {
  return (req as unknown as { user: User }).user;
}

function audit(user: User, action: string, campaignId: string, details: Record<string, unknown> = {}) {
  const log: AuditLog = {
    id: `log-${crypto.randomUUID()}`,
    user: user.name,
    role: user.role,
    action,
    campaignId,
    timestamp: new Date().toISOString(),
    details
  };
  getDatabase().auditLogs.unshift(log);
  saveDatabase();
  return log;
}

function authenticate(req: Request, res: Response, next: NextFunction) {
  const bearer = req.headers.authorization?.replace(/^Bearer /, "");
  const user = bearer ? sessions.get(bearer) : undefined;
  if (!user) {
    res.status(401).json({ success: false, error: "Authentication required." });
    return;
  }
  (req as unknown as { user: User }).user = user;
  next();
}

function requireMarketing(req: Request, res: Response, next: NextFunction) {
  const user = getRequestUser(req);
  if (user.role !== "marketing") {
    res.status(403).json({ success: false, error: "Admissions advisors cannot access the campaign planner." });
    return;
  }
  next();
}

export function createApp() {
  const app = express();
  const allowedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:5173,http://localhost:5174")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.use(cors({
    origin: (origin, callback) => {
      callback(null, !origin || allowedOrigins.includes(origin));
    }
  }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => res.json({ success: true, status: "ok" }));

  app.post("/api/auth/login", (req, res) => {
    const account = String(req.body.account ?? "").toLowerCase();
    const user = getDatabase().users.find((item) =>
      account ? item.email.toLowerCase() === account || item.role === account : item.role === "marketing"
    );
    if (!user) {
      res.status(401).json({ success: false, error: "Unknown demo account." });
      return;
    }
    const token = crypto.randomUUID();
    sessions.set(token, user);
    res.json({ success: true, data: { token, user } });
  });

  app.get("/api/auth/me", authenticate, (req, res) => {
    res.json({ success: true, data: getRequestUser(req) });
  });

  app.use("/api/campaigns", authenticate, requireMarketing);
  app.use("/api/assets", authenticate, requireMarketing);
  app.use("/api/audit-logs", authenticate, requireMarketing);

  app.post("/api/campaigns", (req, res) => {
    const user = getRequestUser(req);
    const brief = req.body.brief ?? req.body;
    if (!brief.eventType || !brief.program || !brief.title || !brief.date || !brief.time || !brief.audience) {
      res.status(400).json({ success: false, error: "All required brief fields must be provided." });
      return;
    }
    if (!Number.isFinite(Number(brief.goal)) || Number(brief.goal) < 1 || !Number.isFinite(Number(brief.budget)) || Number(brief.budget) < 0) {
      res.status(400).json({ success: false, error: "Registration goal and paid budget must be valid numbers." });
      return;
    }
    const now = new Date().toISOString();
    const campaign: Campaign = {
      id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
      brief: {
        eventType: String(brief.eventType),
        program: String(brief.program),
        title: String(brief.title),
        date: String(brief.date),
        time: String(brief.time),
        audience: String(brief.audience),
        goal: Number(brief.goal),
        budget: Number(brief.budget)
      },
      status: "Draft",
      planApproved: false,
      recommendations: [],
      assets: [],
      createdAt: now,
      updatedAt: now
    };
    getDatabase().campaigns.unshift(campaign);
    audit(user, "Campaign created", campaign.id, { title: campaign.brief.title });
    saveDatabase();
    res.status(201).json({ success: true, data: campaign });
  });

  app.get("/api/campaigns", (_req, res) => {
    res.json({ success: true, data: getDatabase().campaigns });
  });

  app.get("/api/campaigns/:id", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    res.json({ success: true, data: campaign });
  });

  app.put("/api/campaigns/:id", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    const user = getRequestUser(req);
    campaign.brief = { ...campaign.brief, ...req.body.brief };
    campaign.updatedAt = new Date().toISOString();
    audit(user, "Brief edited", campaign.id, { title: campaign.brief.title });
    saveDatabase();
    res.json({ success: true, data: campaign });
  });

  app.post("/api/campaigns/:id/recommendations", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    const user = getRequestUser(req);
    campaign.recommendations = buildRecommendations(campaign.brief);
    campaign.updatedAt = new Date().toISOString();
    audit(user, "Recommendations generated", campaign.id, { count: campaign.recommendations.length });
    saveDatabase();
    res.json({ success: true, data: campaign.recommendations });
  });

  app.put("/api/campaigns/:id/recommendations", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    const user = getRequestUser(req);
    const incoming = req.body.recommendations as Campaign["recommendations"];
    if (!Array.isArray(incoming)) {
      res.status(400).json({ success: false, error: "Recommendations payload is required." });
      return;
    }
    campaign.recommendations = incoming.map((item) => ({
      ...item,
      budget: Number(item.budget),
      estimatedRegistrations: item.budget > 0 ? Math.floor(Number(item.budget) / item.costPerRegistration) : 0
    }));
    const selectedBudget = campaign.recommendations.filter((item) => item.selected).reduce((sum, item) => sum + item.budget, 0);
    if (selectedBudget > campaign.brief.budget) {
      res.status(400).json({ success: false, error: "Selected budgets cannot exceed the paid marketing budget." });
      return;
    }
    campaign.updatedAt = new Date().toISOString();
    audit(user, "Recommendation or budget updated", campaign.id, { selectedBudget });
    saveDatabase();
    res.json({ success: true, data: campaign.recommendations });
  });

  app.post("/api/campaigns/:id/approve-plan", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    const user = getRequestUser(req);
    const selected = campaign.recommendations.filter((item) => item.selected);
    if (selected.length === 0) {
      res.status(400).json({ success: false, error: "Select at least one campaign before approval." });
      return;
    }
    const selectedBudget = selected.reduce((sum, item) => sum + item.budget, 0);
    if (selectedBudget > campaign.brief.budget) {
      res.status(400).json({ success: false, error: "Selected budgets exceed the available paid budget." });
      return;
    }
    campaign.planApproved = true;
    campaign.status = "Plan Approved";
    campaign.updatedAt = new Date().toISOString();
    audit(user, "Campaign plan approved", campaign.id, { selectedCount: selected.length, selectedBudget });
    saveDatabase();
    res.json({ success: true, data: campaign });
  });

  app.get("/api/campaigns/:id/assets", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    res.json({ success: true, data: campaign.assets });
  });

  app.post("/api/campaigns/:id/generate-assets", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    if (!campaign.planApproved) {
      res.status(409).json({ success: false, error: "Approve the campaign plan before generating assets." });
      return;
    }
    const user = getRequestUser(req);
    const generator = createTextGenerator();
    const assets: Asset[] = [];
    for (const recommendation of campaign.recommendations.filter((item) => item.selected)) {
      assets.push({
        id: `asset-${crypto.randomUUID().slice(0, 8)}`,
        campaignId: campaign.id,
        channel: recommendation.channel,
        type: "ad",
        content: generator.generateChannelCopy(recommendation.channel, campaign.brief),
        approved: false,
        updatedAt: new Date().toISOString()
      });
    }
    assets.push(
      { id: `asset-${crypto.randomUUID().slice(0, 8)}`, campaignId: campaign.id, channel: "Landing Page", type: "landing", content: generator.generateLandingPage(campaign.brief), approved: false, updatedAt: new Date().toISOString() },
      { id: `asset-${crypto.randomUUID().slice(0, 8)}`, campaignId: campaign.id, channel: "Registration Form", type: "form", content: generator.generateRegistrationForm(), approved: false, updatedAt: new Date().toISOString() }
    );
    campaign.assets = assets;
    campaign.status = "Assets Ready";
    campaign.updatedAt = new Date().toISOString();
    audit(user, "Assets generated", campaign.id, { count: assets.length });
    saveDatabase();
    res.status(201).json({ success: true, data: assets });
  });

  app.put("/api/assets/:id", (req, res) => {
    const found = findAsset(req.params.id);
    if (!found) {
      res.status(404).json({ success: false, error: "Asset not found." });
      return;
    }
    const user = getRequestUser(req);
    found.asset.content = req.body.content ?? found.asset.content;
    found.asset.approved = false;
    found.asset.updatedAt = new Date().toISOString();
    found.campaign.updatedAt = found.asset.updatedAt;
    audit(user, "Asset edited", found.campaign.id, { assetId: found.asset.id, channel: found.asset.channel });
    saveDatabase();
    res.json({ success: true, data: found.asset });
  });

  app.post("/api/assets/:id/regenerate", (req, res) => {
    const found = findAsset(req.params.id);
    if (!found) {
      res.status(404).json({ success: false, error: "Asset not found." });
      return;
    }
    const campaign = found.campaign;
    const user = getRequestUser(req);
    const generator = createTextGenerator();
    found.asset.content = found.asset.type === "ad"
      ? generator.generateChannelCopy(found.asset.channel, campaign.brief)
      : found.asset.type === "landing"
        ? generator.generateLandingPage(campaign.brief)
        : generator.generateRegistrationForm();
    found.asset.approved = false;
    found.asset.updatedAt = new Date().toISOString();
    audit(user, "Asset regenerated", campaign.id, { assetId: found.asset.id, channel: found.asset.channel });
    saveDatabase();
    res.json({ success: true, data: found.asset });
  });

  app.post("/api/assets/:id/approve", (req, res) => {
    const found = findAsset(req.params.id);
    if (!found) {
      res.status(404).json({ success: false, error: "Asset not found." });
      return;
    }
    const user = getRequestUser(req);
    const errors = validateAsset(found.asset);
    if (errors.length) {
      res.status(400).json({ success: false, error: "Asset failed compliance checks.", details: errors });
      return;
    }
    found.asset.approved = true;
    found.asset.updatedAt = new Date().toISOString();
    found.campaign.updatedAt = found.asset.updatedAt;
    audit(user, "Asset approved", found.campaign.id, { assetId: found.asset.id, channel: found.asset.channel });
    if (found.campaign.assets.length > 0 && found.campaign.assets.every((asset) => asset.approved)) {
      found.campaign.status = "Ready to Launch";
    }
    saveDatabase();
    res.json({ success: true, data: found.asset });
  });

  app.post("/api/campaigns/:id/launch", (req, res) => {
    const campaign = getCampaign(req.params.id);
    if (!campaign) {
      res.status(404).json({ success: false, error: "Campaign not found." });
      return;
    }
    const user = getRequestUser(req);
    const blockers: string[] = [];
    if (!campaign.planApproved) blockers.push("Campaign plan is not approved.");
    const pending = campaign.assets.filter((asset) => !asset.approved);
    if (pending.length) blockers.push(`${pending.length} required asset(s) are pending approval.`);
    for (const asset of campaign.assets) {
      const errors = validateAsset(asset);
      blockers.push(...errors.map((error) => `${asset.channel}: ${error}`));
    }
    audit(user, "Launch attempted", campaign.id, { blocked: blockers.length > 0, blockers });
    if (blockers.length) {
      res.status(409).json({ success: false, error: "Campaign cannot launch.", details: [...new Set(blockers)] });
      return;
    }
    campaign.status = "Launched";
    campaign.launchedAt = new Date().toISOString();
    campaign.updatedAt = campaign.launchedAt;
    const selectedChannels = campaign.recommendations.filter((item) => item.selected).map((item) => item.channel);
    audit(user, "Campaign launched", campaign.id, { channels: selectedChannels, simulated: true });
    saveDatabase();
    res.json({ success: true, data: { campaign, launchedChannels: selectedChannels } });
  });

  app.get("/api/audit-logs", (req, res) => {
    const campaignId = String(req.query.campaignId ?? "");
    const action = String(req.query.action ?? "").toLowerCase();
    let logs = getDatabase().auditLogs;
    if (campaignId) logs = logs.filter((log) => log.campaignId === campaignId);
    if (action) logs = logs.filter((log) => log.action.toLowerCase().includes(action));
    res.json({ success: true, data: logs });
  });

  return app;
}

export const app = createApp();

if (process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, () => console.log(`EDMO API listening on http://localhost:${port}`));
}

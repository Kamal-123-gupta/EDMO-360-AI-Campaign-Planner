import fs from "node:fs";
import path from "node:path";
import type { Asset, Campaign, Database, User } from "./types.js";

const dataFile = process.env.EDMO_DATA_FILE
  ? path.resolve(process.env.EDMO_DATA_FILE)
  : path.resolve(process.cwd(), "data", "edmo.json");

const seedUsers: User[] = [
  { id: "usr-marketing", name: "Alex Morgan", email: "alex.marketing@example.edu", role: "marketing" },
  { id: "usr-advisor", name: "Jordan Lee", email: "jordan.advisor@example.edu", role: "advisor" }
];

export function seedDatabase(): Database {
  return { users: seedUsers, campaigns: [], auditLogs: [] };
}

function readDatabase(): Database {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  if (!fs.existsSync(dataFile)) {
    const seed = seedDatabase();
    fs.writeFileSync(dataFile, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(fs.readFileSync(dataFile, "utf-8")) as Database;
}

let database = readDatabase();

export function getDatabase(): Database {
  return database;
}

export function resetDatabase(seed = seedDatabase()) {
  database = structuredClone(seed);
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(database, null, 2));
}

export function saveDatabase() {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(database, null, 2));
}

export function getCampaign(id: string): Campaign | undefined {
  return database.campaigns.find((campaign) => campaign.id === id);
}

export function findAsset(id: string): { campaign: Campaign; asset: Asset } | undefined {
  for (const campaign of database.campaigns) {
    const asset = campaign.assets.find((item) => item.id === id);
    if (asset) return { campaign, asset };
  }
  return undefined;
}

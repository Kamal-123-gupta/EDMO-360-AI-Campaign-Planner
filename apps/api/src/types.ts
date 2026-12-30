export type Role = "marketing" | "advisor";
export type CampaignStatus = "Draft" | "Plan Approved" | "Assets Ready" | "Ready to Launch" | "Launched";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Brief {
  eventType: string;
  program: string;
  title: string;
  date: string;
  time: string;
  audience: string;
  goal: number;
  budget: number;
}

export interface Recommendation {
  id: string;
  channel: string;
  objective: string;
  audience: string;
  reason: string;
  budget: number;
  costPerRegistration: number;
  estimatedRegistrations: number;
  selected: boolean;
}

export interface Asset {
  id: string;
  campaignId: string;
  channel: string;
  type: "ad" | "landing" | "form";
  content: Record<string, unknown>;
  approved: boolean;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  brief: Brief;
  status: CampaignStatus;
  planApproved: boolean;
  recommendations: Recommendation[];
  assets: Asset[];
  launchedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  user: string;
  role: Role;
  action: string;
  campaignId: string;
  timestamp: string;
  details: Record<string, unknown>;
}

export interface Database {
  users: User[];
  campaigns: Campaign[];
  auditLogs: AuditLog[];
}

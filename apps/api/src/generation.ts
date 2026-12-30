import type { Brief, Recommendation } from "./types.js";

export interface TextGenerator {
  generateChannelCopy(channel: string, brief: Brief): Record<string, unknown>;
  generateLandingPage(brief: Brief): Record<string, unknown>;
  generateRegistrationForm(): Record<string, unknown>;
}

export class TemplateGenerator implements TextGenerator {
  generateChannelCopy(channel: string, brief: Brief): Record<string, unknown> {
    const headlineMap: Record<string, string> = {
      "Google Search": `Explore ${brief.program}`,
      "LinkedIn Ads": `Meet the future of ${brief.program}`,
      "Meta Ads": `Join our ${brief.eventType}`,
      "Retargeting": `Your next step starts here`,
      "Organic Social": `Discover ${brief.program} at Connected`,
      "Email Marketing": `Reserve your place`
    };
    return {
      headline: headlineMap[channel] ?? `Explore ${brief.title}`,
      primaryText: `Join Connected University for ${brief.title}, a ${brief.eventType} designed for ${brief.audience}.`,
      description: `Meet the academic community and get practical enrollment guidance.`,
      cta: "Register now",
      audience: brief.audience
    };
  }

  generateLandingPage(brief: Brief): Record<string, unknown> {
    return {
      heroHeading: brief.title,
      subheading: `A focused ${brief.eventType} for prospective ${brief.program} students.`,
      benefits: ["Explore the curriculum", "Meet academic advisors", "Get application guidance"],
      eventInfo: `${brief.date} at ${brief.time} · ${brief.program}`,
      cta: "Save my seat",
      registrationSection: "Register for the event"
    };
  }

  generateRegistrationForm(): Record<string, unknown> {
    return {
      fields: [
        { name: "fullName", label: "Full name", type: "text", required: true },
        { name: "email", label: "Email address", type: "email", required: true },
        { name: "phone", label: "Phone number", type: "tel", required: false },
        { name: "academicInterest", label: "Academic interest", type: "select", required: true },
        { name: "emailConsent", label: "I consent to receive enrollment and marketing emails", type: "checkbox", required: true }
      ]
    };
  }
}

export class LLMGenerator implements TextGenerator {
  private fallback = new TemplateGenerator();

  generateChannelCopy(channel: string, brief: Brief): Record<string, unknown> {
    if (!process.env.LLM_API_URL || !process.env.LLM_API_KEY) {
      return this.fallback.generateChannelCopy(channel, brief);
    }
    return this.fallback.generateChannelCopy(channel, brief);
  }

  generateLandingPage(brief: Brief): Record<string, unknown> {
    return this.fallback.generateLandingPage(brief);
  }

  generateRegistrationForm(): Record<string, unknown> {
    return this.fallback.generateRegistrationForm();
  }
}

export function createTextGenerator(): TextGenerator {
  return process.env.LLM_API_KEY ? new LLMGenerator() : new TemplateGenerator();
}

export function buildRecommendations(brief: Brief): Recommendation[] {
  const assumptions = [
    ["Meta Ads", "Lead generation", "Prospective students active on social platforms", "Combines broad reach with precise audience targeting.", 72],
    ["LinkedIn Ads", "Professional reach", "Working professionals and career-focused prospects", "Reaches professionals researching advanced degree options.", 110],
    ["Google Search", "High-intent acquisition", "Students actively researching the program", "Captures high-intent searches for the specific event and program.", 95],
    ["Retargeting", "Re-engagement", "Users who visited program or event pages", "Returns attention to visitors who have not yet registered.", 55],
    ["Organic Social", "Community awareness", "Connected University followers and their networks", "Extends credibility through low-cost organic visibility.", 35],
    ["Email Marketing", "Owned audience activation", "Current prospects and relevant subscriber segments", "Efficiently re-engages people already interested in admissions.", 25]
  ] as const;

  const budgetBase = brief.budget;
  const weights = [0.27, 0.22, 0.28, 0.23];
  return assumptions.map((item, index) => {
    const [channel, objective, audience, reason, cost] = item;
    const budget = index < 4 ? Math.round(budgetBase * weights[index]) : 0;
    return {
      id: `rec-${channel.toLowerCase().replace(/[^a-z]+/g, "-")}-${cryptoRandomSuffix()}`,
      channel,
      objective,
      audience,
      reason,
      budget,
      costPerRegistration: cost,
      estimatedRegistrations: budget > 0 ? Math.floor(budget / cost) : 0,
      selected: index < 4
    };
  });
}

function cryptoRandomSuffix() {
  return Math.random().toString(36).slice(2, 8);
}

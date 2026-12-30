import type { Asset } from "./types.js";

export function validateAsset(asset: Asset): string[] {
  const errors: string[] = [];
  if (asset.type === "ad" && asset.channel === "Google Search") {
    const content = asset.content as { headline?: unknown; description?: unknown };
    if (typeof content.headline === "string" && content.headline.length > 30) {
      errors.push(`Google headline exceeds 30 characters (${content.headline.length}/30).`);
    }
    if (typeof content.description === "string" && content.description.length > 90) {
      errors.push(`Google description exceeds 90 characters (${content.description.length}/90).`);
    }
  }

  if (asset.type === "form") {
    const content = asset.content as { fields?: Array<{ name?: string }> };
    const fields = content.fields ?? [];
    if (!fields.some((field) => field.name === "emailConsent")) {
      errors.push("Registration form must include an email-consent field.");
    }
  }

  const text = JSON.stringify(asset.content).toLowerCase();
  const prohibited = [
    "guaranteed admission",
    "guarantee admission",
    "guaranteed acceptance",
    "guaranteed outcome",
    "guaranteed career",
    "guarantee career",
    "guaranteed job",
    "guarantee job"
  ];
  for (const claim of prohibited) {
    if (text.includes(claim)) errors.push(`Prohibited outcome claim found: "${claim}".`);
  }
  return [...new Set(errors)];
}

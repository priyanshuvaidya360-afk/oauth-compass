// Reads and checks environment variables (SPEC.md section 3). Server-only.

/**
 * Gemini models to try in order. Free-tier limits are per model per day (about 20 requests
 * a day each for the newest models in Dec 2026), so the agent falls back down this list.
 * Override with GEMINI_MODEL, e.g. "gemini-3.5-flash,gemini-3-flash-preview".
 */
export const DEFAULT_MODELS = ["gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite"];
export const DEFAULT_MODEL = DEFAULT_MODELS.join(",");

export function agentEnv() {
  const missing = ["GOOGLE_API_KEY", "FIRECRAWL_API_KEY"].filter((k) => !process.env[k]?.trim());
  if (missing.length) {
    throw new Error(`Missing ${missing.join(" and ")} in .env.local — see .env.example.`);
  }
  const custom = (process.env.GEMINI_MODEL ?? "").split(",").map((m) => m.trim()).filter(Boolean);
  return { models: custom.length ? custom : DEFAULT_MODELS };
}

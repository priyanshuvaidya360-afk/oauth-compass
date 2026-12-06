// Reads and checks environment variables (SPEC.md section 3). Server-only.

/**
 * Gemini models to try in order. Free-tier limits are per model per day (about 20 requests
 * a day each for the newest models in Dec 2026), so the agent falls back down this list.
 * Override with GEMINI_MODEL, e.g. "gemini-3.5-flash,gemini-3-flash-preview".
 */
export const DEFAULT_MODELS = ["gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite"];
export const DEFAULT_MODEL = DEFAULT_MODELS.join(",");

/**
 * OpenRouter models for the three agents (SPEC.md section 3), used from milestone M3c.
 * Each can be overridden by the environment variable of the same name.
 */
export const AGENT_MODELS = {
  RESEARCHER_MODEL: "nvidia/nemotron-3-ultra-550b-a55b:free",
  WRITER_MODEL: "google/gemma-4-31b-it:free",
  VERIFIER_MODEL: "baidu/ernie-5.5-flash-preview:free",
  FALLBACK_MODEL: "openrouter/free",
} as const;

export function agentModels() {
  return Object.fromEntries(
    Object.entries(AGENT_MODELS).map(([k, v]) => [k, process.env[k]?.trim() || v]),
  ) as Record<keyof typeof AGENT_MODELS, string>;
}

export function agentEnv() {
  const missing = ["GOOGLE_API_KEY", "FIRECRAWL_API_KEY"].filter((k) => !process.env[k]?.trim());
  if (missing.length) {
    throw new Error(`Missing ${missing.join(" and ")} in .env.local — see .env.example.`);
  }
  const custom = (process.env.GEMINI_MODEL ?? "").split(",").map((m) => m.trim()).filter(Boolean);
  return { models: custom.length ? custom : DEFAULT_MODELS };
}

// Reads and checks environment variables (SPEC.md section 3). Server-only.

/**
 * OpenRouter models for the three agents (SPEC.md section 3).
 * Each can be overridden by the environment variable of the same name.
 */
export const AGENT_MODELS = {
  RESEARCHER_MODEL: "nvidia/nemotron-3-ultra-550b-a55b:free",
  WRITER_MODEL: "nvidia/nemotron-3.5-super-vl:free",
  VERIFIER_MODEL: "particle-ai/particle-1:free",
  FALLBACK_MODEL: "openrouter/free",
  // Google Gemini's own free tier, used when OpenRouter fails. Needs GOOGLE_API_KEY.
  // Several, comma-separated, each with its own free limit: the second covers when the first is busy.
  BACKUP_MODEL: "gemini/gemini-3.5-flash-lite,gemini/gemini-flash-lite-latest",
  // Groq's free plan, tried right after Gemini because it answers in seconds. Needs GROQ_API_KEY.
  FAST_MODEL: "groq/openai/gpt-oss-120b",
} as const;

/** The models to use, after checking the two required keys are set. */
export function agentModels() {
  const missing = ["OPENROUTER_API_KEY", "FIRECRAWL_API_KEY"].filter((k) => !process.env[k]?.trim());
  if (missing.length) {
    throw new Error(`Missing ${missing.join(" and ")} in .env.local — see .env.example.`);
  }
  return modelNames();
}

/** Model names only (no key check), e.g. for npm run check-keys. */
export function modelNames() {
  return Object.fromEntries(
    Object.entries(AGENT_MODELS).map(([k, v]) => [k, process.env[k]?.trim() || v]),
  ) as Record<keyof typeof AGENT_MODELS, string>;
}

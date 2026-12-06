// Google Gemini (free tier) and the structured answers we ask it for.
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { z } from "zod";

export function gemini(model: string) {
  // Low thinking keeps a guide fast; the quality test (npm run eval) checks it stays accurate.
  return new ChatGoogleGenerativeAI({ model, temperature: 0, maxRetries: 1, thinkingConfig: { thinkingLevel: "LOW" } });
}

/** Daily quota used up, or the model is overloaded/retired: worth trying the next model. */
const isSkippable = (e: unknown) =>
  /\b(429|503|404)\b|quota|overloaded|unavailable|no longer available|abort|timeout|timed out/i.test(
    `${(e as Error)?.name ?? ""} ${(e as Error)?.message ?? e}`,
  );
/** A model that hasn't answered in this time is treated as unavailable. */
const MODEL_TIMEOUT_MS = 120_000;

/**
 * Ask for a structured answer, trying each model in order. Free-tier quotas are per model
 * per day, so a list of models multiplies the free allowance.
 */
export async function askStructured<T extends Record<string, unknown>>(
  models: string[],
  schema: z.ZodType<T>,
  name: string,
  prompt: string,
): Promise<{ out: T; model: string }> {
  let last: unknown;
  for (const model of models) {
    try {
      const out = (await gemini(model).withStructuredOutput(schema, { name })
        .invoke(prompt, { signal: AbortSignal.timeout(MODEL_TIMEOUT_MS) })) as T;
      return { out, model };
    } catch (e) {
      last = e;
      if (!isSkippable(e)) throw e;
    }
  }
  const msg = String((last as Error)?.message ?? last);
  throw new Error(
    /quota|429/i.test(msg)
      ? "The free Gemini quota for today is used up on every configured model. It resets daily — try again later."
      : msg,
  );
}

/** Step 1: which app is this, and where are its official docs? */
export const IdentifyOut = z.object({
  status: z.enum(["ok", "ambiguous", "no_oauth", "unknown"]),
  name: z.string().describe("The app's usual name, e.g. 'Linear'"),
  website: z.string().describe("Main domain only, e.g. 'linear.app'"),
  category: z.string().describe("Short category, e.g. 'Project management'"),
  docsDomains: z
    .array(z.string())
    .describe("Domains of the provider's OFFICIAL developer docs, taken from the search results, e.g. ['linear.app']"),
  candidates: z
    .array(z.object({ name: z.string(), website: z.string(), description: z.string() }))
    .describe("Only when status is 'ambiguous': the different apps the name could mean"),
  altAuth: z.string().describe("Only when status is 'no_oauth': how users connect instead, e.g. 'API keys'"),
  reason: z.string().describe("One sentence explaining the status"),
});
export type IdentifyOut = z.infer<typeof IdentifyOut>;

/** Support check: which claim–quote pairs don't hold up? */
export const SupportOut = z.object({
  unsupported: z.array(z.number().int()).describe("Numbers of the pairs whose quote does NOT support the claim"),
});

const cite = {
  source: z.string().describe("ID of the source that supports this, e.g. 'S2', or '' if no source supports it"),
  quote: z
    .string()
    .describe("One sentence copied EXACTLY, word for word, from that source that supports this. '' if none."),
};

/** Step 2: the guide itself, with a source ID and exact quote for each claim. */
export const DraftOut = z.object({
  summary: z.string().describe("2 plain sentences: how hard and why, and what dominates the timeline"),
  difficulty: z.enum(["Easy", "Moderate", "Hard"]),
  difficultyNote: z.string().describe("Optional short qualifier, e.g. 'Moderate if drive.file covers you'. '' if none."),
  testing: z.object({
    effort: z.string().describe("Developer time to get it working with test users, e.g. '30–60 minutes'"),
    note: z.string().describe("One line, e.g. limits on test users"),
  }),
  live: z.object({
    effort: z.string().describe("Extra developer work to launch, short, e.g. '+1–2 hours' or 'No extra work'"),
    wait: z.string().describe("Time waiting on the provider, short, e.g. 'No review', '2–4 weeks', 'Not published'"),
    note: z.string().describe("One line explaining the wait"),
    ...cite,
  }),
  startHere: z.string().describe("One concrete first action"),
  flow: z.string().describe("OAuth flow, e.g. 'Authorization code'"),
  pkce: z.string().describe("'Supported', 'Required', 'Not supported' or 'Not stated'"),
  authorizeUrl: z.string().describe("The authorize endpoint URL exactly as written in the sources, or '' if not in them"),
  steps: z
    .array(
      z.object({
        phase: z.enum(["build", "launch"]),
        title: z.string(),
        detail: z.string().describe("One or two plain sentences"),
        who: z.enum(["agent", "you"]),
        ...cite,
      }),
    )
    .describe("5–8 steps in order"),
  approval: z
    .array(
      z.object({
        name: z.string().describe("e.g. 'Marketplace review', 'Workspace admin approval'"),
        status: z.enum(["Required", "May be required", "Not required", "Unknown"]),
        detail: z.string(),
        ...cite,
      }),
    )
    .describe("Every provider review, verification, listing or admin approval that could apply"),
  scopes: z
    .array(
      z.object({
        name: z.string().describe("Exact scope string from the sources"),
        purpose: z.string(),
        sensitivity: z.string().describe("e.g. 'Narrow', 'Broad', 'Restricted', 'Sensitive', 'Not classified'"),
        ...cite,
      }),
    )
    .describe(
      "Up to 8 scopes an AI agent is most likely to need: the basic profile/identity scope if one exists, the narrowest useful data scopes, and the broad or sensitive/restricted scopes that would trigger extra review",
    ),
  blockers: z
    .array(z.object({ title: z.string().describe("What the developer runs into"), fix: z.string(), ...cite }))
    .describe("3–6 real problems developers hit, and how to get past them"),
  uncertain: z.array(z.string()).describe("Questions the sources did not answer"),
});
export type DraftOut = z.infer<typeof DraftOut>;

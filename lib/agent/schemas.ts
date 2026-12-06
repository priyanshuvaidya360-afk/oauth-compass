// The structured answers each AI call must return (SPEC.md section 5).
// Defaults make optional fields forgiving: free models sometimes leave fields out.
import { z } from "zod";

const str = () => z.string().default("");

/** AI call 1 — Researcher: which app is it, and which pages to read? */
export const PickOut = z.object({
  status: z.enum(["ok", "ambiguous", "no_oauth", "unknown"]),
  name: z.string().describe("The app's usual name, e.g. 'Linear'"),
  website: str().describe("Main domain only, e.g. 'linear.app'"),
  category: str().describe("Short category, e.g. 'Project management'"),
  docsDomains: z.array(z.string()).default([]).describe("Domains of the provider's OFFICIAL developer docs"),
  candidates: z
    .array(z.object({ name: z.string(), website: str(), description: str() }))
    .default([])
    .describe("Only when status is 'ambiguous'"),
  altAuth: str().describe("Only when status is 'no_oauth': how users connect instead"),
  reason: str().describe("One sentence explaining the status"),
  pick: z.array(z.coerce.number().int()).default([]).describe("Numbers of the 5–6 candidate pages to read"),
});
export type PickOut = z.infer<typeof PickOut>;

const FactIn = z.object({
  fact: z.string().describe("One plain statement"),
  page: z.string().describe("Page ID, e.g. 'P2'"),
  quote: z.string().describe("ONE sentence copied word for word from that page"),
});

const Signal = z.object({
  value: z.enum(["yes", "no", "unknown"]).catch("unknown"),
  page: str(),
  quote: str(),
});

export const WAIT = ["none", "under_1_day", "1_to_14_days", "over_14_days", "unknown"] as const;

/** AI call 2 — Researcher: the 12-question checklist (SPEC.md section 7). */
export const ChecklistOut = z.object({
  answers: z
    .array(
      z.object({
        q: z.coerce.number().int().min(1).max(12),
        answer: z.string(),
        facts: z.array(FactIn).default([]),
      }),
    )
    .describe("One entry per question, 1 to 12"),
  signals: z.object({
    paid_or_partner: Signal,
    review_required: Signal,
    security_assessment: Signal,
    sensitive_scope_approval: Signal,
    org_admin_approval: Signal,
    wait: z.object({ value: z.enum(WAIT).catch("unknown"), page: str(), quote: str() }),
  }),
});
export type ChecklistOut = z.infer<typeof ChecklistOut>;
export type Signals = ChecklistOut["signals"];

const facts = z.array(z.string()).default([]).describe("IDs of the facts that support this, e.g. ['F3']");

/** AI call 3 — Writer: the guide, citing fact IDs instead of quotes. */
export const WriterOut = z.object({
  summary: z.string().describe("2 plain sentences: verdict first, then what dominates the timeline"),
  difficultyNote: str().describe("Optional short qualifier. '' if none."),
  startToday: z.array(z.string()).default([]).describe("Slow prerequisites to start on day one"),
  testing: z.object({ effort: z.string(), note: str() }),
  live: z.object({ effort: z.string(), wait: z.string(), note: str(), facts }),
  startHere: z.string(),
  flow: str(),
  pkce: str().describe("'Supported', 'Required', 'Not supported' or 'Not stated'"),
  authorizeUrl: str().describe("Authorize endpoint URL exactly as in the facts, or ''"),
  steps: z
    .array(z.object({ phase: z.enum(["build", "launch"]).catch("build"), title: z.string(), detail: z.string(), who: z.enum(["agent", "you"]).catch("you"), facts }))
    .default([]),
  approval: z
    .array(
      z.object({
        name: z.string(),
        status: z.enum(["Required", "May be required", "Not required", "Unknown"]).catch("Unknown"),
        detail: str(),
        facts,
      }),
    )
    .default([]),
  scopes: z.array(z.object({ name: z.string(), purpose: str(), sensitivity: str(), facts })).default([]),
  blockers: z.array(z.object({ title: z.string(), fix: str(), facts })).default([]),
  uncertain: z.array(z.string()).default([]),
});
export type WriterOut = z.infer<typeof WriterOut>;

/** AI call 4 — Verifier: does each quote support its claim? */
export const JudgeOut = z.object({
  verdicts: z.array(z.object({ n: z.coerce.number().int(), verdict: z.enum(["yes", "partly", "no"]).catch("no") })),
});

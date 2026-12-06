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
  // IDs like "P3" (candidate page) or "S2" (search result). A bare number means a candidate page.
  pick: z
    .array(z.union([z.string(), z.number()]).transform((x) => (typeof x === "number" ? `P${x}` : x.trim().toUpperCase())))
    .default([])
    .describe('IDs of up to 6 pages to read, e.g. ["P1","P3","S2"]'),
});
export type PickOut = z.infer<typeof PickOut>;

const FactIn = z.object({
  fact: z.string().describe("One plain statement"),
  page: z.string().describe("Page ID, e.g. 'P2'"),
  quote: z.string().describe("ONE sentence copied word for word from that page"),
});

const UNKNOWN = { value: "unknown" as const, page: "", quote: "" };
const Signal = z
  .object({
    value: z.enum(["yes", "no", "unknown"]).catch("unknown"),
    page: str(),
    quote: str(),
  })
  .catch(UNKNOWN)
  .default(UNKNOWN);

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
  // Names must match prompts/researcher-checklist.md and lib/agent/rules.ts.
  signals: z
    .object({
      paid_or_partner: Signal,
      manual_registration: Signal,
      review_required: Signal,
      security_assessment: Signal,
      sensitive_scope_approval: Signal,
      user_cap_before_approval: Signal,
      limits_depend_on_approval: Signal,
      org_admin_approval: Signal,
      multi_region_or_instance: Signal,
      wait: z.object({ value: z.enum(WAIT).catch("unknown"), page: str(), quote: str() }).catch(UNKNOWN).default(UNKNOWN),
    })
    .default({} as never),
});
export type ChecklistOut = z.infer<typeof ChecklistOut>;
export type Signals = ChecklistOut["signals"];

const facts = z.array(z.string()).default([]).describe("IDs of the facts that support this, e.g. ['F3']");

/** AI call 3 — Writer: the guide, citing fact IDs instead of quotes. */
export const WriterOut = z.object({
  summary: z.string().describe("2 plain sentences: verdict first, then what dominates the timeline"),
  difficultyNote: str().describe("Optional short qualifier. '' if none."),
  startToday: z
    .array(
      z
        .union([z.object({ item: z.string(), owner: str(), facts }), z.string()])
        .transform((x) => (typeof x === "string" ? { item: x, owner: "", facts: [] as string[] } : x)),
    )
    .default([])
    .describe("Slow prerequisites to start on day one"),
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
  scopes: z
    .array(z.object({ name: z.string(), purpose: str(), sensitivity: str(), triggersReview: str(), facts }))
    .default([]),
  blockers: z.array(z.object({ title: z.string(), fix: str(), facts })).default([]),
  agentDrafts: z.array(z.object({ title: z.string(), why: str() })).default([]),
  uncertain: z.array(z.string()).default([]),
  handoffEmail: str(),
});
export type WriterOut = z.infer<typeof WriterOut>;

/** AI call 4 — Verifier: does each quote support its claim? */
export const JudgeOut = z.object({
  verdicts: z
    .array(
      z.object({
        id: z.coerce.number().int().catch(0),
        verdict: z.enum(["yes", "partly", "no"]).catch("partly"), // a missing or odd verdict counts as "partly"
        reason: str(),
        fix: str(),
      }),
    )
    .default([]),
});

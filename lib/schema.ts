// The shape of one OAuth setup guide (SPEC.md section 6).
// Every guide, whether hand-checked or written by the agent, must pass this schema.
import { z } from "zod";

/** "Estimate" is for time values only; "ToTest" is a step you do and check yourself (no doc or test to cite). */
export const Evidence = z.enum(["Tested", "Sourced", "Uncertain", "Estimate", "ToTest"]);
export const Difficulty = z.enum(["Easy", "Moderate", "Hard"]);
export const GuideStatus = z.enum(["ok", "ambiguous", "no_oauth", "unknown"]);
export const ApprovalStatus = z.enum([
  "Required",
  "May be required",
  "Not required",
  "Unknown",
]);

/** Only https links are allowed anywhere in a guide. */
export const HttpsUrl = z
  .string()
  .regex(/^https:\/\//i, "Links must start with https://");

const text = (max = 600) => z.string().trim().max(max);

export const Candidate = z.object({
  name: text(80),
  website: text(120),
  description: text(300),
});

export const Step = z.object({
  phase: z.enum(["build", "launch"]),
  title: text(160),
  detail: text(),
  who: z.enum(["agent", "you"]),
  evidence: Evidence.default("Uncertain"),
  source: HttpsUrl.optional(),
  /** Exact sentence from the source page that supports this claim (agent-written guides). */
  quote: text(400).optional(),
});

export const Approval = z.object({
  name: text(160),
  status: ApprovalStatus,
  detail: text(),
  evidence: Evidence.default("Uncertain"),
  source: HttpsUrl.optional(),
  /** Exact sentence from the source page that supports this claim (agent-written guides). */
  quote: text(400).optional(),
  note: text(300).optional(),
});

export const Scope = z.object({
  name: text(160),
  purpose: text(300),
  sensitivity: text(160),
  evidence: Evidence.default("Uncertain"),
  /** Exact sentence from the source page that supports this claim (agent-written guides). */
  quote: text(400).optional(),
});

export const Blocker = z.object({
  title: text(200),
  fix: text(),
  evidence: Evidence.default("Uncertain"),
  source: HttpsUrl.optional(),
  /** Exact sentence from the source page that supports this claim (agent-written guides). */
  quote: text(400).optional(),
});

export const TestResult = z.object({
  what: text(300),
  result: text(),
  ok: z.boolean(),
});

export const Source = z.object({
  title: text(200),
  url: HttpsUrl,
});

export const Guide = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,48}$/, "Lowercase letters, digits and dashes only"),
  name: text(60),
  website: text(80),
  category: text(60).default("Uncategorised"),
  /** Simple Icons slug for the brand logo, e.g. "github". Falls back to initials. */
  icon: z.string().regex(/^[a-z0-9]+$/).optional(),
  status: GuideStatus,
  generated: z.boolean().default(false),
  checkedAt: text(40), // e.g. "Dec 6, 2026"

  candidates: z.array(Candidate).max(5).default([]),
  altAuth: text(200).optional(),

  difficulty: Difficulty.default("Moderate"),
  difficultyNote: text(160).optional(),
  summary: text(),

  testing: z.object({ effort: text(80), note: text(300) }),
  live: z.object({
    effort: text(80),
    wait: text(120),
    note: text(),
    evidence: Evidence.default("Uncertain"),
    source: HttpsUrl.optional(),
    quote: text(400).optional(),
  }),

  startHere: text(),
  /** Slow prerequisites (reviews, verification, policies) to start on day one. */
  startToday: z
    .array(
      z.union([
        z.object({
          item: text(300),
          owner: text(40).optional(),
          evidence: Evidence.default("Uncertain"),
          source: HttpsUrl.optional(),
          quote: text(400).optional(),
        }),
        text(300).transform((item) => ({ item, owner: undefined, evidence: "Uncertain" as const, source: undefined, quote: undefined })),
      ]),
    )
    .max(6)
    .default([]),
  flow: text(120),
  flowEvidence: Evidence.optional(),
  flowSource: HttpsUrl.optional(),
  flowQuote: text(400).optional(),
  pkce: text(80),
  pkceEvidence: Evidence.optional(),
  pkceSource: HttpsUrl.optional(),
  pkceQuote: text(400).optional(),
  /** Extra rows for "Flow & config", e.g. token lifetimes. */
  config: z
    .array(z.object({ label: text(60), value: text(300), evidence: Evidence.default("Uncertain"), source: HttpsUrl.optional(), quote: text(400).optional() }))
    .max(6)
    .default([]),

  steps: z.array(Step).max(10).default([]),
  approval: z.array(Approval).max(8).default([]),
  scopes: z.array(Scope).max(10).default([]),
  scopesSource: HttpsUrl.optional(),
  scopesLabel: text(120).optional(),
  scopesNote: text(300).optional(),
  blockers: z.array(Blocker).max(8).default([]),
  tested: z.array(TestResult).default([]),
  sources: z.array(Source).max(12).default([]),
  uncertain: z.array(text(300)).max(10).default([]),
  /** Things an AI coding agent can draft for the developer (agent-written guides). */
  agentDrafts: z.array(z.object({ title: text(160), why: text(300) })).max(3).default([]),
  /** A ready-to-send email asking the provider's support the open questions. */
  handoffEmail: text(1200).optional(),

  /** Where to create the app, e.g. label "Slack → App Management". Shown as the main button only when a cited page gives this link. */
  console: z.object({ label: text(120), url: HttpsUrl, source: HttpsUrl, quote: text(400).optional() }).optional(),
  /** A choice to make before registering (e.g. GitHub's OAuth app vs GitHub App). Replaces "Start here". */
  decision: z
    .object({
      title: text(120),
      options: z.array(z.object({ name: text(60), text: text(300), source: HttpsUrl.optional(), quote: text(400).optional() })).min(2).max(4),
      note: text(300).optional(),
    })
    .optional(),
  /** "What does your agent need to do?": each need maps to scope names in `scopes`. */
  scopeUseCases: z.array(z.object({ need: text(120), scopes: z.array(text(160)).min(1).max(4) })).max(6).default([]),
  /** What the developer has once the steps are done. */
  outcome: text(300).optional(),

  /** Earlier claims found wrong and fixed, shown on "How guides are checked". */
  corrections: z
    .array(z.object({ was: text(300), now: text(300), at: text(40), source: HttpsUrl }))
    .max(10)
    .default([]),

  /** A person's spot-check of an agent-written guide: whether they agree, and what's off. */
  spotCheck: z
    .object({
      at: text(40),
      verdict: z.enum(["agrees", "partly", "disagrees"]),
      note: text(600),
    })
    .optional(),

  /** How an agent-written guide was researched (shown as the research log). */
  research: z
    .object({
      model: text(300),
      /** AI calls made for this guide, including failed attempts (SPEC.md section 5). */
      aiCalls: z.number().int().min(0).optional(),
      pagesRead: z.array(Source).max(20).default([]),
      claimsTotal: z.number().int().min(0),
      claimsSourced: z.number().int().min(0),
      log: z.array(text(300)).max(30).default([]),
    })
    .optional(),
});

export type Guide = z.infer<typeof Guide>;
export type Step = z.infer<typeof Step>;
export type Approval = z.infer<typeof Approval>;
export type Scope = z.infer<typeof Scope>;
export type Blocker = z.infer<typeof Blocker>;
export type Evidence = z.infer<typeof Evidence>;

// Trust rules: what a guide may state as fact, given its own evidence. Used by the guide page,
// the Markdown export and `npm run check-guides`, so all three say the same thing.
//
// 1. A "no / none / not required" value is only stated as fact when a doc quote or test backs
//    it. Backed only by missing evidence, it reads "… found in docs" with an Unverified label.
// 2. "Tested" needs a live test that ran and passed; otherwise the claim is Unverified.
// 3. "Estimate" is for time values only; a step labelled Estimate reads "To test".
// 4. The header never states as fact something listed under "Still unknown".
import type { Evidence, Guide } from "./schema";

export const isBacked = (e?: Evidence) => e === "Sourced" || e === "Tested";
const NEGATIVE = /^(no\b|none\b|not required)/i;
const UNPUBLISHED = /^(not published|unknown|not stated)/i;

export const unpublished = (s: string) => UNPUBLISHED.test(s);
export const hasPassedTest = (g: Guide) => g.tested.some((t) => t.ok);

/** The label a claim may show. `kind` says whether the value is a time (the only place Estimate belongs). */
export function shownEvidence(g: Guide, e: Evidence, kind: "time" | "claim" = "claim"): Evidence {
  if (e === "Tested" && !hasPassedTest(g)) return "Uncertain";
  if (e === "Estimate" && kind !== "time") return "ToTest";
  return e;
}

/** Lowercase the first letter for use mid-sentence, unless it starts a name ("GitHub", "OAuth"). */
export function midSentence(s: string, name: string): string {
  const t = s.trim();
  if (!t || t.startsWith(name) || !/^[A-Z][a-z]/.test(t)) return t;
  return t[0].toLowerCase() + t.slice(1);
}

// ---- Approvals ------------------------------------------------------------------------

export type ShownStatus = Guide["approval"][number]["status"] | "Not found in docs";

/** Approval status as shown: an unbacked "Not required" becomes "Not found in docs". */
export function approvalStatus(a: Guide["approval"][number]): { status: ShownStatus; evidence: Evidence } {
  if (a.status === "Not required" && !isBacked(a.evidence)) return { status: "Not found in docs", evidence: "Uncertain" };
  return { status: a.status, evidence: a.evidence };
}

/** The header's Approvals card. "None required" only when a doc says so. */
export function approvalsCard(g: Guide): { value: string; evidence: Evidence } {
  const req = g.approval.filter((a) => a.status === "Required");
  if (req.length) {
    return { value: `${req.length} required`, evidence: req.every((a) => isBacked(a.evidence)) ? "Sourced" : "Uncertain" };
  }
  const may = g.approval.filter((a) => a.status === "May be required");
  if (may.length) return { value: "Only in some cases", evidence: may.some((a) => isBacked(a.evidence)) ? "Sourced" : "Uncertain" };
  const noneBacked = g.approval.some((a) => a.status === "Not required" && isBacked(a.evidence))
    && !g.approval.some((a) => a.status === "Unknown");
  return noneBacked ? { value: "None required", evidence: "Sourced" } : { value: "None found in docs", evidence: "Uncertain" };
}

// ---- Provider wait and launch ---------------------------------------------------------

/** Is the "no review / no wait" claim backed? A provider-review row marked Not required decides it. */
function noReviewBacked(g: Guide): boolean {
  const rows = g.approval.filter((a) => a.status === "Not required");
  if (rows.length) return rows.every((a) => isBacked(a.evidence));
  return isBacked(g.live.evidence);
}

/** The header's Provider wait card. */
export function waitCard(g: Guide): { value: string; note: string; evidence: Evidence } {
  const w = g.live.wait.trim();
  if (unpublished(w)) {
    const rest = w.split(/\s+[—–-]\s+/)[1];
    // "Not published" states nothing about the wait, so it keeps the launch evidence (which backs the note).
    return { value: "Not published", note: rest ? `Unknown: ${rest}` : "before any user can connect", evidence: g.live.evidence };
  }
  if (NEGATIVE.test(w)) {
    return noReviewBacked(g)
      ? { value: w, note: "before any user can connect", evidence: g.live.evidence }
      : { value: "No review found in docs", note: "the docs describe none, but don’t say so outright", evidence: "Uncertain" };
  }
  return { value: w, note: "before any user can connect", evidence: g.live.evidence };
}

/** Launch effort as a phrase: "No extra work", "1–2 hours of extra work", "a Marketplace submission". */
function launchEffort(g: Guide): string {
  const e = g.live.effort.trim().replace(/^\+\s*/, "");
  if (/^no extra/i.test(e)) return "No extra work";
  if (/^(\d|under|over|half|several|about|up to|less|more)/i.test(e)) return `${e} of extra work`;
  return e.charAt(0).toUpperCase() + e.slice(1);
}

/** Short form for the header: "no extra work to launch". */
export function launchShort(g: Guide): string {
  return `${midSentence(launchEffort(g), g.name)} to launch`;
}

/** One readable sentence for the Launch row, covering every effort / review combination. */
export function launchSentence(g: Guide): string {
  const w = waitCard(g);
  let wait: string;
  if (w.value === "Not published") wait = /unknown/i.test(w.note) ? `a wait that isn’t clear (${w.note.replace(/^Unknown: /, "")})` : "a wait the provider doesn’t publish";
  else if (w.value === "No review found in docs") wait = `no review found in ${g.name}’s docs`;
  else if (NEGATIVE.test(w.value)) wait = midSentence(w.value, g.name);
  else wait = `the provider’s wait: ${w.value}`;
  return `${launchEffort(g)}, then ${wait}`;
}

// ---- PKCE -------------------------------------------------------------------------------

/** PKCE is only labelled from evidence the guide records; otherwise it's Unverified. */
export const pkceEvidence = (g: Guide): Evidence => shownEvidence(g, g.pkceEvidence ?? "Uncertain");

// ---- Consistency check ------------------------------------------------------------------

export type Issue = { field: string; problem: string };

// An open question contradicts the header only when it asks about the very thing the header
// states: "None required" vs "whether a review is needed"; a stated wait vs "how long the review
// takes" (unless it's about a different track, e.g. "non-restricted"); PKCE vs PKCE.
// Deliberately narrow: "1 required" doesn't contradict "the exact wait is unknown".
const TOPICS: { name: string; unknown: RegExp }[] = [
  { name: "no-review", unknown: /\b(whether|if|do(es)?|is|are)\b[^?]*\b(review|approv)\w*\b[^?]*\b(at all|needed|required|necessary)\b/i },
  { name: "wait", unknown: /^(?!.*\bnon-).*\b(how long|wait|turnaround)\b/i },
  { name: "pkce", unknown: /\bpkce\b/i },
];

/** Header values stated as fact (backed evidence, not a "not found / not confirmed" wording). */
function headerFacts(g: Guide): { topic: string; field: string; value: string }[] {
  const out: { topic: string; field: string; value: string }[] = [];
  const a = approvalsCard(g);
  if (isBacked(a.evidence) && a.value === "None required") out.push({ topic: "no-review", field: "Approvals card", value: a.value });
  const w = waitCard(g);
  if (isBacked(w.evidence) && w.value !== "Not published") out.push({ topic: NEGATIVE.test(w.value) ? "no-review" : "wait", field: "Provider wait card", value: w.value });
  if (isBacked(pkceEvidence(g)) && !/not confirmed|not stated|not checked/i.test(g.pkce)) out.push({ topic: "pkce", field: "PKCE", value: g.pkce });
  return out;
}

/** Everything on a guide that breaks the trust rules. Empty means the guide is consistent. */
export function guideIssues(g: Guide): Issue[] {
  if (g.status !== "ok") return [];
  const issues: Issue[] = [];
  const add = (field: string, problem: string) => issues.push({ field, problem });

  for (const f of headerFacts(g)) {
    const t = TOPICS.find((x) => x.name === f.topic)!;
    const clash = g.uncertain.find((u) => t.unknown.test(u));
    if (clash) add(f.field, `states "${f.value}" as fact, but "Still unknown" lists: "${clash}"`);
  }

  const claims: { field: string; ev: Evidence }[] = [
    ...g.steps.map((s, i) => ({ field: `Step ${i + 1}`, ev: s.evidence })),
    ...g.approval.map((a) => ({ field: `Approval "${a.name}"`, ev: a.evidence })),
    ...g.scopes.map((s) => ({ field: `Scope ${s.name}`, ev: s.evidence })),
    ...g.blockers.map((b) => ({ field: `Pitfall "${b.title}"`, ev: b.evidence })),
    ...g.startToday.map((x) => ({ field: `Start today "${x.item.slice(0, 40)}"`, ev: x.evidence })),
    ...(g.config ?? []).map((c) => ({ field: `Config ${c.label}`, ev: c.evidence })),
    { field: "Launch", ev: g.live.evidence },
    ...(g.pkceEvidence ? [{ field: "PKCE", ev: g.pkceEvidence }] : []),
  ];
  for (const c of claims) {
    if (c.ev === "Tested" && !hasPassedTest(g)) add(c.field, `labelled Tested, but no live test passed`);
    if (c.ev === "Estimate") add(c.field, `labelled Estimate, which is for time values only`);
  }

  // The main button may only link where a cited page says to go.
  if (g.console && !g.sources.some((s) => s.url === g.console!.source)) add("Primary action", "its source isn't one of the guide's cited pages");
  for (const n of g.scopeUseCases)
    for (const x of n.scopes) if (!g.scopes.some((s) => s.name === x)) add(`Scope need "${n.need}"`, `maps to ${x}, which isn't in the scope table`);

  const texts = [g.summary, g.startHere, g.live.wait, g.live.note, ...g.steps.map((s) => `${s.title} ${s.detail}`)];
  const lower = g.name.toLowerCase();
  // A lowercase name in prose ("no github review"), not in a domain or identifier ("manage:jira-webhook").
  const prose = new RegExp(`(?<![\w:./-])${lower.replace(/[^a-z0-9]/g, ".")}(?![\w:./-])`);
  if (g.name !== lower && texts.some((t) => prose.test(t))) add("Text", `provider name written in lowercase ("${lower}")`);
  if (texts.some((t) => /of your work, then|\bundefined\b|\[object/i.test(t))) add("Text", "garbled template text");

  // "No review" in the verdict text is only allowed when a doc backs it, or it's worded as a finding.
  const saysNoReview = g.summary
    .split(/(?<=\.)\s+/)
    .some((x) => /\bno\b[^.]{0,30}\b(review|approval)/i.test(x) && !/\b(found|documented|describe|mention)/i.test(x));
  if (!noReviewBacked(g) && saysNoReview) add("Verdict text", "says there is no review, but no doc backs it");

  return issues;
}

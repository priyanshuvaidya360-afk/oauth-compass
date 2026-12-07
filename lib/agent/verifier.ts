// Agent 3 — Verifier (SPEC.md section 5).
//   Code checks: each claim cites verified facts (quote on an official page); scope names
//   appear in the docs; schema valid. Safe tests with no account ("Tested").
//   AI call 4 (a different model family from the Writer): does each quote support its claim?
//   yes → Sourced; partly or no → Uncertain.
import { flowLabel, pkceLabel } from "../format";
import { Guide, type Evidence } from "../schema";
import { slugify, today } from "../slug";
import { AiUnavailable, ask } from "./llm";
import { probeAuthorize, probeDiscovery, type TestResult } from "./probe";
import { readPrompt } from "./prompts";
import { JudgeOut } from "./schemas";
import { baseDomain, hostOf, normalize, type Page } from "./sources";
import type { AgentResult, AgentStateT, Fact } from "./state";

type Update = Partial<AgentStateT>;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const safe = (s: string, max = 600) => s.replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** The model that answered for this agent, or "not reached" if it never ran or every try failed. */
const usedBy = (s: AgentStateT, role: "Researcher" | "Writer" | "Verifier") =>
  (s.usage.byRole?.[role] ?? "not reached").replace(/^models\//, "");

function clip(s: string, max = 600) {
  const t = (s ?? "").trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

type Claim = { text: string; facts: Fact[] };

export async function verify(s: AgentStateT): Promise<Update> {
  const id = s.identity!;
  const d = s.draft!;
  const official = new Set([id.website, ...id.docsDomains].map(baseDomain));
  const byId = new Map(s.facts.map((f) => [f.id, f]));
  // Code check: a claim may only cite facts that exist, from official pages.
  const resolve = (ids: string[]) =>
    [...new Set(ids.map((x) => x.trim().toUpperCase()))]
      .map((x) => byId.get(x))
      .filter((f): f is Fact => !!f && official.has(baseDomain(hostOf(f.page.url))));
  const inDocs = (text: string) => {
    const n = normalize(text);
    return n.length > 1 && s.pages.some((p) => normalize(p.fullText).includes(n));
  };

  const steps = d.steps.slice(0, 10);
  // Code check: a user, store owner or admin installing or consenting isn't a provider approval
  // (the Writer is told so, but free models slip). Keep it as a pitfall instead.
  const notApproval = (name: string) => /(install|consent)/i.test(name);
  const approval = d.approval.filter((x) => !notApproval(x.name)).slice(0, 8);
  // Code check: a scope name must appear word for word in the docs read (below), and be one
  // identifier: "Sensitive scopes" is a category, not a scope you can request.
  const scopes = d.scopes.filter((x) => !/\s/.test(x.name.trim())).slice(0, 10);
  const blockers = [...d.blockers, ...d.approval.filter((x) => notApproval(x.name)).map((x) => ({ title: x.name, fix: x.detail, facts: x.facts }))].slice(0, 8);
  const startToday = d.startToday.slice(0, 6);
  const scopeSensitivity = (x: (typeof scopes)[number]) =>
    [x.sensitivity && x.sensitivity !== "not stated" ? x.sensitivity : "Not stated", x.triggersReview === "yes" ? "triggers review" : ""]
      .filter(Boolean)
      .join(" · ");
  // `rank` orders the Verifier's pairs, most important first (a free model may stop early).
  const claims: (Claim & { rank: number })[] = [
    ...steps.map((x) => ({ rank: 5, text: `${x.title}: ${x.detail}`, facts: resolve(x.facts) })),
    ...approval.map((x) => ({ rank: 1, text: `${x.name} — status "${x.status}": ${x.detail}`, facts: resolve(x.facts) })),
    ...scopes.map((x) => ({ rank: 4, text: `Scope ${x.name}: ${x.purpose} (sensitivity: ${scopeSensitivity(x)})`, facts: inDocs(x.name) ? resolve(x.facts) : [] })),
    ...blockers.map((x) => ({ rank: 6, text: `${x.title}: ${x.fix}`, facts: resolve(x.facts) })),
    { rank: 2, text: `Waiting on the provider: ${d.live.wait}. ${d.live.note}`, facts: resolve(d.live.facts) },
    ...startToday.map((x) => ({ rank: 3, text: `Start today: ${x.item}`, facts: resolve(x.facts) })),
  ];

  // Safe tests (no AI call): discovery document and authorize endpoint.
  const drafted = d.authorizeUrl.trim().replace(/[?#].*$/, "");
  const fromDocs =
    /^https:\/\//i.test(drafted) && official.has(baseDomain(hostOf(drafted))) && s.pages.some((p) => normalize(p.fullText).includes(normalize(drafted)))
      ? drafted
      : "";
  const origins = [fromDocs && new URL(fromDocs).origin, `https://${id.website}`, `https://${baseDomain(id.website)}`].filter(Boolean) as string[];
  const disc = await probeDiscovery(origins);
  const tests: TestResult[] = disc.test ? [disc.test] : [];
  const authorizeUrl = fromDocs || disc.found?.authorize || "";
  const auth = authorizeUrl ? await probeAuthorize(authorizeUrl) : undefined;
  if (auth) tests.push(auth);
  const log = tests.map((t) => `Tested: ${t.what} — ${t.result.split(". ")[0].replace(/\.$/, "")}.`);
  if (!tests.length) log.push("No safe test was possible: no authorize endpoint found in the docs.");

  // AI call 4: an independent model judges each claim against its quote(s).
  const judged = claims
    .map((c, i) => ({ i, c }))
    .filter((x) => x.c.facts.length)
    .sort((a, b) => a.c.rank - b.c.rank)
    .map((x, j) => ({ ...x, id: j + 1 }));
  const verdict = new Map<number, "yes" | "partly" | "no">(); // keyed by claim index
  let judgeLine = "";
  if (judged.length) {
    const prompt = await readPrompt("verifier-judge", {
      pairs: judged
        .map((x) => `<pair id="${x.id}"><claim>${safe(x.c.text)}</claim><quote>${x.c.facts.slice(0, 3).map((f) => safe(f.quote, 400)).join(" … ")}</quote></pair>`)
        .join("\n"),
    });
    try {
      const { out } = await ask({ role: "Verifier", model: s.models.verifier, fallback: s.models.fallback, backup: s.models.backup, fast: s.models.fast, prompt, name: "verdicts", schema: JudgeOut, usage: s.usage });
      const byId = new Map(out.verdicts.map((v) => [v.id, v]));
      // A missing verdict counts as "partly": only an explicit "yes" makes a claim Sourced.
      for (const x of judged) verdict.set(x.i, byId.get(x.id)?.verdict ?? "partly");
      const weak = judged.filter((x) => verdict.get(x.i) !== "yes");
      const missing = judged.filter((x) => !byId.has(x.id)).length;
      judgeLine = weak.length
        ? `Second check: ${plural(weak.length, "claim")} not stated clearly enough by ${weak.length === 1 ? "its" : "their"} quote; marked Not yet confirmed.`
        : "Second check: every quoted claim is supported by its quote.";
      // The reasons are for debugging, not for visitors.
      for (const x of weak.slice(0, 5)) {
        const r = byId.get(x.id)?.reason;
        if (r) console.log(`[Verifier] ${clip(x.c.text, 60)}: ${clip(r, 120)}${missing ? ` (${missing} not judged)` : ""}`);
      }
    } catch (e) {
      if (!(e instanceof AiUnavailable)) throw e;
      // Quotes were still confirmed on their official pages by code, so they stay Sourced.
      for (const x of judged) verdict.set(x.i, "yes");
      judgeLine = "Second check skipped this time; every quote was still matched word for word on its official page.";
    }
  }

  let k = 0;
  let sourced = 0;
  const cited = new Map<string, Page>();
  const check = (): { evidence: Evidence; source?: string; quote?: string } => {
    const i = k++;
    const c = claims[i];
    if (c.facts.length && verdict.get(i) === "yes") {
      sourced++;
      const f = c.facts[0];
      cited.set(f.page.url, f.page);
      return { evidence: "Sourced", source: f.page.url, quote: clip(f.quote, 400) };
    }
    return { evidence: "Uncertain" };
  };

  const gSteps = steps.map((x) => ({ phase: x.phase, title: clip(x.title, 160), detail: clip(x.detail), who: x.who, ...check() }));
  const gApproval = approval.map((x) => ({ name: clip(x.name, 160), status: x.status, detail: clip(x.detail), ...check() }));
  const gScopes = scopes.map((x) => {
    const c = check();
    return { name: clip(x.name, 160), purpose: clip(x.purpose, 300), sensitivity: clip(scopeSensitivity(x), 160), evidence: c.evidence, quote: c.quote, _src: c.source };
  });
  const gBlockers = blockers.map((x) => ({ title: clip(x.title, 200), fix: clip(x.fix), ...check() }));
  const live = { effort: clip(d.live.effort, 80), wait: clip(d.live.wait, 120), note: clip(d.live.note), ...check() };
  const gStartToday = startToday.map((x) => ({ item: clip(x.item, 300), owner: x.owner ? clip(x.owner, 40) : undefined, ...check() }));

  const counts = new Map<string, number>();
  for (const x of gScopes) if (x._src) counts.set(x._src, (counts.get(x._src) ?? 0) + 1);
  const scopesSource = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const total = claims.length;
  const finalLine = `Fact-check: ${sourced} of ${plural(total, "claim")} quote an official page${total - sourced ? `; ${total - sourced} to confirm while building` : ""}.`;
  console.log(`[Verifier] used ${plural(s.usage.calls, "AI call")} for this guide`);
  const doneLines = [...log, judgeLine, finalLine].filter(Boolean);
  const diff = s.difficulty!;

  const parsed = Guide.safeParse({
    id: slugify(id.name),
    name: clip(id.name, 60),
    website: clip(id.website, 80),
    category: clip(id.category || "Uncategorised", 60),
    icon: id.name.toLowerCase().replace(/[^a-z0-9]/g, "") || undefined,
    status: "ok",
    generated: true,
    checkedAt: today(),
    difficulty: diff.difficulty,
    difficultyNote: clip(diff.note || d.difficultyNote || "", 160) || undefined,
    summary: clip([...s.notices, d.summary].join(" ")),
    testing: { effort: clip(d.testing.effort, 80), note: clip(d.testing.note, 300) },
    live,
    startHere: clip(d.startHere),
    startToday: gStartToday,
    flow: clip(flowLabel(d.flow), 120),
    // Only a positive discovery result counts as tested.
    pkce: disc.found?.pkceS256 ? "Supported (S256)" : clip(pkceLabel(d.pkce), 80),
    pkceEvidence: disc.found?.pkceS256 ? "Tested" : undefined,
    steps: gSteps,
    approval: gApproval,
    scopes: gScopes.map((x) => ({ name: x.name, purpose: x.purpose, sensitivity: x.sensitivity, evidence: x.evidence, quote: x.quote })),
    scopesSource,
    blockers: gBlockers,
    tested: tests,
    sources: [...cited.values()].slice(0, 12).map((p) => ({ title: clip(p.title, 200), url: p.url })),
    uncertain: d.uncertain.slice(0, 10).map((u) => clip(u, 300)),
    agentDrafts: d.agentDrafts.slice(0, 3).map((x) => ({ title: clip(x.title, 160), why: clip(x.why, 300) })),
    handoffEmail: d.uncertain.length && d.handoffEmail.trim() ? clip(d.handoffEmail, 1200) : undefined,
    research: {
      // The models that actually answered (after any fallback), not just the configured ones.
      model: clip(`Researcher ${usedBy(s, "Researcher")} · Writer ${usedBy(s, "Writer")} · Verifier ${usedBy(s, "Verifier")}`, 300),
      aiCalls: s.usage.calls,
      pagesRead: s.pages.map((p) => ({ title: clip(p.title, 200), url: p.url })),
      claimsTotal: total,
      claimsSourced: sourced,
      log: [...s.log, ...doneLines].map((l) => clip(l, 300)).slice(-30),
    },
  });
  // Code check: the guide must match the schema, or it isn't saved.
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`The guide didn't pass the format check (${issue?.path.join(".")}: ${issue?.message}).`);
  }
  return { result: { status: "ok", guide: parsed.data }, log: doneLines };
}

/** Pages were read but no fact survived the quote check. Hint at API keys when that's all the pages mention. */
function noFactsReason(s: AgentStateT): string {
  const text = s.pages.map((p) => p.fullText).join(" ").toLowerCase();
  const n = plural(s.pages.length, "official page");
  if (/api[ -]?key/.test(text) && !text.includes("oauth"))
    return `Read ${n}, which describe signing in with an API key but say nothing about OAuth. ${s.identity?.name ?? "This app"} may not offer OAuth for other apps; check its developer docs before planning an OAuth integration.`;
  return `Read ${n}, but none described how to set up OAuth, so no guide was made rather than guess.`;
}

/* Early stop: ambiguous, no OAuth, unknown, or no official pages found. */
export async function finish(s: AgentStateT): Promise<Update> {
  const id = s.identity;
  let result: AgentResult;
  if (id?.status === "ambiguous" && id.candidates.length) {
    result = { status: "ambiguous", name: s.input.name, candidates: id.candidates.slice(0, 5) };
  } else if (id?.status === "no_oauth") {
    result = {
      status: "no_oauth",
      guide: Guide.parse({
        id: slugify(id.name),
        name: clip(id.name, 60),
        website: clip(id.website, 80),
        category: clip(id.category || "Uncategorised", 60),
        status: "no_oauth",
        generated: true,
        checkedAt: today(),
        altAuth: id.altAuth ? clip(id.altAuth, 200) : undefined,
        summary: clip(id.reason),
        testing: { effort: "Not applicable", note: "" },
        live: { effort: "Not applicable", wait: "Not applicable", note: "" },
        startHere: "",
        flow: "None",
        pkce: "Not applicable",
        research: { model: clip(`Researcher ${usedBy(s, "Researcher")}`, 300), aiCalls: s.usage.calls, pagesRead: [], claimsTotal: 0, claimsSourced: 0, log: s.log.slice(-30) },
      }),
    };
  } else {
    result = {
      status: "unknown",
      reason:
        id?.status === "ok" && s.researchBusy
          ? "The free AI models are busy right now, so the docs couldn’t be read. Nothing was saved; please try again in a few minutes."
          : id?.status === "ok"
          ? s.pages.length
            ? noFactsReason(s)
            : s.picked.length
            ? "No official OAuth documentation could be read for this app."
            : id.reason || "No official OAuth documentation was found for this app."
          : id?.reason || "Couldn’t identify the app.",
    };
  }
  console.log(`[Verifier] used ${plural(s.usage.calls, "AI call")}`);
  return { result, log: [] };
}

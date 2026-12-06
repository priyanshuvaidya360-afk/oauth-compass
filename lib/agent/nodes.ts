// The graph's steps: identify → research → draft → probe → assemble (SPEC.md section 5).
import { Guide, type Evidence } from "../schema";
import { slugify, today } from "../slug";
import { DraftOut, IdentifyOut, SupportOut, askStructured } from "./model";
import { draftPrompt, identifyPrompt, supportPrompt } from "./prompts";
import { probeAuthorize, probeDiscovery, type TestResult } from "./probe";
import { baseDomain, excerpt, hostOf, normalize, quoteOnPage, type Page } from "./sources";
import type { AgentResult, AgentStateT } from "./state";
import { search } from "./tools";

type Update = Partial<AgentStateT>;
const MAX_PAGES = 10;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const cleanHost = (s: string) => hostOf(/^https?:\/\//i.test(s) ? s : `https://${s.trim()}`);

/* 1. Which app is it, and where are its official docs? */
export async function identify(s: AgentStateT): Promise<Update> {
  const { name, url = "" } = s.input;
  const hits = await search(`${name} ${url} OAuth API developer documentation`.trim(), { max: 6 });
  const { out } = await askStructured(s.models, IdentifyOut, "identify", identifyPrompt(name, url, hits));

  const website = cleanHost(url) || cleanHost(out.website);
  // Only accept docs domains that really appeared in the search results (or the app's own site).
  const seen = new Set(hits.map((h) => hostOf(h.url)));
  const seenBases = new Set([...seen].map(baseDomain));
  const docsDomains = [...new Set(out.docsDomains.map(cleanHost))].filter(
    (d) => d && (seen.has(d) || seenBases.has(d) || (website && baseDomain(d) === baseDomain(website))),
  );
  if (website && !docsDomains.some((d) => baseDomain(d) === baseDomain(website))) docsDomains.push(baseDomain(website));
  const identity: IdentifyOut = { ...out, website, docsDomains: docsDomains.slice(0, 4) };

  const line =
    out.status === "ok"
      ? `Identified ${out.name} (${website}). Official docs: ${identity.docsDomains.join(", ")}.`
      : out.status === "ambiguous"
        ? `“${name}” could mean ${plural(out.candidates.length, "different app")}.`
        : out.status === "no_oauth"
          ? `${out.name} doesn’t appear to offer OAuth for third-party apps.`
          : `Couldn’t tell which app “${name}” is.`;
  return { identity, log: [line] };
}

/* 2. Search the provider's official docs on four topics and keep the most relevant pages. */
export async function research(s: AgentStateT): Promise<Update> {
  const id = s.identity!;
  const topics = [
    `${id.name} create register OAuth app client ID redirect URI`,
    `${id.name} OAuth scopes permissions`,
    `${id.name} distribute app to other users workspaces organizations public distribution`,
    `${id.name} app review verification approval marketplace publish`,
    `${id.name} OAuth authorization endpoint token PKCE`,
  ];
  const results = await Promise.all(
    topics.map((q) => search(q, { domains: id.docsDomains, max: 4, raw: true }).catch(() => [])),
  );
  // Round-robin across topics so each topic gets pages, de-duplicated by URL.
  const seen = new Set<string>();
  const picked: Page[] = [];
  for (let i = 0; i < 4 && picked.length < MAX_PAGES; i++) {
    for (const list of results) {
      const h = list[i];
      if (!h || picked.length >= MAX_PAGES) continue;
      const key = h.url.replace(/#.*$/, "").replace(/\/$/, "");
      if (seen.has(key)) continue;
      seen.add(key);
      const text = h.raw || h.content;
      picked.push({ id: `S${picked.length + 1}`, url: h.url, title: h.title, excerpt: excerpt(text), fullText: text });
    }
  }
  return {
    pages: picked,
    log: [
      picked.length
        ? `Searched ${id.docsDomains.join(", ")} on ${topics.length} topics; reading ${plural(picked.length, "official page")}.`
        : `Found no official documentation pages on ${id.docsDomains.join(", ")}.`,
    ],
  };
}

/* 3. Gemini writes the guide, citing a source and an exact quote for each claim. */
export async function draft(s: AgentStateT): Promise<Update> {
  const id = s.identity!;
  const prompt = draftPrompt({ name: id.name, website: id.website }, s.pages);
  let res: { out: DraftOut; model: string };
  try {
    res = await askStructured(s.models, DraftOut, "guide", prompt);
  } catch (e) {
    if (/quota/i.test(String(e))) throw e;
    res = await askStructured(s.models, DraftOut, "guide", prompt); // one retry for a malformed answer
  }
  const out = res.out;
  return {
    draft: out,
    modelUsed: res.model,
    log: [
      `Drafted the guide: ${plural(out.steps.length, "step")}, ${plural(out.approval.length, "approval")}, ${plural(out.scopes.length, "scope")}.`,
    ],
  };
}

/* 4. Safe tests: discovery document and authorize endpoint (no account needed). */
export async function probe(s: AgentStateT): Promise<Update> {
  const id = s.identity!;
  const d = s.draft!;
  const allowed = new Set([id.website, ...id.docsDomains].map(baseDomain));
  // Trust the drafted authorize URL only if it is really written in a source and belongs to the provider.
  const drafted = d.authorizeUrl.trim().replace(/[?#].*$/, "");
  const inSources =
    /^https:\/\//i.test(drafted) && s.pages.some((p) => normalize(p.fullText).includes(normalize(drafted)));
  const fromDocs = inSources && allowed.has(baseDomain(hostOf(drafted))) ? drafted : "";

  const origins = [fromDocs && new URL(fromDocs).origin, `https://${id.website}`, `https://${baseDomain(id.website)}`].filter(
    Boolean,
  ) as string[];
  const disc = await probeDiscovery(origins);
  const tests: TestResult[] = disc.test ? [disc.test] : [];
  const authorizeUrl = fromDocs || disc.found?.authorize || "";
  const auth = authorizeUrl ? await probeAuthorize(authorizeUrl) : undefined;
  if (auth) tests.push(auth);

  const log = tests.map((t) => `Tested: ${t.what} — ${t.result.split(". ")[0].replace(/\.$/, "")}.`);
  if (!tests.length) log.push("No safe test was possible: no authorize endpoint found in the docs.");
  return { tests, discovery: disc.found ?? null, authorizeUrl, log };
}

/* 5. Fact-check every claim against its page, then build and validate the guide. */
export async function assemble(s: AgentStateT): Promise<Update> {
  const id = s.identity!;
  const d = s.draft!;
  let total = 0;
  let sourced = 0;
  const cited = new Map<string, Page>();

  // Every claim, in the same order check() is called below.
  type Cite = { source: string; quote: string };
  const claims: { text: string; c: Cite }[] = [
    ...d.steps.slice(0, 10).map((x) => ({ text: `${x.title}: ${x.detail}`, c: x })),
    ...d.approval.slice(0, 8).map((x) => ({ text: `${x.name} — status "${x.status}": ${x.detail}`, c: x })),
    ...d.scopes.slice(0, 10).map((x) => ({ text: `Scope ${x.name}: ${x.purpose} (sensitivity: ${x.sensitivity})`, c: x })),
    ...d.blockers.slice(0, 8).map((x) => ({ text: `${x.title}: ${x.fix}`, c: x })),
    { text: `Waiting on the provider: ${d.live.wait}. ${d.live.note}`, c: d.live },
  ];

  // Check 1 (code): the quote really appears on the page it cites.
  const matched = claims.map(({ c }) => {
    const page = s.pages.find((p) => p.id === c.source.trim().toUpperCase());
    return page && c.quote && quoteOnPage(c.quote, page) ? page : null;
  });

  // Check 2 (a second model): the quote actually supports the claim.
  const pairs = claims.flatMap((x, i) => (matched[i] ? [{ n: i + 1, claim: x.text, quote: x.c.quote }] : []));
  let unsupported = new Set<number>();
  let supportLine = "";
  if (pairs.length) {
    try {
      // Reverse order: start with the lightest model, which has its own free quota.
      const { out } = await askStructured([...s.models].reverse(), SupportOut, "support", supportPrompt(pairs));
      unsupported = new Set(out.unsupported.map((n) => n - 1).filter((i) => matched[i]));
      supportLine = unsupported.size
        ? `Support check: ${plural(unsupported.size, "quote")} didn’t back the claim; marked Unverified.`
        : "Support check: every matched quote backs its claim.";
    } catch {
      supportLine = "Support check skipped (no model available); quotes were still matched to their pages.";
    }
  }

  let k = 0;
  const check = (c: Cite): { evidence: Evidence; source?: string; quote?: string } => {
    const i = k++;
    total++;
    const page = matched[i];
    if (page && !unsupported.has(i)) {
      sourced++;
      cited.set(page.url, page);
      return { evidence: "Sourced", source: page.url, quote: clip(c.quote, 400) };
    }
    return { evidence: "Uncertain" };
  };

  const steps = d.steps.slice(0, 10).map((x) => ({ phase: x.phase, title: clip(x.title, 160), detail: clip(x.detail), who: x.who, ...check(x) }));
  const approval = d.approval.slice(0, 8).map((x) => ({ name: clip(x.name, 160), status: x.status, detail: clip(x.detail), ...check(x) }));
  const scopes = d.scopes.slice(0, 10).map((x) => {
    const c = check(x);
    return { name: clip(x.name, 160), purpose: clip(x.purpose, 300), sensitivity: clip(x.sensitivity || "Not classified", 160), evidence: c.evidence, quote: c.quote, _src: c.source };
  });
  const blockers = d.blockers.slice(0, 8).map((x) => ({ title: clip(x.title, 200), fix: clip(x.fix), ...check(x) }));
  const live = { effort: clip(d.live.effort, 80), wait: clip(d.live.wait, 120), note: clip(d.live.note), ...check(d.live) };

  // The page most scopes were verified against becomes the scopes table's source link.
  const counts = new Map<string, number>();
  for (const x of scopes) if (x._src) counts.set(x._src, (counts.get(x._src) ?? 0) + 1);
  const scopesSource = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const disc = s.discovery;
  const unverified = total - sourced;
  const finalLine = `Fact-check: ${sourced} of ${plural(total, "claim")} backed by a quote from the cited page${unverified ? `; ${unverified} marked Unverified` : ""}.`;
  const doneLines = [supportLine, finalLine].filter(Boolean);

  const guide = Guide.parse({
    id: slugify(id.name),
    name: clip(id.name, 60),
    website: clip(id.website, 80),
    category: clip(id.category || "Uncategorised", 60),
    icon: id.name.toLowerCase().replace(/[^a-z0-9]/g, "") || undefined,
    status: "ok",
    generated: true,
    checkedAt: today(),
    difficulty: d.difficulty,
    difficultyNote: d.difficultyNote ? clip(d.difficultyNote, 160) : undefined,
    summary: clip(d.summary),
    testing: { effort: clip(d.testing.effort, 80), note: clip(d.testing.note, 300) },
    live,
    startHere: clip(d.startHere),
    flow: clip(d.flow || "Authorization code", 120),
    // Only a positive discovery result counts as tested: discovery covers OpenID sign-in, not every app flow.
    pkce: disc?.pkceS256 ? "Supported (S256)" : clip(d.pkce || "Not stated", 80),
    pkceEvidence: disc?.pkceS256 ? "Tested" : undefined,
    steps,
    approval,
    scopes: scopes.map((x) => ({ name: x.name, purpose: x.purpose, sensitivity: x.sensitivity, evidence: x.evidence, quote: x.quote })),
    scopesSource,
    blockers,
    tested: s.tests,
    sources: [...cited.values()].slice(0, 12).map((p) => ({ title: clip(p.title, 200), url: p.url })),
    uncertain: d.uncertain.slice(0, 10).map((u) => clip(u, 300)),
    research: {
      model: s.modelUsed || s.models[0],
      pagesRead: s.pages.map((p) => ({ title: clip(p.title, 200), url: p.url })),
      claimsTotal: total,
      claimsSourced: sourced,
      log: [...s.log, ...doneLines].map((l) => clip(l, 300)),
    },
  });
  return { result: { status: "ok", guide }, log: doneLines };
}

/* Early stop: ambiguous, no OAuth, unknown, or no docs found. */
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
        research: { model: s.models[0], pagesRead: [], claimsTotal: 0, claimsSourced: 0, log: s.log },
      }),
    };
  } else {
    result = {
      status: "unknown",
      reason: id?.status === "ok" ? "No official OAuth documentation was found for this app." : id?.reason || "Couldn’t identify the app.",
    };
  }
  return { result };
}

function clip(s: string, max = 600) {
  const t = (s ?? "").trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

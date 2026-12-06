// Agent 1 — Researcher (SPEC.md section 5).
//   discover (code: Search + Map + keyword filter) → pick (AI 1) → read (code: Scrape)
//   → checklist (AI 2) → code confirms every quote and sets difficulty by fixed rules.
import { AiUnavailable, ask } from "./llm";
import { readPrompt } from "./prompts";
import { difficultyFrom } from "./rules";
import { ChecklistOut, PickOut, type Signals } from "./schemas";
import { baseDomain, excerpt, hostOf, quoteOnPage, type Page } from "./sources";
import type { AgentStateT, Candidate, Fact } from "./state";
import { map, scrape, search } from "./tools";

type Update = Partial<AgentStateT>;
const MAX_CANDIDATES = 40;
const MAX_PAGES = 6;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const cleanHost = (s: string) => hostOf(/^https?:\/\//i.test(s) ? s : `https://${s.trim()}`);
/** Untrusted text placed inside a prompt: no tag-like characters, limited length. */
const safe = (s: string, max = 300) => s.replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

const KEYWORDS = /oauth|auth|authoriz|scope|permission|verif|review|marketplace|partner|rate.?limit|changelog|consent|app.?(directory|store|listing)|publish|distribut|install/gi;
const HAS_KEYWORD = new RegExp(KEYWORDS.source, "i");
const DOCS_PATH = /\/(developers?|docs?|api|reference|guides?|platform|apps?)\b/i;
const NOISE = /\/(blog|now|news|demo|customers?|careers?|pricing|press|events?|webinars?|community|forum|changelog\/page)\b|\.well-known|\.(md|txt|xml|json|pdf)$/i;
const THIRD_PARTY = /(^|\.)(github\.com|stackoverflow\.com|medium\.com|reddit\.com|youtube\.com|wikipedia\.org|dev\.to|npmjs\.com|postman\.com|rapidapi\.com|zapier\.com|g2\.com|linkedin\.com|x\.com|twitter\.com|facebook\.com)$/i;

/**
 * Hosts that look like the provider's developer docs, best first. A host counts as the
 * provider's own if its domain contains a word of the app's name or matches the website
 * given; others (aggregators, API catalogs) are used only if no host matches.
 */
function docsHosts(hits: { url: string }[], name: string, website: string): string[] {
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const own = (host: string) =>
    (website && baseDomain(host) === baseDomain(website)) || words.some((w) => baseDomain(host).includes(w));
  const score = new Map<string, number>();
  for (const h of hits) {
    const host = hostOf(h.url);
    if (!host || (THIRD_PARTY.test(host) && baseDomain(host) !== baseDomain(website))) continue;
    let s = (score.get(host) ?? 0) + 1;
    if (/^(developers?|docs|dev|api|platform)\./.test(host) || DOCS_PATH.test(new URL(h.url).pathname)) s += 2;
    if (website && baseDomain(host) === baseDomain(website)) s += 2;
    score.set(host, s);
  }
  if (website && !score.has(website)) score.set(website, 1);
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const owned = ranked.filter(own);
  return owned.length ? owned : ranked;
}

function rank(url: string, title: string, position: number): number {
  const kw = new Set((`${url} ${title}`.match(KEYWORDS) ?? []).map((k) => k.toLowerCase())).size;
  let s = kw * 2 + (DOCS_PATH.test(url) ? 2 : 0) + Math.max(0, 3 - position / 25);
  if (NOISE.test(url)) s -= 4;
  return s;
}
const key = (u: string) => u.replace(/[#?].*$/, "").replace(/\/$/, "").toLowerCase();

/* 1. Code: Search for the docs, Map the docs site, keep the 40 most relevant pages. */
export async function discover(s: AgentStateT): Promise<Update> {
  const { name, url = "" } = s.input;
  const website = cleanHost(url);
  const hits = await search(`${name} ${website} OAuth app developer documentation`.trim(), 6);
  const hosts = docsHosts(hits, name, website).slice(0, 2);

  // Map the best host twice (setup topics, then review topics) and the second host once.
  const jobs = [
    ...(hosts[0] ? [map(hosts[0], { search: "oauth" }), map(hosts[0], { search: "app review verification" })] : []),
    ...(hosts[1] ? [map(hosts[1], { search: "oauth" })] : []),
  ];
  const maps = await Promise.all(jobs.map((j) => j.catch(() => [])));

  const byUrl = new Map<string, Candidate>();
  const add = (u: string, title: string, pos: number) => {
    if (!HAS_KEYWORD.test(`${u} ${title}`)) return;
    const k = key(u);
    const c = { url: u.replace(/#.*$/, ""), title: title || u, score: rank(u, title, pos) };
    const old = byUrl.get(k);
    if (!old || old.score < c.score) byUrl.set(k, c);
  };
  hits.forEach((h, i) => hosts.includes(hostOf(h.url)) && add(h.url, h.title, i));
  maps.forEach((links) => links.forEach((l, i) => add(l.url, l.title, i)));
  const candidates = [...byUrl.values()].sort((a, b) => b.score - a.score).slice(0, MAX_CANDIDATES);

  return {
    hits,
    candidates,
    log: [
      hosts.length
        ? `Searched the web and mapped ${hosts.join(" and ")}: ${plural(candidates.length, "candidate page")} about OAuth.`
        : "Searched the web but found no developer docs site.",
    ],
  };
}

/* 2. AI call 1: identify the app and pick the 5–6 most useful pages. */
export async function pick(s: AgentStateT): Promise<Update> {
  const { name, url = "" } = s.input;
  const prompt = await readPrompt("researcher-pick", {
    name: safe(name, 80),
    website: safe(url, 120) || "(not given)",
    results: s.hits.map((h, i) => `<result id="S${i + 1}" url="${h.url}">${safe(h.title, 120)} — ${safe(h.content, 300)}</result>`).join("\n") || "(none)",
    pages: s.candidates.map((c, i) => `[P${i + 1}] ${c.url} — ${safe(c.title, 120)}`).join("\n") || "(none found)",
  });
  let out: PickOut;
  try {
    ({ out } = await ask({ role: "Researcher", model: s.models.researcher, fallback: s.models.fallback, backup: s.models.backup, prompt, name: "pick", schema: PickOut, usage: s.usage }));
  } catch (e) {
    if (!(e instanceof AiUnavailable)) throw e;
    return {
      identity: { status: "unknown", name, website: cleanHost(url), category: "", docsDomains: [], candidates: [], altAuth: "", reason: `The AI service is busy right now (${e.message.replace(/^.*: /, "")}). Please try again in a few minutes.`, pick: [] },
      log: ["The Researcher's AI model was unavailable, so the app couldn't be identified."],
    };
  }

  // Official domains: only hosts that really appeared in what code fetched, or the app's own site.
  const website = cleanHost(url) || cleanHost(out.website);
  const seen = new Set([...s.hits.map((h) => hostOf(h.url)), ...s.candidates.map((c) => hostOf(c.url))]);
  const seenBases = new Set([...seen].map(baseDomain));
  const docsDomains = [...new Set(out.docsDomains.map(cleanHost))].filter(
    (d) => d && !THIRD_PARTY.test(d) && (seen.has(d) || seenBases.has(baseDomain(d)) || (website && baseDomain(d) === baseDomain(website))),
  );
  if (website && !docsDomains.some((d) => baseDomain(d) === baseDomain(website))) docsDomains.push(website);
  const official = new Set(docsDomains.map(baseDomain));

  // Only the pages the AI chose, and only on official domains. No topping up with pages it didn't pick:
  // picking nothing is how it says the pages are about a different product.
  const urlOf = (id: string) =>
    id.startsWith("S") ? s.hits[Number(id.slice(1)) - 1]?.url : s.candidates[Number(id.replace(/^P/, "")) - 1]?.url;
  const picked = [...new Set(out.status === "ok" ? out.pick.map(urlOf) : [])]
    .filter((u): u is string => !!u && official.has(baseDomain(hostOf(u))))
    .slice(0, MAX_PAGES);

  const identity: PickOut = { ...out, website, docsDomains: docsDomains.slice(0, 4) };
  const line =
    out.status === "ok"
      ? `Identified ${out.name} (${website}). Picked ${plural(picked.length, "official page")} to read.`
      : out.status === "ambiguous"
        ? `“${name}” could mean ${plural(out.candidates.length, "different app")}.`
        : out.status === "no_oauth"
          ? `${out.name} doesn’t appear to offer OAuth for third-party apps.`
          : `Couldn’t tell which app “${name}” is.`;
  return { identity, picked, log: [line] };
}

/* 3. Code: read the picked pages one at a time (free plan: 10 a minute). */
export async function read(s: AgentStateT): Promise<Update> {
  const pages: Page[] = [];
  for (const url of s.picked) {
    try {
      const r = await scrape(url);
      if (r.status >= 400 || r.markdown.trim().length < 200) continue;
      pages.push({ id: `P${pages.length + 1}`, url, title: r.title, excerpt: excerpt(r.markdown, 9000), fullText: r.markdown });
    } catch (e) {
      console.warn(`scrape failed for ${url}: ${(e as Error).message}`);
      if (/credits|rejected/i.test((e as Error).message)) throw e;
    }
  }
  return {
    pages,
    log: [pages.length ? `Read ${plural(pages.length, "official page")}.` : "Couldn’t read any of the official pages."],
  };
}

/** Code check for a signal: its quote must be on its page, or it counts as unknown. */
function checkSignals(sig: Signals, pages: Page[]): Signals {
  const ok = (x: { page: string; quote: string }) => {
    const p = pages.find((pg) => pg.id === x.page.trim().toUpperCase());
    return !!p && quoteOnPage(x.quote, p);
  };
  const out = { ...sig } as Signals;
  for (const k of Object.keys(sig) as (keyof Signals)[]) {
    const v = sig[k];
    if (v.value !== "unknown" && !ok(v)) out[k] = { ...v, value: "unknown" } as never;
  }
  return out;
}

/* 4. AI call 2: answer the 12-question checklist; code keeps only facts whose quote is on the page. */
export async function checklist(s: AgentStateT): Promise<Update> {
  const id = s.identity!;
  const prompt = await readPrompt("researcher-checklist", {
    name: safe(id.name, 80),
    website: safe(id.website, 120),
    pages: s.pages.map((p) => `<page id="${p.id}" url="${p.url}" title="${safe(p.title, 150).replace(/"/g, "'")}">\n${p.excerpt}\n</page>`).join("\n\n"),
  });
  let out: ChecklistOut;
  try {
    ({ out } = await ask({ role: "Researcher", model: s.models.researcher, fallback: s.models.fallback, backup: s.models.backup, prompt, name: "checklist", schema: ChecklistOut, usage: s.usage }));
  } catch (e) {
    if (!(e instanceof AiUnavailable)) throw e;
    const unknown = { value: "unknown" as const, page: "", quote: "" };
    out = {
      answers: [],
      signals: {
        paid_or_partner: unknown, manual_registration: unknown, review_required: unknown, security_assessment: unknown,
        sensitive_scope_approval: unknown, user_cap_before_approval: unknown, limits_depend_on_approval: unknown,
        org_admin_approval: unknown, multi_region_or_instance: unknown, wait: unknown,
      },
    };
    return {
      checklist: out,
      difficulty: difficultyFrom(out.signals),
      notices: ["The research model was busy, so the checklist couldn’t be answered. Everything below is unverified."],
      log: ["The Researcher's AI model was unavailable; continuing with an unverified guide."],
    };
  }

  // Code check 1: every quote must really be on the page it cites.
  const facts: Fact[] = [];
  let dropped = 0;
  for (const a of out.answers) {
    for (const f of a.facts) {
      const page = s.pages.find((p) => p.id === f.page.trim().toUpperCase());
      if (page && quoteOnPage(f.quote, page)) {
        facts.push({ id: `F${facts.length + 1}`, q: a.q, fact: f.fact.trim().slice(0, 400), quote: f.quote.trim().slice(0, 400), page });
      } else dropped++;
    }
  }
  const signals = checkSignals(out.signals, s.pages);
  const difficulty = difficultyFrom(signals);
  const answered = new Set(facts.map((f) => f.q)).size;
  return {
    checklist: { ...out, signals },
    facts,
    difficulty,
    log: [
      `Answered ${answered} of 12 checklist questions with ${plural(facts.length, "quoted fact")}${dropped ? `; dropped ${dropped} whose quote wasn’t on the page` : ""}.`,
      `Difficulty by the fixed rules: ${difficulty.difficulty}. ${difficulty.reason}`,
    ],
  };
}

# OAuth Compass — Project Spec

> Source of truth for the project. Built from the "APM Integrations" take-home brief
> (section 1) and the OAuth Compass HTML prototype. Last updated 2026-12-06.

## 1. The assignment

A developer building an AI agent wants their users to connect an app. Before launch they
may need to create an OAuth app with the provider and get it approved. Help them understand
that path and make progress on it: look up an app, get a guide they can use and share, and
know what to do next.

A developer using the result should understand:

1. How easy or difficult it is to get their OAuth app ready for use.
2. The likely time and effort involved, including any wait for approval.
3. The requirements and nuances that could affect their setup.
4. What an agent can do for them and where they need to take over.

Goal: a library of guides for 100 OAuth apps (demonstrate a few varied ones), plus live
generation: submit an app name or website, and an agent investigates and writes a shareable
guide in real time. Agents should investigate and *attempt* as much setup as practical. Be
clear about what was tested, what sources support, and what remains uncertain.

## 2. Product principles

- **The wait varies more than the work.** Lead with the approval path and timeline.
- **Trust beats breadth.** Every claim carries an evidence label; admit what we don't know.
- **Short answer first,** plain language, detail below.
- **Free to run.** No paid services.

Evidence labels:

| Label | Meaning |
|---|---|
| Tested | The agent ran something against the provider and saw the result. |
| From official docs (`Sourced`) | Backed by a quote that (1) code confirmed is on the cited official page and (2) a second model confirmed supports the claim. |
| Unverified (`Uncertain`) | Inferred, conflicting, or the quote didn't hold up. A lead, not a fact. |
| Estimate | Our estimate of effort. |

## 3. Environment variables (all free tiers)

| Name | Required | Purpose |
|---|---|---|
| `GOOGLE_API_KEY` | Yes | Google Gemini writes and checks guides. |
| `FIRECRAWL_API_KEY` | Yes | Web search limited to the provider's official docs, and reading those pages. |
| `GEMINI_MODEL` | No | Models to try in order, comma-separated. Default `gemini-3.5-flash,gemini-3-flash-preview,gemini-3.5-flash-lite`. |
| `LANGSMITH_API_KEY` | No | Records agent runs and quality-test experiments. |
| `LANGSMITH_TRACING` | No | `true` to record every agent run. |
| `LANGSMITH_PROJECT` | No | LangSmith project name. |

Keys live only in `.env.local` (git-ignored) and are only read on the server.

**Free-tier limits (checked Dec 6, 2026):** Gemini allows about 20 requests per model per
day; a guide uses 3 (identify, write, support check). The model list multiplies the
allowance. Firecrawl charges 2 credits per search plus 1 per page read; a guide uses about
32 (6 searches, up to 20 pages read). Check the free plan's credits on the Firecrawl dashboard.

## 4. Tech stack

- Next.js (App Router) + TypeScript + Tailwind CSS — website and server in one app.
- LangGraph.js + LangChain.js — the research agent.
- Google Gemini via `@langchain/google-genai`; Firecrawl search API called directly (no SDK).
- zod — every guide is validated against one schema (`lib/schema.ts`).
- LangSmith — tracing and the quality-test dataset (`oauth-compass-gold`).
- Storage: JSON files in `data/guides/` locally; Neon (free Postgres) when deployed (M5).
- Hosting: Vercel free plan (M5).

## 5. The research agent (LangGraph)

```
identify ─ok→ research ─pages→ write → probe → assemble
    └─ambiguous / no OAuth / unknown→ finish ←─no docs found─┘
```

1. **identify** — one web search plus Gemini: which app is this, and which domains hold its
   official developer docs? Only domains seen in the search results are accepted. Stops early
   with `ambiguous` (candidates for the user to pick), `no_oauth` or `unknown`.
2. **research** — five Firecrawl searches limited to the official docs domains (register an
   app, scopes, distribution to other users, review/approval, endpoints/PKCE). Keeps up to
   10 pages and the paragraphs most about OAuth setup.
3. **write** — Gemini writes the guide as structured output; every claim cites a source ID
   and an exact quote. Web content is treated as data, never as instructions.
4. **probe** — safe tests with no account: fetch the OpenID discovery document; call the
   authorize endpoint with a fake client ID (skipped if robots.txt disallows it). The
   authorize URL is only used if it appears in the docs and belongs to the provider.
5. **assemble** — fact-check: code confirms each quote is on its page; a second, lighter
   model confirms each quote supports its claim. Anything failing either check becomes
   Unverified. URLs the agent didn't read are impossible by construction.

Models are tried in order; a model that is out of quota, unavailable or silent for 120 s is
skipped. Progress lines stream to the caller.

## 6. Data schema

`lib/schema.ts` (zod). A guide holds: id, name, website, category, icon, status
(`ok | ambiguous | no_oauth | unknown`), generated, checkedAt, difficulty (+ note), summary,
testing {effort, note}, live {effort, wait, note, evidence, source, quote}, startHere, flow,
pkce (+ evidence), steps[], approval[], scopes[], blockers[] (each with evidence, source,
quote), tested[], sources[], uncertain[], and for agent guides `research` {model, pagesRead,
claimsTotal, claimsSourced, log}.

## 7. Quality testing

`npm run eval` runs the agent on the five hand-checked guides (GitHub, Slack, Notion,
Webflow, Google Drive) and records an experiment in LangSmith. Per app it scores:

- **Pass rule:** difficulty matches exactly AND the provider-review path scores ≥ 0.5
  (match = 1; "depends" vs yes/no = 0.5).
- Also reported: scope coverage, share of claims sourced, made-up links (must be 0), tests run.

Target: 4 of 5 pass. `npm run eval -- --rescore` re-scores saved answers without API calls.

## 8. Screens

- **Library** `/` — table of guides; filter. (M4: coverage counter "N of 100".)
- **Guide** `/guide/[id]` — at a glance, the four questions, sources. (M4: checklist,
  coding-agent prompt, copy link / Markdown, research log.)
- **Generate** `/generate` — name + website, live progress, "which app did you mean?".
- **Method** `/method` — what each evidence label means.

API: `GET /api/guides`, `GET /api/guides/[id]`, `POST /api/generate` (M3b, streams progress).

## 9. Out of scope

User accounts, paid services, registering apps on the user's behalf.

## 10. Folder structure

```
app/            pages and API routes
components/     UI pieces (Sidebar, GuideView, LibraryTable, Logo, ui)
lib/
  schema.ts     guide schema          labels.ts  display labels
  guides.ts     cached reads          store.ts   saving
  env.ts        settings              slug.ts    ids and dates
  agent/        graph, state, nodes, model, prompts, tools (search), probe (tests), sources (fact-check)
scripts/        generate.ts (npm run agent), eval.ts (npm run eval)
data/guides/    one JSON file per guide
evals/results/  latest quality-test answers and scores
```

## 11. Milestones

| | What | Done when |
|---|---|---|
| M1 ✅ | Project setup | App runs |
| M2 ✅ | Library, guide and method pages; 5 starter guides | Guides browsable |
| M3a ✅ | Agent, fact-check + support check, safe tests, quality test | 4 of 5 pass |
| M3b ✅ | Generate page: live progress, "which app?" picker, save + refresh library | A guide is generated in the browser |
| M4 | Checklist, coding-agent prompt, copy link/Markdown, research log, batch tool + list of 100 apps, ~15 varied guides, coverage counter | Varied library, spot-checked |
| M5 | Neon database, Vercel deploy, per-visitor daily limit, reviewer write-up | A stranger can open the link and generate a guide |

Demo apps to add in M4: Linear, Dropbox, Microsoft 365, Atlassian, HubSpot, Zoom, Shopify,
Salesforce, Spotify, X.

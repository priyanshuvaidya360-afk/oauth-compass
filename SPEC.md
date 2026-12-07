# OAuth Compass — Project Spec

> Source of truth for the project. Built from the "APM Integrations" take-home brief
> (section 1) and the OAuth Compass HTML prototype. Last updated 2026-12-06.

## 0. Project context

Take-home assignment for an APM Integrations role at Composio, a platform that connects AI
agents to hundreds of apps. **Problem:** before a developer's users can "Connect your Gmail",
the developer must create an OAuth app with the provider and often get it approved. The docs
are scattered, and nobody can tell if it takes an hour or weeks. **Ask:** clear, actionable
guidance (where to start, what next, time and effort including approval waits, what to do
when blocked) as (1) a library of reviewed guides and (2) live generation for any app,
which reviewers will try with an unfamiliar app during the interview. **Judged on:**
understanding the developer's problem, useful guidance, sound judgment about evidence, and
thoughtful use of agents. **Constraints:** 6–8 hours, free tiers only, no credentials in
the repo. **Submission:** live link, source repo, short README.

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
| `OPENROUTER_API_KEY` | Yes | All AI models, through OpenRouter's free models. |
| `RESEARCHER_MODEL` | No | Researcher's model. Default `nvidia/nemotron-3-ultra-550b-a55b:free`. |
| `WRITER_MODEL` | No | Writer's model. Default `nvidia/nemotron-3.5-super-vl:free`. |
| `VERIFIER_MODEL` | No | Verifier's model; must be a different family from the Writer. Default `particle-ai/particle-1:free`. |
| `FALLBACK_MODEL` | No | Used once when a model fails. Default `openrouter/free` (OpenRouter picks a free model). |
| `GOOGLE_API_KEY` | No | Google Gemini's free tier, a backup with its own daily limit, separate from OpenRouter's 50. |
| `BACKUP_MODEL` | No | Gemini models, comma-separated, tried before OpenRouter. Default `gemini/gemini-3.5-flash-lite,gemini/gemini-flash-lite-latest`. |
| `AI_PROVIDER` | No | `gemini` tries Gemini first and falls back to OpenRouter's free models only when Gemini is busy, so OpenRouter's 50 a day last. |
| `FIRECRAWL_API_KEY` | Yes | Search, Map and Scrape of the provider's official docs. |
| `SUPABASE_URL` | No (yes when deployed) | Supabase project address, for storing guides online. |
| `SUPABASE_SECRET_KEY` | No (yes when deployed) | Server-only Supabase key (`sb_secret_…`). Never sent to the browser. |
| `GUIDE_STORE` | No | `supabase` or `files`: where new guides are saved. Default: Supabase on Vercel, files locally. |
| `LIMITS` | No | `on`/`off`: daily generation limits. Default: on when deployed on Vercel. |
| `DAILY_LIMIT_PER_VISITOR` | No | New guides per visitor per day (default 3). |
| `DAILY_LIMIT_TOTAL` | No | New guides per day for the whole site (default 25). |
| `LANGSMITH_API_KEY` | No | Records agent runs and quality-test experiments. |
| `LANGSMITH_TRACING` | No | `true` to record every agent run. |
| `LANGSMITH_PROJECT` | No | LangSmith project name. |

Keys live only in `.env.local` (git-ignored) and in Vercel's settings, and are only read on
the server. `npm run check-keys` tests every key without printing it.

Model IDs were checked against OpenRouter's public model list on Dec 6, 2026. The originally
planned verifier `inclusionai/ling-3.2-flash:free` does not exist there (no free inclusionAI
model is listed), so the default is Baidu ERNIE, a third model family.

**Free-tier limits (checked Dec 6, 2026):**

- **OpenRouter free models:** 20 requests a minute and 50 a day per account (1,000 a day
  after buying at least 10 credits once). Over the limit: error 429 until the next day.
  The docs don't say whether failed requests count, so we assume they do. A guide uses
  at most 4 AI calls (5–8 if fallbacks are needed), so about 10 guides a day.
- **Firecrawl free plan:** 1,000 credits a month, 10 requests a minute per endpoint, 2 at a
  time. Search costs 2 credits per 10 results, Map 1 per call, Scrape 1 per page. A guide
  uses about 11 (1 search + 3 maps + up to 6 pages), so about 90 guides a month. Over the
  limit: requests fail until the next month.

## 4. Tech stack

- Next.js (App Router) + TypeScript + Tailwind CSS — website and server in one app.
- LangGraph.js + LangChain.js — the research agent.
- OpenRouter free models through its OpenAI-compatible API, called directly with function
  calling for structured answers. Firecrawl's API called directly (no SDK).
- zod — every guide is validated against one schema (`lib/schema.ts`).
- LangSmith — tracing and the quality-test dataset (`oauth-compass-gold`).
- Storage: JSON files in `data/guides/` (shipped with the site); agent guides made on the live
  site go to a private Supabase Storage bucket (`lib/online.ts`), which needs no table setup.
- Hosting: Vercel free plan (M5).

## 5. The agents (LangGraph)

Three agents, **at most 4 AI calls per guide**. Code does all fetching; AI only thinks.

```
RESEARCHER                              WRITER               VERIFIER
search → map → filter → [AI 1 pick] →   [AI 3 arrange] →     code checks → safe tests →
scrape → [AI 2 answer checklist]        (writer-skill.md)    [AI 4 judge] → guide
   └─ ambiguous / no OAuth / no docs → stop early and say why
```

**1. Researcher** (model: `RESEARCHER_MODEL`)
- Code: one Firecrawl **Search** for the app's developer docs. Only domains that appear in
  the results can count as official. (Ambiguous name, no OAuth or unknown app: stop early.)
- Code: Firecrawl **Map** on the docs domain (searching "oauth", then "app review
  verification"; plus "oauth" on a second docs domain if there is one). A docs domain must
  contain a word of the app's name or match the website given. Keep URLs whose address or
  title contains a keyword (oauth, auth, authorization, scope, permission, verification,
  review, marketplace, partner, rate limit, changelog); top 40 by keyword hits, with blog,
  news and demo pages ranked down.
- **AI call 1:** identify the app and pick the 5–6 most useful URLs from those 40.
- Code: **Scrape** the picked pages one at a time (free plan: 10 requests a minute).
- **AI call 2:** answer the 12-question checklist (section 7). Every answer needs a source
  URL and an exact quote, or it is marked `uncertain`. Code keeps only facts whose quote is
  really on the page, and sets difficulty from the difficulty signals by the fixed rules
  (section 8) before the Writer starts, so the Writer's verdict matches.

**2. Writer** (model: `WRITER_MODEL`)
- **AI call 3:** turn the Researcher's verified facts into the guide JSON schema (section 6),
  citing fact IDs (F1, F2…) rather than writing its own quotes,
  following `prompts/writer-skill.md`: verdict first, plain English, sentences under 20
  words, "Agent can do this" / "You take over" on every step, slow prerequisites under
  "Start today", and never a fact the Researcher didn't provide.

**3. Verifier** (model: `VERIFIER_MODEL`, a different family from the Writer)
- Code checks: each claim cites facts that exist and come from an official domain (so each
  quote is on its page); scope names appear word for word in the docs read; the finished
  guide matches the schema or isn't saved.
- Code: safe tests with no account (no AI calls): fetch the OpenID discovery document; call
  the authorize endpoint with a fake client ID (skipped if robots.txt disallows it). These
  produce the `Tested` label.
- **AI call 4:** for each claim, "does this quote support this claim? yes / partly / no".
  Partly or no downgrades the claim to `uncertain`.

Web content is always treated as data, never as instructions. Progress lines stream to the
caller.

**Reliability rules** (the live interview demo must not fail):
- Each AI call tries the reliable free providers first: Groq (`FAST_MODEL`) and each Gemini model
  in `BACKUP_MODEL` (comma-separated, each with its own free limit), then OpenRouter's
  `FALLBACK_MODEL` and the role's own model last. A model that says it is busy is skipped for a
  short while. If all fail, Groq and Gemini get two more tries after 8 s and 20 s. Once
  OpenRouter reports its daily limit used up, it is skipped until the server restarts. If that fails
  too, the guide is returned partly done, the missing parts marked `uncertain`, with a
  friendly message.
- Every generated guide is cached and reused for 7 days unless someone presses "Re-check"
  (a link on each guide, or "Research again" on the Generate page). Hand-checked guides are
  always reused, and an agent guide never overwrites one: it is saved as `<id>-agent`.
- If the Verifier model is unavailable, claims whose quote code confirmed on the page stay
  `Sourced`, and the research log says they weren't judged by a second model.
- AI calls are counted per guide and logged (the free tier is about 50 requests a day, and
  failed requests are assumed to count).

Prompts live in `prompts/` as readable files (section 12); code fills in their
`{{placeholders}}`. Every attempt (including failed ones and fallbacks) is counted and
stored in the guide's research log as `aiCalls`.

## 6. Data schema

`lib/schema.ts` (zod). A guide holds: id, name, website, category, icon, status
(`ok | ambiguous | no_oauth | unknown`), generated, checkedAt, difficulty (+ note), summary,
testing {effort, note}, live {effort, wait, note, evidence, source, quote}, startHere, flow,
startToday[] ({item, owner, evidence, source, quote}: slow prerequisites), pkce (+ evidence),
steps[], approval[], scopes[] (sensitivity includes "triggers review"), blockers[] (each with
evidence, source, quote), tested[], sources[], uncertain[], agentDrafts[] {title, why},
handoffEmail (questions for the provider's support), and for agent guides `research`
{model, aiCalls, pagesRead, claimsTotal, claimsSourced, log}.

## 7. Research checklist (12 questions)

The exact wording lives in `prompts/researcher-checklist.md`. The Researcher answers each
question with page IDs and exact quotes, or "Unknown".

1. **Register:** where is the OAuth app created; self-serve or on request?
2. **Account:** what account, plan or role is needed to register?
3. **Technical:** flow and endpoints, PKCE, token expiry, refresh tokens and rotation.
4. **Redirect URIs:** HTTPS only, localhost, exact match, how many.
5. **Scopes:** which scopes read and write the main data; which are sensitive or restricted.
6. **Testing mode:** usable right away with your own account; user cap or warning?
7. **Distribution:** what changes so others can install it; must each customer's admin approve?
8. **Review:** is a provider review required before other users can connect, and when?
9. **Review requirements:** privacy policy, demo video, domain verification, security assessment.
10. **Wait:** how long review takes, according to the pages.
11. **Regions and instances:** separate data centres, regions or per-customer instances.
12. **Limits and changes:** rate limits tied to approval, and recent changes or deprecations.

It also returns ten signals, each `yes | no | unknown` with the quote that decides it:
paid_or_partner, manual_registration, review_required, security_assessment,
sensitive_scope_approval, user_cap_before_approval, limits_depend_on_approval,
org_admin_approval, multi_region_or_instance, and wait
(`none | under_1_day | 1_to_14_days | over_14_days | unknown`). A signal whose quote isn't on
its page counts as unknown.

## 8. Difficulty rules

Code sets difficulty from the signals (`lib/agent/rules.ts`), not the AI. Only things required
for every app count.

- **Hard** if any: paid plan, or a partner program you must apply to, to register (a free
  developer or partner sign-up doesn't count); credentials only on request
  (manual_registration); a security assessment to launch; or a wait over 2 weeks for a
  required approval.
- **Moderate** if any: a provider review before other users can connect; separate approval
  for the scopes an agent needs; a user cap or unverified-app warning until approval; lower
  rate limits or API access until approval; or a wait of 1 day to 2 weeks for a required
  approval.
- **Easy** otherwise.
- A wait only counts when something must be approved (so an optional Marketplace review
  doesn't make an app Hard). Requirements that only apply to an optional marketplace or
  app-directory listing (partner agreement, listing review, listing security review) are not
  signals at all; the Researcher records them as facts instead (added Dec 7 after spot-checks).
- Per-customer admin approval and regions don't change difficulty; they're mentioned in
  the note ("Also: …").
- An unconfirmed signal never raises difficulty. The note lists up to two, most telling
  first: "Couldn't confirm whether it needs …".

Checked offline against the five hand-checked guides: all five match. To be confirmed by
the quality test with real AI.

## 9. Quality testing

`npm run eval` runs the agent on the five hand-checked guides (GitHub, Slack, Notion,
Webflow, Google Drive) and records an experiment in LangSmith. Per app it scores:

- **Pass rule:** difficulty matches exactly AND the provider-review path scores ≥ 0.5
  (match = 1; "depends" vs yes/no = 0.5).
- Also reported: scope coverage, share of claims sourced, made-up links (must be 0), tests run.

Target: 4 of 5 pass. `npm run eval -- --rescore` re-scores saved answers without API calls.

## 10. Screens

- **Library** `/` — table of guides; filter; coverage counter "N of 100 target apps" and the
  uncovered apps as one-click "research it" links (list in `data/apps.json`).
- **Guide** `/guide/[id]` — verdict, start today, step checklist (saved in the browser),
  coding-agent prompt, copy link / Markdown, research log, and a person's spot-check note.
- **Generate** `/generate` — name + website, live progress, "which app did you mean?".
- **Method** `/method` — what each evidence label means.

API: `GET /api/guides`, `GET /api/guides/[id]` (`?format=md` for Markdown), `POST /api/generate`
(streams progress; limited per visitor per day when deployed, `lib/limits.ts`).

## 11. Out of scope

User accounts, paid services, registering apps on the user's behalf.

## 12. Folder structure

```
app/            pages and API routes
components/     UI pieces (Sidebar, GuideView, LibraryTable, Logo, ui)
lib/
  schema.ts     guide schema          labels.ts  display labels
  guides.ts     cached reads          store.ts   saving
  env.ts        settings              slug.ts    ids and dates
  agent/        graph (wiring), researcher, writer, verifier, llm (OpenRouter), tools (Firecrawl),
                schemas (AI answer formats), rules (difficulty), prompts (loader), probe (safe
                tests), sources (quote check), state
scripts/        generate.ts (npm run agent), eval.ts (npm run eval), check-keys.ts (npm run check-keys),
                batch.ts (npm run batch: fill the library from data/apps.json)
prompts/        system.md (shared rules for every AI call), researcher-pick.md (AI 1),
                researcher-checklist.md (AI 2), writer-skill.md (AI 3), verifier-judge.md (AI 4)
data/apps.json  the 100 target apps
data/guides/    one JSON file per guide
evals/results/  latest quality-test answers and scores
```

## 13. Milestones

| | What | Done when |
|---|---|---|
| M1 ✅ | Project setup | App runs |
| M2 ✅ | Library, guide and method pages; 5 starter guides | Guides browsable |
| M3a ✅ | Agent, fact-check + support check, safe tests, quality test | 4 of 5 pass |
| M3b ✅ | Generate page: live progress, "which app?" picker, save + refresh library | A guide is generated in the browser |
| M3c ✅ | Switch to OpenRouter and the three agents (Researcher, Writer, Verifier), writer-skill.md, reliability rules, 7-day cache | Quality test still passes 4 of 5 within 4 AI calls per guide |
| M4 ✅ | Checklist, coding-agent prompt, copy link/Markdown, research log, batch tool + list of 100 apps, ~15 varied guides, coverage counter | Varied library, spot-checked |
| M5 ✅ | Supabase database, Vercel deploy, per-visitor daily limit, reviewer write-up | A stranger can open the link and generate a guide |

Demo apps to add in M4: Linear, Dropbox, Microsoft 365, Atlassian, HubSpot, Zoom, Shopify,
Salesforce, Spotify, X.

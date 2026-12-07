# OAuth Compass

**Live:** https://oauth-compass-khaki.vercel.app · **Spec:** [`SPEC.md`](SPEC.md) · **UI design:** [`docs/DESIGN.md`](docs/DESIGN.md)

Before a developer's users can click "Connect your Slack", the developer has to register an OAuth
app with Slack and, for many providers, get it reviewed. The steps are spread across docs pages,
and nobody can tell you whether it takes an hour or six weeks. OAuth Compass answers four
questions for each app:

1. **How hard is it?** Easy / Moderate / Hard, set by fixed rules (not an AI's opinion).
2. **How long will it take?** Your effort, and separately the provider's approval wait.
3. **What could trip me up?** Requirements, sensitive scopes, user caps, regions and pitfalls.
4. **What can an agent do for me?** Every step is marked "Agent can do" or "You", and there's a
   ready-made prompt for a coding agent such as Claude Code or Cursor.

## What to try

- **Library** (`/`): 22 guides (5 hand-checked, 17 agent-written; 9 of those spot-checked by a person), filterable and sortable. Shows how many of the 100 target apps
  are covered; click any uncovered app to research it.
- **A guide**, for example `/guide/google-drive` (hand-checked, Hard) or `/guide/spotify` (agent-written).
  Click any evidence label to see the exact sentence from the official docs. **Copy Markdown**,
  **Copy link** and **Copy prompt for coding agent** make it shareable.
- **Generate** (`/generate`): type any app name, including one not in the library. Three agents
  research the official docs live (about 30–60 seconds) and save a shareable guide.
- **Method** (`/method`): what each evidence label means and the difficulty rules.

## How it works

Three agents (LangGraph), **at most 4 AI calls per guide**. Code does all the fetching; the AI only
reads and reasons.

| Step | Who | What |
|---|---|---|
| Find | code | Web search for the app's developer docs, then a site map of those docs filtered to OAuth, review, scope and limits pages. Only domains that showed up in search count as official. |
| **Researcher** | AI 1 + AI 2 | Confirms which app is meant (or asks "which one did you mean?") and picks the 5–6 most useful pages. After code fetches them, it answers a 12-question checklist with an exact quote for every fact. |
| Quote check | code | Throws away any fact whose quote isn't really on the cited page. |
| Difficulty | code | Fixed rules over 10 yes/no/unknown signals (SPEC.md §8). A signal the docs don't confirm never makes an app harder; it's listed as "Couldn't confirm". |
| **Writer** | AI 3 | Turns the surviving facts into the guide. It cites fact IDs and cannot add facts. |
| **Verifier** | code + AI 4 | Checks every cited fact exists and is on an official domain; **runs safe live tests** (fetches the OpenID discovery document; calls the authorize endpoint with a fake client ID); then asks a separate AI call whether each quote supports its claim. "Partly" or "no" downgrades the claim to Unverified. |

**Evidence labels.** Every claim is one of: **Tested** (we ran it against the provider),
**From official docs** (quote confirmed on the page by code *and* judged supportive),
**Unverified** (a lead, not a fact), or **Estimate**. Agent guides carry a banner saying no person
has reviewed them, unless one has (see spot-checks below).

**Why agents don't "attempt setup" further.** Registering an OAuth app needs the developer's own
account, so the agent stops at what it can do without one: the live probes above. The guide then
marks each remaining step as agent-doable (code, scope mapping, drafts of the privacy policy or
review answers) or yours (account, secrets, submissions).

## Quality: what I measured

- **Quality test** (`npm run eval`): reruns the agent on the five hand-checked guides (GitHub,
  Slack, Notion, Webflow, Google Drive) and scores the difficulty and provider-review path against
  them. **Result (Dec 7, Gemini Flash-Lite): 4 of 5 pass, the target**, up from 1 of 5 before the
  spot-check prompt fixes. Google Drive is the miss: Moderate instead of Hard (the agent didn't
  reach the restricted-scope security assessment page). No made-up links in any guide; 41–89% of
  claims backed by a confirmed quote; 20–40 seconds and 4 AI calls per guide. Answers are in
  `evals/results/`.
- **Spot-checks.** I read every agent guide in the library against what I know of each provider.
  Where I disagree, the guide page shows a **"Spot-checked by a person"** note saying what's off
  (for example, Jira: the agent mistook *optional* Atlassian Marketplace listing rules for the
  OAuth app path). The spot-checks led to two prompt fixes (optional listings and free partner
  sign-ups are not difficulty signals), which turned three wrong "Hard" verdicts into the right level.

**Known limits, stated plainly:**
- Free models give different answers between runs, even at temperature 0. HubSpot came out Easy on
  one run and Moderate on the next. Difficulty is rule-based, so the variance comes from which
  facts the Researcher finds, which is why every claim shows its quote.
- On the free tier the live site sends every AI call to Google's Gemini Flash-Lite first (`AI_PROVIDER=gemini`),
  so the Verifier is usually a separate call, not a different model family. Gemini's free model is often
  "experiencing high demand"; then the call moves to OpenRouter's free models (50 calls a day). If both
  are busy, the agent stops and asks you to try again rather than writing a guide from nothing.
- Some docs sites block the free search service (X/Twitter's docs, for example). The agent then says
  it couldn't read official docs instead of guessing.
- Approval waits are rarely published; "Not published" is shown rather than an invented number.

## Run it locally

Needs [Node.js](https://nodejs.org) 20+.

```bash
npm install
cp .env.example .env.local     # then paste your free keys (links in the file)
npm run check-keys             # tests every key without printing it
npm run dev                    # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run agent -- "Linear" linear.app [--save]` | Research one app in the terminal |
| `npm run batch -- --next 5` | Fill the library from the list of 100 (`data/apps.json`) |
| `npm run batch -- --status` | Show coverage, no API calls |
| `npm run eval [-- --rescore]` | Quality test on the hand-checked guides |

Free-tier budget: Firecrawl's 1,000 credits a month cover about 90 guides (about 11 each).
Gemini Flash-Lite's free daily limit covers far more than that; OpenRouter's free tier allows 50
AI calls a day, about 10 guides.

## Deploy (Vercel + Supabase, both free)

1. Push this repo to GitHub and import it in Vercel (framework: Next.js, no build settings needed).
2. In Vercel → Settings → Environment Variables, add the keys from `.env.local`:
   `OPENROUTER_API_KEY`, `FIRECRAWL_API_KEY`, `GOOGLE_API_KEY`, `AI_PROVIDER=gemini`,
   `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (and optionally the `LANGSMITH_*` keys).
3. Deploy. Nothing to set up in Supabase: on first save the app creates a private Storage bucket
   `oauth-compass`, where guides made on the live site are stored (the site's disk is read-only).
4. Visitors can make 3 new guides a day each, and the site 25 in total (`DAILY_LIMIT_PER_VISITOR`,
   `DAILY_LIMIT_TOTAL`). Opening or reusing a saved guide is always free.

Keys are only read on the server; `.env.local` is git-ignored.

## Folder map

- `app/`: pages and API routes (`/api/guides`, `/api/guides/[id]?format=md`, `/api/generate`)
- `components/`: UI
- `lib/schema.ts`: the shape every guide must pass · `lib/agent/`: the three agents
- `lib/online.ts`, `lib/limits.ts`: online storage and daily limits
- `prompts/`: every AI instruction, as readable Markdown
- `data/guides/`: guides that ship with the site · `data/apps.json`: the 100 target apps
- `scripts/`: terminal tools · `evals/results/`: latest quality-test answers

# OAuth Compass

**Before you build an integration, find out how hard it is to get your own OAuth app approved, how long it will take, and what to do first.**

**Live app:** https://oauth-compass-khaki.vercel.app
**Built by** Priyanshu Vaidya, for Composio's APM Integrations take-home.

---

## Why I built this

Say you're building an AI agent and want your users to click "Connect Google Drive". Before that button works, you have to register your own OAuth app with Google and, depending on what you ask for, get it approved.

The OAuth flow is the same everywhere. What changes from provider to provider is everything around it:

- **GitHub:** create an app yourself, no review. The catch is organisations: new orgs restrict OAuth apps by default, so an org owner has to approve yours.
- **Slack:** other workspaces can install your app once public distribution is on. Slack doesn't review unlisted apps; a Marketplace listing is optional and reviewed.
- **Google Drive:** working for test users in an afternoon. But launch depends on the scopes you choose: `drive.file` is non-sensitive, while full-Drive scopes are restricted, and verification can take months and may need a security assessment.

Developers usually find this out halfway through, after piecing together docs, FAQs, changelogs and emails to support.

## What I learned

The setup steps are rarely the hard part. **What hurts is not seeing the slow parts early enough:** a provider review, documents like a privacy policy or demo video, and approvals from other people, such as an org owner or a customer's admin. Those decide whether launch is an afternoon or several weeks away.

So every guide in OAuth Compass is written as a **launch plan, not just instructions**: a verdict first, the slow things to start on day one, then the steps.

Three things surprised me along the way:

1. **Docs go stale fast.** My early notes said a GitHub OAuth app can have one callback URL. GitHub's changelog of 14 Aug 2026 raised it to 10, and PKCE has been supported since July 2025.
2. **Official docs contradict each other.** Notion's own pages disagree on whether a public connection must be reviewed before outside users can authorise it. The honest answer is "we don't know yet", so that's what the guide says.
3. **Optional and required look alike.** On Jira, the agent mistook the optional Atlassian Marketplace rules for the OAuth app path and rated it Hard. If an agent gets confused, developers do too, so separating "required" from "only if you want a listing" became a core rule.

## What's in the app

| Page | What it's for |
| --- | --- |
| **Library** (`/`) | 10 featured guides, chosen to span Easy to Hard (the 100 target apps are listed in `data/apps.json`) |
| **New guide** → **Research agent** (`/generate`) | Type any app; the agent researches it live |
| **How guides are checked** (`/method`) | The evidence labels and every check |
| A guide (`/guide/<app>`, e.g. `/guide/gmail`) | One app's launch plan |

Search any guide with **Ctrl/⌘ K**.

### The library

- **10 featured guides.** 5 hand-checked: GitHub, Slack, Notion, Webflow and Google Drive. 5 agent-written: Linear, Stripe, HubSpot, Zoom and Salesforce.
- **25 guides in total** ship with the site (5 hand-checked, 20 agent-written). Guides researched on the live site are saved too and open by link.
- **9 agent guides were spot-checked by a person**, and each shows the result: agrees for Linear, Spotify and Strava; partly for Dropbox, Gmail, Salesforce, Shopify and Zoom; disagrees for Jira.

| Level | Apps |
| --- | --- |
| **Easy** | GitHub, Slack, Notion, Linear, Airtable, Box, Calendly, Discord, Dropbox, Vercel |
| **Moderate** | Webflow, Stripe, Spotify, Shopify, HubSpot, Microsoft 365, Strava, Figma |
| **Hard** | Google Drive, Gmail, Salesforce, QuickBooks, Jira, Zoom, Asana |

A few examples of what the guides say: Salesforce needs a security review of 3–4 weeks; Stripe has an app review of 4 business days; Spotify caps users while your app is in development mode; Gmail's restricted scopes need verification plus a yearly third-party security assessment before public launch.

### What every guide tells you

- **How hard it is:** Easy, Moderate or Hard.
- **How long it takes, as three separate numbers:** effort to get it working, effort to launch, and the provider's wait. The wait says "Not published" when the provider doesn't say.
- **Start here:** the single first action.
- **Start today:** the slow things to begin on day one.
- **Who does each step:** marked **Agent can do** or **You**, and **Build** or **Launch**.
- **How sure we are:** an evidence label on every claim (below).
- **Composio setup:** every guide has a "Paste into the form" box with a **Using Composio?** switch. Turn it on and it fills in the Composio callback URL to register, `https://backend.composio.dev/api/v3/toolkits/auth/callback`, with a note that it must match `oauth_redirect_uri` in your Composio auth config. The GitHub, Gmail and Slack guides also mention that Composio-managed OAuth is available as an alternative.

### Taking a guide with you

Every guide has **Copy link**, **Copy Markdown** (for a ticket or doc), **Copy prompt for coding agent** (paste into Claude Code or Cursor), and a ready-to-send email to the provider's developer support for open questions. There's also an API: `/api/guides` and `/api/guides/<id>?format=md`.

## A 2-minute tour

1. **Open the Notion guide** to see how the app handles something nobody knows yet.
2. **Open the Google Drive guide** to see the hard case, and how your choice of scope changes launch.
3. **Click New guide and type any app** to watch the research agent work. A run takes 30–100 seconds.

## How the agent works

Built with LangGraph, in six stages:

```
App name or website
      │
1. FIND (code)        Firecrawl web search for the developer docs, then a map
                      of the docs site, filtered to OAuth, review, scope and
                      limits pages. Only domains found in search count as official.
      │
2. RESEARCHER (AI)    Confirms which app you mean (asks "which one did you mean?"
                      if it's ambiguous), picks the 5–6 most useful pages, and
                      answers a 12-question checklist with an exact quote per fact.
      │
3. QUOTE CHECK (code) Drops any fact whose quote isn't on the cited page.
                      If nothing survives, it says so instead of writing a guide.
      │
4. DIFFICULTY (code)  Fixed rules over 10 signals.
      │
5. WRITER (AI)        Turns the checked facts into the guide, citing fact IDs.
                      It can't add facts.
      │
6. VERIFIER           Code checks every cited fact exists and runs live tests.
   (code + AI)        A separate AI call judges whether each quote really supports
                      its claim; "partly" or "no" becomes "Not yet confirmed".
```

**Why it's built this way:**

- **Code fetches, AI thinks.** Search, mapping, quote checks and scoring are plain code. That keeps a guide to about 4 AI calls and ~11 search credits.
- **Difficulty isn't the AI's opinion.** It's set by fixed rules over 10 yes/no/unknown signals, such as "needs a security assessment", "user cap before approval", "partner programme" or "paid plan to register". An unconfirmed signal never makes an app look harder.
- **It stops rather than guesses.** No readable docs, no OAuth (API keys only), or the AI is busy: no guide is saved.
- **Free models, with fallbacks.** It tries Google Gemini Flash-Lite (two models) and Groq first, with OpenRouter's free models as a last resort. The Verifier is a separate call, but often not a different model family, so the quote check in code is the main safeguard.

## How guides are checked

Every claim carries a label:

| Label | Meaning |
| --- | --- |
| **Tested** | We ran it against the provider (discovery document, authorize endpoint) |
| **From official docs** | The quote is on the official page (checked by code) and supports the claim (checked by a second AI call) |
| **Not yet confirmed** | No quote, or the quote didn't fully support the claim. Listed under "To confirm" |
| **Estimate** | Effort estimates, always labelled |
| **To test** | A step you do and check yourself; no doc or live test backs it |

### Live tests

| App | What we tried | Result |
| --- | --- | --- |
| Notion | Authorize URL with a fake client ID | Live; redirects to an install page that needs sign-in |
| Webflow | Authorize URL with a fake client ID | Live; redirects to sign-in before any client check |
| Google | OpenID discovery document | Live; endpoints confirmed, PKCE S256 supported |
| Slack | OpenID discovery document | Live for Sign in with Slack; the install flow is sourced, not probed |
| GitHub | Authorize URL | Not tested: GitHub blocks automated requests (robots.txt) |
| Typeform (new app, 8 Dec) | Discovery document | None found; endpoints come from the docs |

Registering a real OAuth app needs the developer's own account, so the agent stops at sign-in.

### How well the agent does

**Quality test** (`npm run eval`): I re-ran the agent on the 5 hand-checked apps and compared.

- **4 of 5 matched** on difficulty and review path. The miss: Google Drive came out Moderate instead of Hard, because the agent didn't reach the page about the restricted-scope assessment.
- **0 made-up links.**
- **Share of claims backed by a confirmed quote:** GitHub 89%, Slack 82%, Notion 67%, Google Drive 60%, Webflow 41%.
- Each run took 21–37 seconds.

**What spot-checks changed:** besides the Jira mix-up above, spot-checks led to prompt fixes that turned three wrong "Hard" ratings into the right level. Three thin guides were rebuilt after an acceptance check, and the rules were tightened.

**Field test (8 Dec), Typeform, not in the library:** rated Easy in 43 seconds, but thin. It read 1 page, answered 1 of 12 checklist questions, and sourced 5 of 11 claims. The guide said so, which is the behaviour I want: thin evidence shows up as thin, not as confident.

## Key decisions

| Decision | Why |
| --- | --- |
| Verdict and time-to-ready first | "Is this an afternoon or weeks?" is the first question a developer asks |
| Your effort and the provider's wait, shown separately | The wait is what moves launch dates, and it's usually the part nobody publishes |
| Fixed rules for difficulty | The same facts always give the same answer, and you can see why |
| "Not yet confirmed" is a normal answer | A wrong fact can cost weeks; an honest gap tells you where to look |
| Required vs optional, always separated | Optional marketplace listings were the most common source of wrong "Hard" ratings |
| A few hand-checked guides, plus an agent for breadth | Depth shows the method is right; the agent covers the long tail |
| Free tiers only | A deliberate constraint, and it shaped the code-first pipeline |

**Cut on purpose:** step checkboxes. Guides are shared, and progress saved in one browser confuses teammates opening the same link.

## Limitations

This is an MVP: a focused slice to test whether a launch-plan guide actually helps developers.

- **Free tiers only.** Each visitor can research 3 new apps a day, and the site 25 a day in total. Opening a saved guide is always free, and generated guides are reused for 7 days. That's about 90 new guides a month; search credits are the limit.
- **Free models vary between runs.** Every claim shows its quote, so you can check it.
- **Agent guides nobody spot-checked may still contain mistakes.** Hand-checked guides are the most reliable.
- **Some docs sites block the free scraper** (for example X/Twitter). The agent then says so.
- **Approval waits are rarely published.** The guide says "Not published" rather than guessing.
- **The agent stops at sign-in pages.** It can't register an app for you.

## What I'd build next

1. **A timeline view of the approval path.** A Gantt-style chart showing what can run in parallel (privacy policy, domain verification, demo video), what blocks launch, and a realistic go-live date.
2. **More ways to connect.** Guides for GitHub Apps, service accounts, admin-consent apps and API-key apps, so developers can compare approaches, not just OAuth apps.
3. **Inside the Composio dashboard.** Show the guide at the moment a developer chooses their own OAuth app, with Composio-managed OAuth as the bridge while they wait for approval.
4. **Fill the library to 100.** The target list is in `data/apps.json`, and `npm run batch -- --next 10` fills the library from it, with spot-checks on the hard ones.
5. **Keep guides fresh.** Re-run the agent on a schedule and watch provider changelogs. The GitHub callback change is exactly what goes stale.
6. **Measure it.** Time from "I need my own OAuth app" to the first real user connected, and how often guides need correcting.

## Run it locally

Needs Node.js 20+.

```bash
git clone https://github.com/priyanshuvaidya360-afk/oauth-compass.git
cd oauth-compass
npm install
cp .env.example .env.local   # add free keys
npm run check-keys           # tests every key without printing it
npm run dev                  # http://localhost:3000
```

### Environment variables

Names match `.env.example`.

| Variable | Service | Required |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | OpenRouter free models (last-resort AI) | Yes |
| `RESEARCHER_MODEL`, `WRITER_MODEL`, `VERIFIER_MODEL`, `FALLBACK_MODEL` | Override model choices | No (defaults built in) |
| `GOOGLE_API_KEY`, `BACKUP_MODEL` | Google Gemini (free) | Optional |
| `AI_PROVIDER` | Set to `gemini` to try Gemini first | Optional |
| `GROQ_API_KEY`, `FAST_MODEL` | Groq (free, fast) | Optional, strongly recommended |
| `FIRECRAWL_API_KEY` | Firecrawl search, map, scrape | Yes |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Supabase (saved guides, daily limits) | Optional locally, required when deployed |
| `LANGSMITH_API_KEY`, `LANGSMITH_TRACING`, `LANGSMITH_PROJECT` | Run tracing | Optional |

### Other commands

```bash
npm run agent -- "Linear" linear.app [--save]   # research one app from the terminal
npm run batch -- --next 5                      # add the next apps from data/apps.json
npm run eval                                   # quality test on the hand-checked apps
npm run check-guides                           # validate every guide file
```

### Project structure

```
app/            pages and API routes (/api/guides, /api/guides/[id]?format=md, /api/generate)
components/     user interface
lib/agent/      the three agents, quote checks, difficulty rules, live tests
lib/schema.ts   the shape every guide must pass
prompts/        every AI instruction, as readable Markdown
data/guides/    guides that ship with the site
data/apps.json  the 100 target apps
scripts/        terminal tools (agent, batch, eval, check-keys, check-guides)
evals/results/  latest quality-test answers
```

No credentials are committed to this repository.

---

Thanks for reading. I'd be glad to walk through any of these decisions.

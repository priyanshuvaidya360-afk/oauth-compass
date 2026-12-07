# OAuth Compass

**Live app:** https://oauth-compass-khaki.vercel.app
**Docs:** [Product spec](SPEC.md) · [UI design](docs/DESIGN.md)

A developer building an AI agent wants their users to connect an app such as Slack, Gmail or
Salesforce. First they must create an OAuth app with that provider and often get it approved.
Today that means piecing together docs, guessing whether it takes an hour or six weeks, and
emailing the provider.

OAuth Compass lets a developer **look up any app and get a guide they can use and share**. The
guide says how hard setup is, how long it takes, where to start, what to do next, and what to do
when blocked. An agent researches apps outside the library live, in a few minutes.

---

## Try it in two minutes

1. **Open the [Library](https://oauth-compass-khaki.vercel.app).** 10 guides, hand-checked and
   AI-researched, across Easy, Moderate and Hard apps.
2. **Open a hard one: [Google Drive](https://oauth-compass-khaki.vercel.app/guide/google-drive)**
   (hand-checked). It shows the verdict, your effort versus the provider's wait, what to start on
   day one, and the restricted-scope security assessment that can take months.
3. **Compare an easy one: [Linear](https://oauth-compass-khaki.vercel.app/guide/linear)**
   (agent-written, spot-checked by a person).
4. **Generate a new one:** go to [Research agent](https://oauth-compass-khaki.vercel.app/generate)
   and type an app that isn't in the library, such as *Typeform* or *Mailchimp*. You watch the agent
   work step by step, then get a guide with its own shareable link.
5. **Share it:** on any guide, use **Copy link**, **Copy Markdown** (for a ticket or doc) or
   **Copy prompt for coding agent** (paste into Claude Code or Cursor).

---

## How this answers the brief

| The brief asks for… | What OAuth Compass does | Where to see it |
|---|---|---|
| Look up an app | Search box (⌘K) and a filterable library; any app outside it can be researched | Library, top search |
| A guide they can use | Numbered setup steps in order, each marked *Build* or *Launch* | Any guide → *Setup steps* |
| …and share | Every guide has a permanent link, a Markdown export and an API | *Copy link* / *Copy Markdown* |
| Know where to start | A single **Start here** action, plus **Start today**: slow items (reviews, privacy policy, verification) to begin on day one | Top of each guide |
| Know what to do next | Steps are split into *build* (works for you and test users) and *launch* (works for everyone) | *Setup steps* |
| How much time and effort | Three separate numbers: your effort to get it working, your effort to launch, and the provider's approval wait. "Not published" is shown rather than an invented wait | Verdict strip |
| What might block approval | Approvals table (required vs only-if), sensitive scopes, user caps, regions, and pitfalls with fixes | *Approvals*, *Scopes*, *Pitfalls* |
| How to proceed when blocked | Each pitfall has a fix; open questions are listed; a ready-to-send email to the provider's developer support asks them | *Pitfalls*, *Sources & research* |
| What an agent can do vs the developer | Every step is marked **Agent can do** or **You**, with a ready-made prompt for a coding agent | Step labels, *Copy prompt for coding agent* |
| Agent investigates and attempts setup | Three agents read the official docs; code runs safe live tests against the provider (see below) | *Research agent* page |
| Library goal of 100 apps | The Library shows 10 varied guides; a list of 100 target apps and a batch tool fill the library from it, and every guide anyone researches is saved and shareable by link | `data/apps.json`, `npm run batch` |
| Apps outside the library, in real time | Type any name or website; ambiguous names get a "which one did you mean?" picker; apps without OAuth are told so | *Research agent* page |

---

## A varied demo library

The Library shows **10 featured guides** (5 hand-checked, 5 agent-written) chosen to span Easy,
Moderate and Hard. In total **25 guides** ship with the site: 5 written and checked by hand, 20
written by the agent, 10 of those spot-checked by a person (the guide shows the person's note,
including where they disagree). Every guide opens at `/guide/<app>`, and guides visitors research
on the live site are saved there too.

| Level | Apps | Why they're interesting |
|---|---|---|
| **Easy:** create the app yourself, anyone can connect | GitHub, Slack, Notion, Linear, Airtable, Box, Calendly, Discord, Dropbox, Vercel | Under an hour; no provider review |
| **Moderate:** a review, user cap or marketplace step before launch | Webflow, Stripe, Spotify, Shopify, HubSpot, Microsoft 365, Strava, Figma | Spotify's user cap in development mode; Microsoft's publisher verification for multi-organisation apps; Stripe's app review (4 business days) |
| **Hard:** security assessment, partner programme or weeks of waiting | Google Drive, Gmail, Salesforce, QuickBooks, Jira, Zoom, Asana | Google's restricted-scope assessment (months); Salesforce's security review (3–4 weeks) |

The hand-checked five (GitHub, Slack, Notion, Webflow, Google Drive) are the reference answers
the agent is tested against.

---

## How the agent works

Three agents, built with LangGraph. Code does all the fetching and checking; the AI only reads
and writes. A run takes 30–100 seconds.

| Step | Who | What happens |
|---|---|---|
| Find | code | Web search for the app's developer docs, then a map of those docs filtered to OAuth, review, scope and limits pages. Only domains found in search count as official. |
| **Researcher** | AI | Confirms which app is meant (or asks "which one did you mean?"), picks the 5–6 most useful pages, then answers a 12-question checklist with an exact quote for every fact. |
| Quote check | code | Throws away any fact whose quote isn't really on the cited page. If nothing survives, the agent says so instead of writing a guide. |
| Difficulty | code | Fixed rules over 10 yes/no/unknown signals (for example "needs a security assessment", "user cap before approval"). Not the AI's opinion, so the same facts always give the same level. |
| **Writer** | AI | Turns the checked facts into the guide. It cites fact IDs and cannot add facts of its own. |
| **Verifier** | code + AI | Checks every cited fact exists on an official page, runs the live tests below, then asks a separate AI call whether each quote really supports its claim. "Partly" or "no" downgrades the claim to Not yet confirmed. |

**"Attempting setup."** Registering an OAuth app needs the developer's own account, so the agent
goes as far as it safely can without one. It fetches the provider's OpenID discovery document,
and calls the real authorize endpoint with a fake client ID to confirm it is live. The results
appear as **Tested** facts. The guide then hands over clearly: steps an agent can do (OAuth code,
scope mapping, drafts of review answers) and steps that need the developer (account, secrets,
submissions).

---

## Tested, sourced or uncertain

Every claim in every guide carries one of four labels. Click a label to see the exact sentence
from the official page.

| Label | Meaning |
|---|---|
| **Tested** | We ran it against the provider (discovery document, authorize endpoint) |
| **From official docs** | The quote is on the official page (checked by code) and supports the claim (checked by a second AI call) |
| **Not yet confirmed** | A lead, not a fact: no quote, or the quote didn't fully support it. Listed under *To confirm* |
| **Estimate** | Effort estimates, always labelled as such |

Agent-written guides are labelled **AI-researched** and carry a note saying how many claims quote
the docs and what is left to confirm.

---

## Quality: what I measured

- **Quality test** (`npm run eval`): reruns the agent on the five hand-checked apps and compares
  its difficulty level and review path with the reference answers. **Result: 4 of 5 match.** The
  miss is Google Drive, rated Moderate instead of Hard, because the agent didn't reach the
  restricted-scope assessment page. No made-up links in any guide; 41–89% of claims backed by a
  confirmed quote.
- **Spot-checks:** I compared agent guides against what I know of each provider. Where I
  disagree, the guide shows it (for example Jira: the agent mistook optional Atlassian Marketplace
  rules for the OAuth app path). The spot-checks led to fixes in the agent's instructions, which
  turned three wrong "Hard" ratings into the right level.
- **User acceptance check:** I tested every guide against a list of what a developer needs (core
  setup steps present, approvals realistic, consistent wording). Three thin guides were rebuilt
  and the rules were tightened for all future guides.

**Known limits, stated plainly:**
- **Answers vary between runs.** Free AI models give different answers between runs, so two
  runs on the same app can pick different facts. Every claim shows its quote, so a reader can check.
- **Hand-checked guides are the most reliable.** Agent guides that no person has spot-checked
  may still contain mistakes.
- **Free AI models only.** Each call tries two Google Gemini Flash-Lite models and Groq first, then
  OpenRouter's free models as a last resort. So the Verifier is a separate call, but often not a
  different model family. A busy free model can make a run take a few minutes.
- **Some sites can't be read.** Some docs sites block the free search service (X/Twitter, for
  example); the agent then says it couldn't read the official docs rather than guessing.
- **Approval waits are rarely published.** When they aren't, the guide says so.

---

## Product decisions

- **Rules, not AI, set the difficulty.** A developer planning a launch needs a level they can
  trust and compare across apps. The AI only finds facts; fixed rules turn facts into Easy,
  Moderate or Hard, and an unconfirmed signal never makes an app look harder.
- **Stop rather than guess.** If the docs can't be read, the app has no OAuth (for example it
  only offers API keys), or the AI is busy, the agent says so and saves nothing. A wrong guide
  costs a developer more than no guide.
- **Separate effort from waiting.** "Two hours of work, then up to six weeks of review" is the
  answer a developer actually needs, so the guide never folds the two together.
- **Built to reach 100 cheaply.** Generated guides are reused for 7 days, the library fills from a
  list of 100 apps in batches, and each new guide costs about 11 search credits and 4 AI calls,
  all on free tiers.
- **Safe to open to strangers.** Each visitor can make 3 new guides a day, and the site 25 in
  total, so a link shared publicly can't use up the free tiers. Opening a saved guide is always free.

---

## Path to 100 guides

The list is in [`data/apps.json`](data/apps.json). The library shows how many of the 100 apps
are covered and links each missing app straight to the agent.

```bash
npm run batch -- --status    # coverage, no API calls
npm run batch -- --next 10   # research the next 10 uncovered apps
```

On free tiers that is about 90 guides a month (search credits are the limit). The remaining
steps to 100: run the batch, then spot-check the Hard apps first, since mistakes there cost a
developer the most time.

---

## Run it locally

Needs [Node.js](https://nodejs.org) 20+ and free keys (links in `.env.example`).

```bash
npm install
cp .env.example .env.local     # paste your free keys
npm run check-keys             # tests every key without printing it
npm run dev                    # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run agent -- "Linear" linear.app [--save]` | Research one app in the terminal |
| `npm run batch -- --next 5` | Fill the library from the list of 100 |
| `npm run eval [-- --rescore]` | Quality test against the hand-checked guides |

**Deploying** (Vercel + Supabase, both free): import the repo in Vercel and add the keys from
`.env.local` as environment variables. Nothing to set up in Supabase: guides made on the live
site are saved to a private storage bucket the app creates on first use. Keys are only read on
the server, and `.env.local` is never committed.

## Folder map

| Folder | Contents |
|---|---|
| `app/` | Pages and API routes (`/api/guides`, `/api/guides/[id]?format=md`, `/api/generate`) |
| `components/` | User interface |
| `lib/agent/` | The three agents, quote checks, difficulty rules and live tests |
| `lib/schema.ts` | The shape every guide must pass |
| `prompts/` | Every AI instruction, as readable Markdown |
| `data/guides/` | Guides that ship with the site |
| `data/apps.json` | The 100 target apps |
| `scripts/` | Terminal tools |
| `evals/results/` | Latest quality-test answers |

# OAuth Compass — Project Spec

> **Note:** this file was rebuilt by Claude on 2026-12-06 because the original
> SPEC.md was not available in the project folder. It is based on the
> "OAuth Compass" HTML prototype and Priyanshu's instructions. If the original
> spec exists, replace this file with it and tell Claude what changed.

## 1. What we are building

OAuth Compass helps developers who are building AI agents answer one question
fast: **"What does it take to register my own OAuth app with provider X and get
it ready for real users?"**

Every guide answers the same four questions:

1. **How hard is it?** (Easy / Moderate / Hard, and why)
2. **How long will it take?** Split into three parts: your work to get it working
   with test users, extra work to launch, and time spent waiting on the
   provider's review.
3. **What could affect your setup?** Requirements and approvals, known issues and
   fixes, and the scopes to request.
4. **Who does what?** Which steps an AI agent can do (drafting, scope mapping,
   code) and which need the developer (accounts, secrets, submissions).

Every claim carries an **evidence label** so readers know what to double-check:

| Label        | Meaning                                                           |
|--------------|-------------------------------------------------------------------|
| Tested       | We ran something against the provider and saw the result.        |
| Sourced      | Stated on an official provider page (link attached).              |
| Uncertain    | Inferred, conflicting, or from the model's own knowledge.         |
| Estimate     | Our estimate of effort, based on the number of documented steps.  |

## 2. Users and screens

- **Library** (`/`): table of all guides (name, difficulty, your effort,
  approval wait) with a filter box.
- **Generate a guide** (`/generate`): form with app name (required) and website
  (optional). Shows live research progress, then opens the finished guide.
  Handles: "which app did you mean?" (ambiguous), "no OAuth" and "unknown app".
- **Guide** (`/guide/[id]`): the at-a-glance box, the four question sections, and
  a sources section. Buttons: copy link, copy as Markdown, regenerate.
- **Method** (`/method`): how guides are checked (the evidence labels).

Starting content: five hand-checked guides from the prototype: GitHub, Slack,
Notion, Webflow, Google Drive.

## 3. Environment variables (all free tiers)

| Name                  | Required | What it is for                                   |
|-----------------------|----------|--------------------------------------------------|
| `GOOGLE_API_KEY`      | Yes      | Google Gemini model that writes the guides.      |
| `TAVILY_API_KEY`      | Yes      | Web search so the agent can read official docs.  |
| `GEMINI_MODEL`        | No       | Model name. Default `gemini-2.5-flash`.          |
| `LANGSMITH_API_KEY`   | No       | Optional tracing to see each agent step.         |
| `LANGSMITH_TRACING`   | No       | `true` to turn tracing on.                       |
| `LANGSMITH_PROJECT`   | No       | Project name in LangSmith.                       |

Keys live only in `.env.local`, which is never committed. Keys are only read on
the server (API routes and agent code), never in the browser.

## 4. Tech stack

- **Next.js (App Router) + TypeScript + Tailwind CSS:** one app for both the
  website and the server.
- **LangGraph.js + LangChain.js:** the research agent, built as a graph of steps.
- **Google Gemini** via `@langchain/google-genai` (free tier).
- **Tavily** via `@langchain/tavily` (free tier) for web search.
- **zod:** checks that every guide has the right shape.
- **Storage:** guides saved as JSON files in `data/guides/` for now. A hosted
  database is out of scope until a later milestone.
- **Google ADK:** not used. One agent framework keeps the project simple.

No paid services.

## 5. The research agent (LangGraph)

A graph with these steps (nodes):

1. **identify**: work out which app the user means. Can stop early with
   `ambiguous` (with candidates), `no_oauth` or `unknown`.
2. **research**: search the provider's official docs (Tavily) for OAuth app
   registration, scopes, and app review or verification.
3. **draft**: Gemini writes the guide as structured output that matches the
   zod schema (section 6).
4. **validate**: check the draft against the schema. Drop any URL that is not
   https or did not appear in the search results. Mark claims without a source
   as `Uncertain`.
5. **save**: write the guide to `data/guides/<id>.json`.

The agent streams short progress lines ("Found GitHub's OAuth app docs…") to the
Generate page.

Rules for the agent: never invent URLs; never claim something was tested; put
anything unsure in `uncertain`; if review time is not published, say
"Not published".

## 6. Data schema

Defined in `lib/schema.ts` with zod. One guide contains:

- `id`, `name`, `website`, `category`, `status` (`ok | ambiguous | no_oauth | unknown`)
- `generated` (true for agent-written), `checkedAt` (date)
- `candidates[]` (for ambiguous), `altAuth` (for no_oauth)
- `difficulty` (`Easy | Moderate | Hard`), `difficultyNote`, `summary`
- `testing` { effort, note }
- `live` { effort, wait, note, evidence, source }
- `startHere`, `flow`, `pkce`
- `steps[]` { phase `build|launch`, title, detail, who `agent|you`, evidence, source }
- `approval[]` { name, status `Required|May be required|Not required|Unknown`, detail, evidence, source, note }
- `scopes[]` { name, purpose, sensitivity, evidence }, plus `scopesSource`, `scopesLabel`, `scopesNote`
- `blockers[]` { title, fix, evidence, source }
- `tested[]` { what, result, ok }
- `sources[]` { title, url (https only) }
- `uncertain[]` (strings)

Evidence values: `Tested | Sourced | Uncertain | Estimate`.

## 7. API

- `POST /api/generate` with body `{ name, url? }` → streams progress lines, then
  the finished guide (or an ambiguous, no_oauth or unknown result).
- `GET /api/guides` → list of all guides.
- `GET /api/guides/[id]` → one guide.

## 8. Quality rules

- Plain language, short answer first.
- Every claim has an evidence label; Sourced claims link to the page.
- Works on mobile; supports light and dark mode; keyboard accessible.
- No secrets in the browser or in git.

## 9. Out of scope (for now)

User accounts, paid services, registering apps on the user's behalf, a hosted
database.

## 10. Folder structure

```
app/
  layout.tsx              shared page frame (sidebar)
  page.tsx                Library
  generate/page.tsx       Generate a guide
  guide/[id]/page.tsx     One guide
  method/page.tsx         How guides are checked
  api/generate/route.ts   runs the agent
  api/guides/route.ts     list guides
  api/guides/[id]/route.ts one guide
components/               reusable UI pieces (Sidebar, GuideView, EvidenceMark, …)
lib/
  schema.ts               zod schema (section 6)
  env.ts                  reads and checks environment variables
  guides.ts               load and save guides
  agent/
    graph.ts              LangGraph graph wiring
    state.ts              the agent's shared state
    nodes.ts              identify, research, draft, validate, save
    tools.ts              Tavily search tool
    prompts.ts            prompt text
    model.ts              Gemini model setup
data/
  guides/                 one JSON file per guide (5 starter guides)
```

## 11. Milestones

- **M1: Project setup.** Next.js app, folder skeleton, `.env.example`,
  `.gitignore`, `lib/schema.ts`, README, first git commit.
- **M2: Library and guide pages.** Move the five starter guides into
  `data/guides/`, build the Library, Guide and Method pages from the prototype
  design. No AI yet.
- **M3: Research agent.** LangGraph agent with Gemini + Tavily, the
  `/api/generate` route, and the Generate page with live progress.
- **M4: Polish.** Copy as Markdown, regenerate, error states, mobile and dark
  mode checks, deploy on a free host.

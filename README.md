# OAuth Compass

Guides for registering your own OAuth app with a provider (GitHub, Slack, Google
Drive, …) and getting it ready for real users. See `SPEC.md` for the full plan.

Stack: Next.js + TypeScript + Tailwind, a LangGraph/LangChain research agent,
Google Gemini and Firecrawl (all free tiers).

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install          # first time only: downloads the project's libraries
npm run dev          # starts the app
```

Then open http://localhost:3000.

## Keys

1. Copy `.env.example` to `.env.local` (already done if you got this from Claude).
2. Paste your free keys after the `=` signs. See the links in the file.
3. Restart `npm run dev` after changing keys.

`.env.local` is ignored by git, so your keys are never committed.

## Research agent (terminal)

```bash
npm run agent -- "Linear" linear.app          # research an app and print a summary
npm run agent -- "Linear" linear.app --save   # …and save it to data/guides/
npm run eval                                  # quality test on the 5 hand-checked guides
npm run eval -- --rescore                     # re-score the last answers, no API calls
```

Free-tier note: Gemini allows about 20 requests per model per day and a guide uses 3, so the
agent tries several models in order (see `GEMINI_MODEL` in `.env.example`). A full quality
test uses 15 requests.

## Folder map

- `app/`: pages and API routes
- `components/`: reusable UI pieces
- `lib/schema.ts`: the shape every guide must have
- `lib/agent/`: the LangGraph research agent
- `scripts/`: terminal commands for the agent and the quality test
- `evals/results/`: the latest quality-test answers
- `data/guides/`: saved guides (JSON)

# OAuth Compass

Guides for registering your own OAuth app with a provider (GitHub, Slack, Google
Drive, …) and getting it ready for real users. See `SPEC.md` for the full plan.

Stack: Next.js + TypeScript + Tailwind, three LangGraph agents (Researcher, Writer,
Verifier) on OpenRouter free AI models, Firecrawl for research, Supabase when deployed
(all free tiers). See `SPEC.md` section 5. The agents' instructions are in `prompts/`.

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
3. Run `npm run check-keys` to test every key (prints OK or the problem in plain words,
   never the key itself; uses about 4 of the 50 free AI requests a day).
4. Restart `npm run dev` after changing keys.

`.env.local` is ignored by git, so your keys are never committed.

## Research agent (terminal)

```bash
npm run agent -- "Linear" linear.app          # research an app and print a summary
npm run agent -- "Linear" linear.app --save   # …and save it to data/guides/
npm run eval                                  # quality test on the 5 hand-checked guides
npm run eval -- --rescore                     # re-score the last answers, no API calls
```

Free-tier note: OpenRouter allows 50 free AI requests a day and a guide uses at most 4
(more only if a fallback is needed), so about 10 guides a day. A full quality test uses
about 20. Firecrawl's 1,000 monthly credits cover about 90 guides.

## Folder map

- `app/`: pages and API routes
- `components/`: reusable UI pieces
- `lib/schema.ts`: the shape every guide must have
- `lib/agent/`: the LangGraph research agent
- `scripts/`: terminal commands for the agent and the quality test
- `evals/results/`: the latest quality-test answers
- `data/guides/`: saved guides (JSON)

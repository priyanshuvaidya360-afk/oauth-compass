# OAuth Compass

Guides for registering your own OAuth app with a provider (GitHub, Slack, Google
Drive, …) and getting it ready for real users. See `SPEC.md` for the full plan.

Stack: Next.js + TypeScript + Tailwind, a LangGraph/LangChain research agent,
Google Gemini and Tavily (all free tiers).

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

## Folder map

- `app/`: pages and API routes
- `components/`: reusable UI pieces
- `lib/schema.ts`: the shape every guide must have
- `lib/agent/`: the LangGraph research agent
- `data/guides/`: saved guides (JSON)

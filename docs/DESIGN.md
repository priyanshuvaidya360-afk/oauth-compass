# OAuth Compass — UI design spec (v2)

Status: draft for approval · Dec 7, 2026
Replaces the "paper and ink" prototype styles in `app/globals.css`.

## 1. Who it's for

**Primary user: a developer building an AI agent** that has to connect to many apps (Slack, Google
Drive, Linear…) with its own OAuth app. They live in VS Code, GitHub, Vercel, Linear and the
terminal. They:

- scan first, read later: "which of my 12 apps will take weeks?"
- want exact strings (URLs, scopes, redirect rules) they can copy, not prose
- distrust AI output unless they can see the proof
- hand repetitive work to a coding agent (Claude Code, Cursor)

**Secondary user: the reviewer at Composio** judging the take-home. They need to see in 60
seconds that it is a working agent product, not a static list.

## 2. What is wrong with the current UI

| Problem | Where | Effect |
|---|---|---|
| Slide-sized type (40px title, 19px answers) and a single 820px column | every page | Feels like a deck; one screen shows little |
| Numbered circles and big gaps between sections | guide | Reads as slides 1–5, not a reference |
| Library is a plain table with name filter only | `/` | Can't answer "show me everything Hard" or "sort by wait" |
| Evidence is a tiny dot; the quote that proves it is invisible | guide | The product's best feature (every claim is quoted) is hidden |
| Nothing to copy | guide | Developers retype scopes and URLs |
| Agent run is a plain numbered list | `/generate` | The "agent" — the core of the project — looks like a log file |
| No global search, no keyboard shortcuts | shell | Not what developer tools feel like |
| Slack logo missing; test guide "Mercury" in the library | library | Looks broken |

## 3. User journey

```mermaid
flowchart LR
  A[Lands on Library] --> B{App listed?}
  B -- yes --> C[Scan: difficulty, wait, approvals]
  C --> D[Open guide]
  D --> E[Verdict strip: how hard, how long]
  E --> F[Start today: slow approvals]
  F --> G[Steps checklist + copy scopes/URLs]
  G --> H[Copy prompt for coding agent]
  D --> T[Click any claim: see quote + source]
  B -- no --> I[Generate: app name prefilled from search]
  I --> J{Agent: which app?}
  J -- ambiguous --> K[Pick from candidates] --> L
  J -- clear --> L[Live run: Discover → Read → Answer → Write → Verify]
  L --> M[Result: summary + Open guide]
  M --> D
  H --> N[Share link / Re-check later]
```

The same journey as steps, with the job each screen must do:

| # | User thinks | Screen | Must give them |
|---|---|---|---|
| 1 | "Which of my apps are painful?" | Library | Filter by difficulty, sort by wait, counts at a glance |
| 2 | "How bad is Google Drive?" | Guide, top | One-line verdict + 4 numbers in under 5 seconds |
| 3 | "What do I start today so I'm not blocked in 3 weeks?" | Guide, Start today | Slow items, owner, proof |
| 4 | "Just tell me the steps and strings." | Guide, Setup | Checklist, endpoints, scopes, all copyable |
| 5 | "Can I trust this?" | Any claim | Popover with the exact quote and link |
| 6 | "Do it for me." | Guide, actions | One-click prompt for a coding agent |
| 7 | "My app isn't here." | Library empty state → Generate | Prefilled form, visible agent pipeline, 1–3 min |
| 8 | "How does this work?" | Method | Pipeline diagram, difficulty rules, evidence labels |

## 4. Design direction

**Inspired by:** Vercel dashboard (calm neutrals, hairlines), Linear (density, keyboard),
Stripe docs (three-column reference layout, copyable code), Supabase (dark-first, status pills).

**Principles**

1. **Dense, not cramped.** 14px UI text, 4px grid, more on one screen.
2. **Answer first.** Every page opens with the decision-making numbers, details below.
3. **Proof on demand.** Every claim has an evidence marker; one click shows the quote.
4. **Copy everything.** Any identifier (URL, scope, redirect rule) is monospace with a copy button.
5. **The agent is visible.** Generation is shown as a pipeline with live stages, not a spinner.
6. **Keyboard first.** `⌘K` / `Ctrl K` search everywhere, `/` focuses filters, `Esc` closes.

## 5. Visual system

**Theme:** dark by default (developer norm), light mode supported, follows the system setting,
with a toggle in the top bar.

| Token | Dark | Light | Use |
|---|---|---|---|
| `bg` | `#0a0a0b` | `#ffffff` | page |
| `panel` | `#111113` | `#fafafa` | sidebar, cards |
| `raised` | `#18181b` | `#ffffff` | popovers, inputs |
| `line` | `#27272a` | `#e4e4e7` | hairline borders |
| `text` | `#ededed` | `#09090b` | primary text |
| `text-2` | `#a1a1aa` | `#52525b` | secondary text |
| `text-3` | `#71717a` | `#a1a1aa` | hints, labels |
| `accent` | `#7c8cff` | `#4f46e5` | links, primary button, focus |
| `easy` | `#4ade80` | `#15803d` | Easy, Tested, success |
| `moderate` | `#fbbf24` | `#b45309` | Moderate, Uncertain |
| `hard` | `#f87171` | `#b91c1c` | Hard, failures |
| `info` | `#60a5fa` | `#1d4ed8` | Sourced, agent steps |

Status colours are always paired with a word or icon, never colour alone.

**Type:** Geist Sans + Geist Mono (free, via `next/font`).

| Style | Size / line | Weight | Use |
|---|---|---|---|
| Page title | 24 / 32 | 600 | one per page |
| Section | 16 / 24 | 600 | section headings |
| Body | 14 / 22 | 400 | default |
| Small | 13 / 20 | 400 | table cells, meta |
| Label | 12 / 16 | 500 | uppercase-free labels, column heads |
| Mono | 13 / 20 | 400 | URLs, scopes, code |

**Spacing:** 4px grid (4, 8, 12, 16, 24, 32, 48). **Radius:** 6px controls, 8px cards,
12px dialogs. **Borders** 1px hairlines; shadow only on popovers and the command palette.
**Icons:** lucide-react (free, MIT), 16px, 1.75 stroke. **Motion:** 120–180ms fades; none
when reduced motion is set.

## 6. App shell

```
┌──────────────┬───────────────────────────────────────────────────────────┐
│ ◎ OAuth      │ Library / Google Drive          [⌘K Search…]   ◐  GitHub │  top bar 48px
│   Compass    ├───────────────────────────────────────────────────────────┤
│              │                                                           │
│ [+ New guide]│                    page content                           │
│              │                 (max 1200px wide)                         │
│ ▤ Library  6 │                                                           │
│ ⚡ Generate   │                                                           │
│ ◷ Recent runs│                                                           │
│ ✓ Method     │                                                           │
│              │                                                           │
│ ──────────── │                                                           │
│ AI: Gemini ● │                                                           │
│ v0.3 · Docs  │                                                           │
└──────────────┴───────────────────────────────────────────────────────────┘
  sidebar 232px, collapses to a top bar + menu under 900px
```

- **Sidebar:** brand, primary "New guide" button, nav with counts, footer shows which AI
  provider is active (a small "system status" touch developers expect).
- **Top bar:** breadcrumbs, `⌘K` command palette (search guides, jump to pages, "Generate
  guide for <typed text>"), theme toggle.

## 7. Pages

### 7.1 Library (`/`)

```
Library                                                   [+ New guide]
OAuth setup guides for AI agents. Every claim is quoted from official docs.

┌ 6 guides ┐ ┌ 3 Easy ┐ ┌ 1 Moderate ┐ ┌ 2 Hard ┐ ┌ Longest wait: 4–6 weeks ┐

[🔍 Filter apps…  /]  [All | Easy | Moderate | Hard]  [Source: All ▾]  [Sort: Wait ▾]

 APP                    CATEGORY      DIFFICULTY      YOUR EFFORT   PROVIDER WAIT   APPROVALS  CHECKED
 [G] GitHub             Dev tools     ● Easy  ▮▯▯     < 1 hour      None            0          Hand-checked
     github.com
 [G] Google Drive       Storage       ● Hard  ▮▮▮     1–2 days      4–6 weeks       3          Hand-checked
 [L] Linear             Project mgmt  ● Easy  ▮▯▯     < 1 hour      Not published   0          AI · unverified
 …
                                         rows: 36px tall, whole row clickable, → on hover

Empty filter:  No guide for "zoom".  [⚡ Generate a guide for "zoom"]
```

- Stat cards double as filters (click "Hard" = filter Hard).
- Filters live in the URL (`/?d=hard&sort=wait`) so a filtered view can be shared.
- "Source" tells hand-checked guides apart from AI-generated ones.

### 7.2 Guide (`/guide/[id]`) — three-column reference layout

```
Library / Google Drive
┌──────────────────────────────────────────────────────────────┬──────────────┐
│ [logo] Google Drive                  [Copy link] [Re-check]  │ ON THIS PAGE │
│ drive.google.com · Storage · ✓ Hand-checked Dec 6, 2026      │ Verdict      │
│                              [✦ Copy prompt for coding agent]│ Start today  │
│                                                              │ Setup steps  │
│ ┌ Difficulty ┐ ┌ Your effort ┐ ┌ Provider wait ┐ ┌ Approvals┐ │ Endpoints    │
│ │ ● Hard ▮▮▮ │ │ 1–2 days    │ │ 4–6 weeks  ⓘ  │ │ 3 needed │ │ Scopes       │
│ └────────────┘ └─────────────┘ └───────────────┘ └──────────┘ │ Approvals    │
│ Needs a security assessment for restricted scopes.  [Sourced]│ Pitfalls     │
│                                                              │ Sources      │
│ ▲ START TODAY — these take weeks                             │              │
│ ☐ Request OAuth verification          You  [Sourced ↗]       │ ──────────── │
│ ☐ Book the CASA security assessment   You  [Sourced ↗]       │ Progress 2/7 │
│                                                              │ ▓▓▓░░░░      │
│ SETUP STEPS                                   [Build|Launch] │              │
│ 1 ☐ Create a Google Cloud project       You     Sourced ↗    │ Evidence key │
│ 2 ☐ Configure the consent screen        Agent   Sourced ↗    │ ● Tested     │
│ …                                                            │ ● Sourced    │
│ ENDPOINTS & CONFIG                                           │ ● Uncertain  │
│ ┌ authorize  https://accounts.google.com/o/oauth2/v2/auth [⧉]│ ● Estimate   │
│ │ flow       Authorization code + PKCE                    [⧉]│              │
│ └ redirect   HTTPS, exact match, localhost allowed          │              │
│ SCOPES                                                       │              │
│  drive.file      [⧉]  Files the app creates     ● Low        │              │
│  drive.readonly  [⧉]  Read all files             ● Restricted│              │
│ APPROVALS · PITFALLS · SOURCES & RESEARCH LOG (collapsible)  │              │
└──────────────────────────────────────────────────────────────┴──────────────┘
```

- **Evidence popover:** clicking any evidence chip shows the exact quote, the page title, a
  link, and "checked by a second model: yes/partly".
- **Steps checklist:** ticks are saved in the browser (localStorage), progress in the right rail.
- **Copy prompt for coding agent:** a ready prompt with steps, endpoints, scopes and redirect
  rules, for Claude Code or Cursor.
- **AI-generated guides** show an amber banner: "Researched by an AI agent from N official
  pages · X of Y claims quoted · not reviewed by a person" with a link to the research log.
- **No-OAuth guides** show a short verdict card instead.
- Right rail hides under 1200px; the verdict cards wrap to 2×2 on phones.

### 7.3 Generate (`/generate`) — the agent, visible

```
New guide
Research any app's OAuth setup from its official docs. ~1–3 min · up to 4 AI calls.

┌ App name ───────────┐ ┌ Website (optional) ┐  [☐ Ignore saved guide]  [⚡ Run agent]

RUN · Linear · 0:42                                               [Cancel]
 ✓ Discover   Searched the web, mapped linear.app — 40 pages         3.1s
 ✓ Pick       Identified Linear, chose 4 official pages               2.4s
 ● Read       Reading 4 pages…                                        ◌
 ○ Research   12-question checklist with quotes
 ○ Write      Guide from verified facts
 ○ Verify     Second model checks every quote; safe endpoint tests
 ┌ terminal ─────────────────────────────────────────────────────────┐
 │ › Searched the web and mapped linear.app: 40 candidate pages      │
 │ › Identified Linear (linear.app). Picked 4 official pages to read.│
 └───────────────────────────────────────────────────────────────────┘

Done →  ┌ [L] Linear · ● Easy · 8 of 11 claims quoted · 4 AI calls ┐ [Open guide →]
Ambiguous → candidate cards: [Notion (notion.so) — workspace app] [Notion Calendar …]
Error → red callout with what happened and what to do ("Gemini is busy — try again in a minute").
```

- Stages are matched from the existing progress lines; no change to the agent needed.
- "Recent runs" (sidebar) lists guides generated in this browser.

### 7.4 Method (`/method`)

Docs-style page: pipeline diagram (Researcher → code quote check → Writer → Verifier →
rules), the difficulty rules as a table (from `lib/agent/rules.ts`), evidence labels with
examples, and limits (free tiers, what is never done: no accounts, no submissions).

### 7.5 States

Every page gets loading skeletons, an empty state with a next action, and a friendly 404
("No guide for 'zoom' yet → Generate it").

## 8. Components

`AppShell`, `Sidebar`, `TopBar`, `CommandPalette`, `Button` (primary / secondary / ghost, sm/md),
`Badge` (difficulty, evidence, source), `DifficultyMeter`, `StatCard`, `Segmented`,
`SearchInput` (with `/` hint), `DataTable` (sortable, sticky header), `CopyButton`,
`CodeField` (label + mono value + copy), `EvidenceChip` + `QuotePopover`, `Checklist`,
`Callout` (info / warn / danger), `Toc` (scroll-spy), `PipelineStep`, `Terminal`,
`EmptyState`, `Skeleton`, `Logo` (Simple Icons, falls back to a coloured monogram).

## 9. Accessibility and quality bar

- WCAG AA contrast in both themes; focus ring on everything; all actions reachable by keyboard.
- Popovers and the command palette trap focus and close on `Esc`.
- Status never shown by colour alone.
- Works from 360px phones to wide screens.
- No new paid services; one new free dependency (`lucide-react`). Geist comes with Next.

## 10. Build plan (stop for review after each)

1. **Foundation:** tokens, fonts, theme toggle, app shell (sidebar + top bar), base
   components. Remove the "Mercury" test guide; fix missing logos.
2. **Library:** stats, filters, sort, URL state, empty state → Generate.
3. **Guide:** verdict strip, start today, checklist, endpoints, scopes, evidence popover,
   copy prompt, right rail.
4. **Generate:** pipeline, terminal, result and pick cards, recent runs.
5. **Method, ⌘K palette, 404 and loading states**, then a full check in both themes and on a
   phone-sized screen.

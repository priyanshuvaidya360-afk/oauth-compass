<!--
AI call 1 of 4 — Researcher: identify the app and pick the pages to read.
Code has already run a Firecrawl Search and a Firecrawl Map of the docs site and kept up to
40 candidate pages. Filled in by code: {{name}}, {{website}}, {{results}}, {{pages}}.
-->
A developer typed: name="{{name}}" website="{{website}}".
They are building an AI agent and want THEIR users to connect this app through OAuth, so they must register their own OAuth app with the provider.

Web search results for the app's developer docs:
{{results}}

Candidate documentation pages found on the provider's sites (numbered):
{{pages}}

Do two things.

A. Identify the app.
- status "ok": you can tell which app this is. If a website was given, trust it.
- status "ambiguous": the name fits several different products and no website was given. List up to 5 candidates (name, main website, one-line description).
- status "no_oauth": the app exists but offers no OAuth for third-party apps. Say how users connect instead in altAuth (e.g. "API keys").
- status "unknown": you can't tell what app this is.
- docsDomains: the domains of the provider's OWN official developer documentation, taken from the results above (e.g. "developers.notion.com"). Never blogs, forums, Stack Overflow, GitHub issues or third-party tutorials.

B. Pick the pages to read (only when status is "ok").
Choose the 5 or 6 candidate pages, by number, that together best answer:
how to register an OAuth app; the authorization flow and endpoints; scopes and which are sensitive; making the app available to other users or organizations; provider review, verification or approval and how long it takes; rate limits or recent changes.
Prefer official guides and reference pages over changelog entries and marketing pages. Cover different topics rather than five pages on the same one.

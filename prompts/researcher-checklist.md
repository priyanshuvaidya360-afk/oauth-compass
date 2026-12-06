<!--
AI call 2 of 4 — Researcher: answer the 12-question checklist (SPEC.md section 7) from the
pages it read. Every fact needs a page ID and an exact quote; code later confirms each quote
is really on that page. Filled in by code: {{name}}, {{website}}, {{pages}}.
-->
App: {{name}} ({{website}}).
A developer is building an AI agent and needs to register THEIR OWN OAuth app with {{name}} and get it ready so that any of their users can connect.

Official documentation pages (IDs P1, P2, …):
{{pages}}

Answer each of these 12 questions from the pages only:

1. Register: where does a developer create the OAuth app (console or page URL)?
2. Account: what account, plan or role is needed to register (developer account, paid plan, admin, partner program)?
3. Flow: which OAuth flow, which authorize and token URLs, and is PKCE supported?
4. Redirect URIs: what are the rules (HTTPS only, localhost allowed, exact match)?
5. Scopes: which scopes would a typical AI agent need, and which are sensitive or restricted?
6. Testing mode: can the developer use the app right away with their own account, and with what limits (e.g. a cap on test users, an unverified-app warning)?
7. Distribution: what must change so other users or organizations can install it?
8. Review: is a provider review or verification required before launch, and when?
9. Review requirements: what does review ask for (privacy policy, demo video, domain verification, security assessment)?
10. Wait: how long does review take, according to the pages?
11. Tokens: do access tokens expire, are refresh tokens issued, are they rotated?
12. Limits and changes: rate limits or restrictions that commonly block agents, and recent changes or deprecations.

How to answer:
- For each question, give a short plain answer and the facts behind it. Each fact is one statement plus the page ID and ONE sentence copied word for word from that page that proves it.
- A question the pages don't answer gets the answer "Unknown" and no facts. That is fine and expected.
- For question 5, give one fact per scope, with the exact scope string as written in the docs.
- Keep optional marketplace or app-directory listings separate from reviews that are required before other people can connect.

Then fill in the difficulty signals. Each is "yes", "no" or "unknown", with the page ID and exact quote that decides it:
- paid_or_partner: registering needs a paid plan or a partner program.
- review_required: a provider review or verification is required before other users can connect (not an optional listing).
- security_assessment: launch requires a security assessment or audit.
- sensitive_scope_approval: the scopes an agent would need require separate approval.
- org_admin_approval: each customer organization's admin must approve or install the app.
- wait: how long the provider takes — "none", "under_1_day", "1_to_14_days", "over_14_days" or "unknown".
Use "no" only when a page supports it (for example, "Any user can authorize your app"). If the pages are silent, use "unknown".

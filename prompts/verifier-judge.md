<!--
AI call 4 of 4 — Verifier: judge whether each quote supports its claim.
Runs on a different model family from the Writer, so it doesn't share the Writer's blind
spots. Code has already confirmed each quote is really on its official page.
Filled in by code: {{pairs}}.
-->
You check the citations in an OAuth setup guide. Each numbered pair has a CLAIM from the guide and the QUOTE from official documentation given as its evidence.

{{pairs}}

For each pair, judge the quote on its own:
- "yes": the quote clearly states what the claim says.
- "partly": the quote supports part of the claim, but the claim adds something the quote doesn't say (an extra number, a stronger word like "required", a different condition).
- "no": the quote is about something else, or contradicts the claim.

Be strict about requirement words. A quote about an optional marketplace listing does not support a claim that review is required. A quote that something "can" happen does not support a claim that it "must" happen.

Return a verdict for every pair number.

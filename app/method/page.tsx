// How guides are checked — what each evidence label means.
import type { CSSProperties } from "react";
import { EVIDENCE, TONE } from "@/lib/labels";
import type { Evidence } from "@/lib/schema";

export const metadata = { title: "How guides are checked" };

const ORDER: Evidence[] = ["Tested", "Sourced", "Uncertain", "Estimate"];

export default function MethodPage() {
  return (
    <>
      <h1>How guides are checked</h1>
      <p className="lede">Each claim says where it came from, so you know what to double-check.</p>
      <ul className="req" style={{ marginTop: 28 }}>
        {ORDER.map((k) => (
          <li key={k}>
            <span className="st" style={{ "--c": TONE[EVIDENCE[k].tone][0] } as CSSProperties}>{EVIDENCE[k].label}</span>
            <p>{EVIDENCE[k].meaning}</p>
          </li>
        ))}
      </ul>

      <h2 style={{ marginTop: 36 }}>The library</h2>
      <p style={{ color: "var(--ink2)" }}>
        An AI agent with web access read each provider’s OAuth, scope and app-review pages and probed their OAuth
        endpoints on Dec 6, 2026. No provider accounts were used, so no app was actually registered or submitted. A
        person hasn’t reviewed the guides yet.
      </p>

      <h2 style={{ marginTop: 28 }}>What we learned along the way</h2>
      <ul className="gotchas">
        <li><b>The wait varies far more than the work.</b> Every app here takes hours to get working; the gap is in approval — none for GitHub, Marketplace-only for Slack, required for Webflow, possibly months for Google Drive.</li>
        <li><b>Notion contradicts itself</b> on whether review is needed, so the guide says so and makes finding out step one.</li>
        <li><b>GitHub allows up to 10 callback URLs</b>, not one.</li>
        <li><b>Slack’s current docs</b> live on docs.slack.dev.</li>
        <li><b>Couldn’t test</b> GitHub’s authorize page (it blocks automated requests) or anything that needs an account.</li>
      </ul>

      <h2 style={{ marginTop: 28 }}>Generated guides</h2>
      <p style={{ color: "var(--ink2)" }}>
        Written by the research agent, which searches the provider’s official docs and drafts the guide. Every
        generated guide is marked unverified, links are shown only if they’re https, and anything the agent
        couldn’t confirm is listed under “Still unknown”.
      </p>
    </>
  );
}

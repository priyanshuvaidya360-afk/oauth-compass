// A guide as Markdown, for pasting into a ticket, pull request or doc ("Copy Markdown").
// Evidence labels are kept, so the reader still knows what was tested, sourced or uncertain.
import { flowLabel, pkceLabel } from "./format";
import { EVIDENCE, isOurRating } from "./labels";
import { approvalStatus, approvalsCard, launchShort, launchSentence, pkceEvidence, shownEvidence, waitCard } from "./trust";
import type { Evidence, Guide } from "./schema";

const evRaw = (e?: Evidence, src?: string) => (e ? ` _(${EVIDENCE[e].label}${src ? `: ${src}` : ""})_` : "");
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export function guideMarkdown(g: Guide, url?: string): string {
  const L: string[] = [];
  L.push(`# ${g.name}: OAuth app setup`, "");
  L.push(
    `${g.generated ? (g.spotCheck ? "Researched by an AI agent, spot-checked by a person" : "Researched by an AI agent, not yet reviewed by a person") : "Hand-checked"} · ${g.checkedAt}${url ? ` · ${url}` : ""}`,
    "",
  );
  if (g.spotCheck) L.push(`> **Spot-checked by a person (${g.spotCheck.at}): ${g.spotCheck.verdict}.** ${g.spotCheck.note}`, "");
  if (g.status === "no_oauth") {
    L.push(`${g.name} doesn't seem to offer OAuth for third-party apps.${g.altAuth ? ` It uses ${g.altAuth} instead.` : ""}`);
    return L.join("\n");
  }
  const ev = (e?: Evidence, src?: string, kind: "time" | "claim" = "claim") => (e ? evRaw(shownEvidence(g, e, kind), src) : "");
  const wait = waitCard(g);
  const appr = approvalsCard(g);
  L.push(`**Difficulty:** ${g.difficulty}${g.difficultyNote ? ` (${g.difficultyNote})` : ""}  `);
  L.push(`**Your effort:** ${g.testing.effort} to get it working; ${launchShort(g)}  `);
  L.push(`**Provider wait:** ${wait.value}${ev(wait.evidence, wait.value === "No review found in docs" ? undefined : g.live.source)}  `);
  L.push(`**Approvals:** ${appr.value}${ev(appr.evidence)}  `);
  L.push(`**Launch:** ${launchSentence(g)}  `);
  L.push(`**Flow:** ${flowLabel(g.flow, g.generated)}${ev(g.flowEvidence ?? "Uncertain", g.flowSource)} · **PKCE:** ${pkceLabel(g.pkce)}${ev(pkceEvidence(g), g.pkceSource)}`);
  g.config.forEach((c) => L.push(`**${c.label}:** ${c.value}${ev(c.evidence, c.source)}  `));
  L.push("");
  L.push(g.summary, "");
  if (g.startHere) L.push(`**Start here** _(our guidance)_**.** ${g.startHere}`, "");

  if (g.startToday.length) {
    L.push("## Start today (these take the longest)", "");
    g.startToday.forEach((x) => L.push(`- ${x.item}${x.owner ? ` (${x.owner})` : ""}${ev(x.evidence, x.source)}`));
    L.push("");
  }
  if (g.steps.length) {
    L.push("## Setup steps", "");
    g.steps.forEach((s, i) =>
      L.push(`${i + 1}. [ ] **${s.title}** (${s.who === "agent" ? "agent can do" : "you"}, ${s.phase}): ${s.detail}${ev(s.evidence, s.source)}`),
    );
    L.push("");
  }
  if (g.scopes.length) {
    L.push(`## ${g.scopesLabel ?? "Scopes to request"}`, "", "| Scope | What it allows | Sensitivity | Evidence |", "|---|---|---|---|");
    g.scopes.forEach((s) => L.push(`| \`${cell(s.name)}\` | ${cell(s.purpose)} | ${cell(s.sensitivity)}${isOurRating(s.sensitivity) ? " (our rating)" : ""} | ${EVIDENCE[shownEvidence(g, s.evidence)].label} |`));
    L.push("");
  }
  if (g.approval.length) {
    L.push("## Approvals & requirements", "", "| Requirement | Status | Details | Evidence |", "|---|---|---|---|");
    g.approval.forEach((a) => {
      const shown = approvalStatus(a);
      L.push(`| ${cell(a.name)} | ${shown.status} | ${cell(a.detail)} | ${EVIDENCE[shownEvidence(g, shown.evidence)].label}${a.source ? ` ([source](${a.source}))` : ""} |`);
    });
    L.push("");
  }
  if (g.blockers.length) {
    L.push("## Pitfalls & fixes", "");
    g.blockers.forEach((b) => L.push(`- **${b.title}:** ${b.fix}${ev(b.evidence, b.source)}`));
    L.push("");
  }
  if (g.tested.length) {
    L.push("## Live tests", "");
    g.tested.forEach((t) => L.push(`- ${t.what}: ${t.ok || /^(not tested|couldn)/i.test(t.result) ? "" : "couldn’t test. "}${t.result}`));
    L.push("");
  }
  if (g.uncertain.length) {
    L.push("## Still unconfirmed", "");
    g.uncertain.forEach((u) => L.push(`- ${u}`));
    L.push("");
  }
  if (g.sources.length) {
    L.push("## Sources", "");
    g.sources.forEach((s) => L.push(`- [${s.title}](${s.url})`));
  }
  return L.join("\n").trim() + "\n";
}

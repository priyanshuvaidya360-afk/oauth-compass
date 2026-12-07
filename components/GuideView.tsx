// One full guide in a three-column reference layout (design spec section 7.2):
// header + actions, verdict strip, start today, setup checklist, config, scopes, approvals,
// pitfalls, sources and research log. Every claim carries an evidence chip with its quote.
import {
  AlertTriangle, ArrowUpRight, Bot, CheckCircle2, ChevronRight, Clock, FileDown, FileText, Hourglass, KeyRound, ListChecks, Mail,
  RefreshCw, ShieldAlert, Sparkles, Terminal, UserCheck, Wrench,
} from "lucide-react";
import { Fragment, type CSSProperties } from "react";
import { flowLabel, pkceLabel } from "@/lib/format";
import { guideMarkdown } from "@/lib/markdown";
import { APPROVAL_TONE, COMPOSIO_MANAGED, EVIDENCE, MANAGED_SRC, OUR_RATING, OWN_APP_SRC, TONE, host, isOurRating } from "@/lib/labels";
import { approvalStatus, approvalsCard, isBacked, launchSentence, launchShort, pkceEvidence, shownEvidence, waitCard } from "@/lib/trust";
import type { Evidence, Guide } from "@/lib/schema";
import { Checklist, Rail } from "./GuideClient";
import { FormValues, ScopeAdvisor } from "./GuideTools";
import { CopyButton, CopyLinkButton, CopyTextButton, EvidenceChip, JudgmentChip } from "./interactive";
import { Badge, DataTable, DifficultyBadge, Logo, SectionHead, vars } from "./ui";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function sensitivityTone(s: string) {
  if (/restricted|broad/i.test(s)) return "red" as const;
  if (/non-sensitive|^low|recommended/i.test(s)) return "grn" as const;
  if (/sensitive|review/i.test(s)) return "amb" as const;
  return "mute" as const;
}

/**
 * The main "where to create the app" link. Only a link a cited page gives (guide.console, whose
 * source must be among the guide's sources); otherwise the cited docs page for the register step.
 * Never a made-up URL.
 */
function primaryAction(g: Guide) {
  const cited = new Set(g.sources.map((s) => s.url));
  if (g.console && cited.has(g.console.source)) return { href: g.console.url, label: `Open ${g.console.label}`, src: g.console.source, quote: g.console.quote };
  const reg = g.steps.find((s) => s.phase === "build" && /regist|creat/i.test(s.title) && s.source && isBacked(s.evidence));
  if (!reg?.source) return null;
  const title = g.sources.find((x) => x.url === reg.source)?.title ?? reg.title;
  return { href: reg.source, label: `Open ${g.name}’s steps → ${title}`, src: reg.source, quote: reg.quote };
}

/** The step that gets the copy-ready form values: registering the app, else adding the redirect URL. */
function formStep(g: Guide) {
  const i = g.steps.findIndex((s) => s.phase === "build" && /regist|creat/i.test(s.title));
  return i >= 0 ? i : g.steps.findIndex((s) => /redirect|callback/i.test(s.title));
}

/** A prompt the developer can paste into Claude Code or Cursor to do the agent-doable work. */
function agentPrompt(g: Guide) {
  const lines = [
    `Help me set up OAuth for ${g.name} (${g.website}) in my app, for an AI agent that acts on behalf of my users.`,
    "",
    `Flow: ${flowLabel(g.flow, g.generated)}. PKCE: ${pkceLabel(g.pkce)}.`,
    `Start here: ${g.startHere}`,
    "",
    "Steps (do the ones marked [agent]; tell me when I must act):",
    ...g.steps.map((s, i) => `${i + 1}. [${s.who === "agent" ? "agent" : "me"}] ${s.title} — ${s.detail}${s.source ? ` (${s.source})` : ""}`),
  ];
  if (g.scopes.length) lines.push("", "Scopes to request:", ...g.scopes.map((s) => `- ${s.name}: ${s.purpose} (${s.sensitivity})`));
  if (g.blockers.length) lines.push("", "Known pitfalls:", ...g.blockers.map((b) => `- ${b.title}: ${b.fix}`));
  if (g.uncertain.length) lines.push("", "To confirm while building:", ...g.uncertain.map((u) => `- ${u}`));
  lines.push("", "Write the authorize redirect, the callback that exchanges the code for tokens, token refresh, and secure token storage. Read the secrets from environment variables; never hard-code them.");
  return lines.join("\n");
}

export function GuideView({ g }: { g: Guide }) {
  const recheck = `/generate?${new URLSearchParams({ name: g.name, url: g.website, recheck: "1" })}`;
  // Every label passes the trust rules (lib/trust.ts): no "Tested" without a passed test, Estimate for times only.
  const ev = (e: Evidence, src?: string, quote?: string, kind: "time" | "claim" = "claim") => (
    <EvidenceChip ev={shownEvidence(g, e, kind)} src={src} quote={quote} />
  );
  const dot = (e: Evidence, src?: string, quote?: string) => <EvidenceChip ev={shownEvidence(g, e)} src={src} quote={quote} compact />;

  const header = (
    <>
      <div className="g-head">
        <Logo name={g.name} icon={g.icon} size={48} />
        <div>
          <h1>{g.name}</h1>
          <div className="meta">
            {g.website && <span className="mono">{g.website}</span>}
            <span className="t3">·</span>
            <span>{g.category}</span>
            <span className="t3">·</span>
            {g.generated ? <Badge tone="blu" square>AI-researched</Badge> : <Badge tone="grn" square>Hand-checked</Badge>}
            <span className="t3">{g.generated ? "Researched" : "Checked"} {g.checkedAt}</span>
          </div>
        </div>
        <div className="acts">
          <CopyLinkButton />
          <CopyTextButton text={guideMarkdown(g)}><FileDown size={14} /> Copy Markdown</CopyTextButton>
          <a className="btn" href={recheck}><RefreshCw size={14} /> Re-check</a>
          {g.status === "ok" && (
            <CopyTextButton className="btn acc" text={agentPrompt(g)}>
              <Sparkles size={14} /> Copy prompt for coding agent
            </CopyTextButton>
          )}
        </div>
      </div>
      {g.spotCheck && (
        <div className={`callout ${g.spotCheck.verdict === "agrees" ? "info" : "warn"}`} style={{ marginBottom: 12 }}>
          <UserCheck size={16} />
          <div>
            <b>
              Spot-checked by a person on {g.spotCheck.at}:{" "}
              {g.spotCheck.verdict === "agrees" ? "agrees with the agent." : g.spotCheck.verdict === "partly" ? "partly agrees." : "disagrees with the agent."}
            </b>{" "}
            {g.spotCheck.note}
          </div>
        </div>
      )}
      {g.generated && (
        <div className="callout info" style={{ marginBottom: 20 }}>
          <Bot size={16} />
          <div>
            <b>Researched by our AI agent</b> on {g.checkedAt}
            {g.research
              ? ` from ${plural(g.research.pagesRead.length, "official page")}. ${g.research.claimsSourced} of ${g.research.claimsTotal} claims quote the docs directly; each one links to its source.`
              : "."}{" "}
            Items marked <b>Not yet confirmed</b> weren’t stated clearly in the docs, so confirm them as you go.{" "}
            {g.research && <a href="#sources">See sources</a>}
          </div>
        </div>
      )}
    </>
  );

  if (g.status === "no_oauth") {
    return (
      <>
        {header}
        <div className="card card-b" style={{ display: "grid", gap: 8 }}>
          <Badge tone="mute" square>No OAuth</Badge>
          <h2>{g.name} doesn’t seem to offer OAuth for third-party apps</h2>
          <p className="t2">
            {g.altAuth ? <>It uses <b>{g.altAuth}</b> instead. </> : null}You won’t need an OAuth app; users connect
            with credentials instead.
          </p>
        </div>
        <SourcesSection g={g} />
      </>
    );
  }

  const req = g.approval.filter((a) => a.status === "Required");
  const wait = waitCard(g);
  const appr = approvalsCard(g);
  // An unbacked "no review" mustn't point at a page that doesn't say it.
  const waitSrc = wait.value === "No review found in docs" ? [undefined, undefined] as const : [g.live.source, g.live.quote] as const;
  const may = g.approval.filter((a) => a.status === "May be required");
  const nAgent = g.steps.filter((s) => s.who === "agent").length;
  const action = primaryAction(g);
  const formAt = formStep(g);
  const managed = COMPOSIO_MANAGED.has(g.id);
  const effortEv: Evidence = g.generated ? "Uncertain" : "Estimate";

  const sections = [
    { id: "verdict", label: "Verdict" },
    { id: "start", label: "Start today" },
    ...(g.decision ? [{ id: "decide", label: "Choose your app type" }] : []),
    { id: "steps", label: "Setup steps" },
    { id: "config", label: "Flow & config" },
    ...(g.scopes.length ? [{ id: "scopes", label: "Scopes" }] : []),
    ...(g.approval.length ? [{ id: "approvals", label: "Approvals" }] : []),
    { id: "pitfalls", label: "Pitfalls" },
    { id: "sources", label: "Sources & research" },
  ];
  const legend = (["Tested", "Sourced", "Uncertain", "Estimate", "ToTest"] as Evidence[]).map((k) => (
    <span key={k} className="row xs" style={{ gap: 8 }}>
      <span className="dot" style={vars({ "--c": TONE[EVIDENCE[k].tone][0] })} /> {EVIDENCE[k].label}
    </span>
  ));

  return (
    <div className="g-layout">
      <div>
        {header}

        <section id="verdict" aria-label="Verdict" className="verdict">
          <div>
            <span className="label">Difficulty</span>
            <span className="v"><DifficultyBadge difficulty={g.difficulty} meter /></span>
            {g.difficultyNote && <span className="n">{g.difficultyNote}</span>}
          </div>
          <div>
            <span className="label row" style={{ gap: 6 }}><Wrench size={12} /> Your effort</span>
            <span className="v num">{g.testing.effort}</span>
            <span className="n">to get it working · {launchShort(g)}</span>
          </div>
          <div>
            <span className="label row" style={{ gap: 6 }}><Hourglass size={12} /> Provider wait</span>
            <span className="v row" style={{ gap: 4 }}>{wait.value}{dot(wait.evidence, ...waitSrc)}</span>
            <span className="n">{wait.note}</span>
          </div>
          <div>
            <span className="label row" style={{ gap: 6 }}><ShieldAlert size={12} /> Approvals</span>
            <span className="v row" style={{ gap: 4 }}>{appr.value}{dot(appr.evidence)}</span>
            <span className="n">{may.length ? `${may.length} more may apply` : "No conditional approvals"}</span>
          </div>
          <p className="verdict-sum">{g.summary}</p>
        </section>

        {action && (
          <div className="primary-act">
            <a className="btn acc" href={action.href} target="_blank" rel="noopener noreferrer">
              {action.label} <ArrowUpRight size={14} />
              <span className="sr"> (opens in a new tab)</span>
            </a>
            <EvidenceChip ev="Sourced" src={action.src} quote={action.quote} />
          </div>
        )}

        {!g.decision && g.startHere && (
          <div className="callout info" style={{ marginTop: 16 }}>
            <ChevronRight size={16} />
            <div className="grow"><b>Start here.</b> {g.startHere}</div>
            <JudgmentChip kind="guidance" meaning="Our suggested first move, based on the steps below. It is advice, not a provider fact." />
          </div>
        )}

        <section className="sec">
          <SectionHead id="start" icon={<Clock size={16} className="t3" />} title="Start today" count={g.startToday.length ? "these take the longest" : undefined} />
          {g.startToday.length === 0 ? (
            <div className="callout info">
              <CheckCircle2 size={16} />
              <div><b>Nothing to prepare.</b> No documents or approvals are needed before you start.</div>
            </div>
          ) : (
            <div className="list">
              {g.startToday.map((x) => (
                <div key={x.item} className="li">
                  <AlertTriangle size={16} style={{ color: "var(--amb)", marginTop: 2 }} />
                  <div className="ttl" style={{ fontWeight: 450 }}>{x.item}</div>
                  <div className="side-m">
                    {x.owner && <span className="xs t3">{x.owner}</span>}
                    {ev(x.evidence, x.source, x.quote)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {g.decision && (
          <section className="sec">
            <SectionHead id="decide" icon={<ChevronRight size={16} className="t3" />} title={g.decision.title} />
            <div className="decide">
              {g.decision.options.map((o) => (
                <div key={o.name}>
                  <b>{o.name}</b>
                  <span className="t2">{o.text}</span>
                  <span>{o.source ? ev("Sourced", o.source, o.quote) : ev("Uncertain")}</span>
                </div>
              ))}
            </div>
            <div className="row sm" style={{ gap: 8, marginTop: 8 }}>
              {g.decision.note && <span className="t2 grow">{g.decision.note}</span>}
              <JudgmentChip kind="guidance" meaning="Our summary to help you choose. Each fact links to the provider’s docs; which option fits is your call." />
            </div>
          </section>
        )}

        <section className="sec">
          <SectionHead
            id="steps"
            icon={<ListChecks size={16} className="t3" />}
            title="Setup steps"
            count={`${g.steps.length} steps · agent can do ${nAgent}`}
          />
          <p className="sec-lead">Tick steps as you go; progress is saved in this browser. An agent can handle drafting, scope mapping and code — the rest need your account, secrets or a submission.</p>
          <Checklist
            id={g.id}
            steps={g.steps.map((s, i) => ({
              title: s.title, detail: s.detail, who: s.who, phase: s.phase, evidence: ev(s.evidence, s.source, s.quote),
              extra: i === formAt ? <FormValues name={g.name} /> : undefined,
            }))}
          />
          {g.outcome && (
            <p className="outcome sm"><b>When you’re done you’ll have:</b> {g.outcome}</p>
          )}
          {g.agentDrafts.length > 0 && (
            <div className="card" style={{ marginTop: 12 }}>
              <div className="card-h"><Bot size={15} className="t3" /><h3>Your coding agent can draft</h3></div>
              <div className="card-b" style={{ display: "grid", gap: 8 }}>
                {g.agentDrafts.map((x) => (
                  <div key={x.title}><b>{x.title}.</b> <span className="t2">{x.why}</span></div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="sec">
          <SectionHead id="config" icon={<KeyRound size={16} className="t3" />} title="Flow & config" />
          <dl className="kv">
            <dt>OAuth flow</dt>
            <dd><span className="mono">{flowLabel(g.flow, g.generated)}</span><CopyButton text={flowLabel(g.flow, g.generated)} label="Copy flow" />{ev(g.flowEvidence ?? "Uncertain", g.flowSource, g.flowQuote)}</dd>
            <dt>PKCE</dt>
            <dd><span>{pkceLabel(g.pkce)}</span>{ev(pkceEvidence(g), g.pkceSource, g.pkceQuote)}</dd>
            {g.config.map((c) => (
              <Fragment key={c.label}>
                <dt>{c.label}</dt>
                <dd><span>{c.value}</span>{ev(c.evidence, c.source, c.quote)}</dd>
              </Fragment>
            ))}
            <dt>Time to working</dt>
            <dd><span>{g.testing.effort}{g.testing.note && <span className="t2"> — {g.testing.note}</span>}</span>{ev(effortEv, undefined, undefined, "time")}</dd>
            <dt>Launch</dt>
            <dd>
              <span>{launchSentence(g)}{g.live.note && <span className="t2"> — {g.live.note}</span>}</span>
              {ev(wait.evidence, ...waitSrc)}
            </dd>
            {g.tested.map((t, i) => (
              <Fragment key={i}>
                <dt>{i === 0 ? "Live tests" : ""}</dt>
                <dd>
                  <span><span className="t2">{t.what}</span><br />{!t.ok && !/^(not tested|couldn)/i.test(t.result) && <b>Couldn’t test. </b>}{t.result}</span>
                  {ev(t.ok ? "Tested" : "Uncertain")}
                </dd>
              </Fragment>
            ))}
          </dl>
        </section>

        {g.scopes.length > 0 && (
          <section className="sec">
            <SectionHead id="scopes" icon={<KeyRound size={16} className="t3" />} title={g.scopesLabel ?? "Scopes to request"} count={g.scopes.length} />
            {(() => {
              const cols = [g.scopesLabel ? "Capability" : "Scope", "What it allows", "Sensitivity", "Evidence"];
              const widths = ["28%", undefined, "22%", "1%"];
              const rows = g.scopes.map((s) => ({
                name: s.name,
                broad: /broad|restricted/i.test(s.sensitivity),
                cells: [
                  /\s/.test(s.name) && !s.name.startsWith("…") ? (
                    <b key="n">{s.name}</b>
                  ) : (
                    <span key="n" className="scope"><code>{s.name}</code><CopyButton text={s.name.replace(/^…/, "")} label={`Copy ${s.name}`} /></span>
                  ),
                  <span key="p" className="t2">{s.purpose}</span>,
                  <span key="s" className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <Badge tone={sensitivityTone(s.sensitivity)}>{s.sensitivity}</Badge>
                    {isOurRating(s.sensitivity) && <JudgmentChip kind="rating" meaning={OUR_RATING} />}
                  </span>,
                  ev(s.evidence, g.scopesSource, s.quote),
                ],
              }));
              // Only offer needs whose scopes are all in the table.
              const needs = g.scopeUseCases.filter((n) => n.scopes.every((x) => rows.some((r) => r.name === x)));
              return needs.length ? (
                <ScopeAdvisor needs={needs} scopes={rows} cols={cols} widths={widths} />
              ) : (
                <DataTable cols={cols} widths={widths} rows={rows.map((r) => r.cells)} />
              );
            })()}
            {g.scopesNote && <p className="sm t3" style={{ marginTop: 8 }}>{g.scopesNote}</p>}
          </section>
        )}

        {g.approval.length > 0 && (
          <section className="sec">
            <SectionHead
              id="approvals"
              icon={<ShieldAlert size={16} className="t3" />}
              title="Approvals & requirements"
              count={req.length ? `${req.length} required${may.length ? ` · ${may.length} may apply` : ""}` : may.length ? `${may.length} may apply` : undefined}
            />
            <DataTable
              cols={["Requirement", "Status", "Details", "Evidence"]}
              widths={["24%", "1%", undefined, "1%"]}
              rows={g.approval.map((a) => {
                const shown = approvalStatus(a);
                return [
                  <b key="k">{a.name}</b>,
                  <Badge key="s" tone={APPROVAL_TONE[shown.status]}>{shown.status}</Badge>,
                  <span key="d">{a.detail}{a.note && <><br /><span className="t3">{a.note}</span></>}</span>,
                  ev(shown.evidence, a.source, a.quote),
                ];
              })}
            />
          </section>
        )}

        <section className="sec">
          <SectionHead id="pitfalls" icon={<AlertTriangle size={16} className="t3" />} title="Pitfalls & fixes" count={g.blockers.length + 1} />
          <DataTable
            cols={["If you run into", "Do this", "Evidence"]}
            widths={["30%", undefined, "1%"]}
            rows={[
              ...g.blockers.map((b) => [<b key="t">{b.title}</b>, <span key="f" className="t2">{b.fix}</span>, ev(b.evidence, b.source, b.quote)]),
              managed
                ? [
                    <b key="t">Not sure you need your own OAuth app</b>,
                    <span key="f" className="t2">
                      Composio has a managed {g.name} app you can use now; register your own when you want your name on the consent
                      screen or your own rate limits (<a href={OWN_APP_SRC} target="_blank" rel="noopener noreferrer">why<span className="sr"> (opens in a new tab)</span></a>).
                    </span>,
                    ev("Sourced", MANAGED_SRC),
                  ]
                : [
                    <b key="t">Not sure you need your own OAuth app</b>,
                    <span key="f" className="t2">A managed app from your agent platform can work in production. Register your own for your name on the consent screen, your own rate limits, or custom scopes.</span>,
                    ev("Uncertain"),
                  ],
            ]}
          />
        </section>

        <SourcesSection g={g} />
      </div>
      <Rail id={g.id} total={g.steps.length} sections={sections} legend={legend} />
    </div>
  );
}

/** Older guides saved their log in earlier wording: show it the way new runs say it. */
function tidyLog(log: string[]): string[] {
  return log
    .filter((l) => !/^Used \d+ AI calls?/i.test(l))
    .map((l) =>
      l
        .replace(/^Verifier model unavailable:.*$/i, "Second check skipped this time; every quote was still matched word for word on its official page.")
        .replace(/^Verifier: (.*?) only partly or not supported by the quote.*$/i, "Second check: $1 not stated clearly enough by the quote; marked Not yet confirmed.")
        .replace(/^Verifier: /i, "Second check: ")
        .replace(/backed by a quote from an official page; (\d+) marked Unverified/i, "quote an official page; $1 to confirm while building")
        .replace(/backed by a quote from an official page/i, "quote an official page"),
    );
}

function SourcesSection({ g }: { g: Guide }) {
  return (
    <section className="sec">
      <SectionHead
        id="sources"
        icon={<FileText size={16} className="t3" />}
        title="Sources & research"
        count={`${plural(g.sources.length, "page")} · ${plural(g.tested.length, "test")}${g.uncertain.length ? ` · ${g.uncertain.length} to confirm` : ""}`}
      />
      <div className="list">
        {g.sources.map((s) => (
          <div key={s.url} className="li">
            <FileText size={15} className="t3" style={{ marginTop: 2 }} />
            <div>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="ttl">{s.title}</a>
              <div className="det mono">{host(s.url)}</div>
            </div>
            <div className="side-m">{g.generated && <span className="xs t3">read & quoted by the agent</span>}</div>
          </div>
        ))}
        {g.uncertain.map((u) => (
          <div key={u} className="li">
            <span className="dot" style={{ "--c": "var(--text-3)", marginTop: 7 } as CSSProperties} />
            <div><span className="t2">To confirm: </span>{u}</div>
            <span />
          </div>
        ))}
        {g.sources.length + g.uncertain.length === 0 && <div className="li"><span /><span className="t3">No sources recorded.</span><span /></div>}
      </div>

      {g.research && g.research.log.length > 0 && (
        <details className="disclose" style={{ marginTop: 12 }}>
          <summary>
            <Terminal size={15} className="t3" /> Research log
                        <ChevronRight size={15} className="chev" />
          </summary>
          <div className="body">
            <pre className="term" style={{ borderRadius: 8, border: 0, maxHeight: 320 }}>
              {tidyLog(g.research.log).map((l, i) => (
                <div key={i}><span className="p">› </span>{l}</div>
              ))}
            </pre>
          </div>
        </details>
      )}

      {g.handoffEmail && (
        <details className="disclose" style={{ marginTop: 12 }}>
          <summary>
            <Mail size={15} className="t3" /> Email {g.name} support about the open questions
            <ChevronRight size={15} className="chev" />
          </summary>
          <div className="body" style={{ display: "grid", gap: 8 }}>
            <pre className="code">{g.handoffEmail}</pre>
            <span><CopyTextButton text={g.handoffEmail}>Copy email</CopyTextButton></span>
          </div>
        </details>
      )}
    </section>
  );
}

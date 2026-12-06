// One full guide: header, at-a-glance box, the four questions, and sources.
import type { CSSProperties, ReactNode } from "react";
import type { Guide } from "@/lib/schema";
import { APPROVAL_TONE, DIFFICULTY, MANAGED_SRC, host } from "@/lib/labels";
import { DataTable, DifficultyBar, EvidenceMark, Logo, Tag } from "./ui";

function SectionHead({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="sh">
      <span className="sn" aria-hidden="true">{n}</span>
      <div>
        <h2>{title}</h2>
        <p className="ans">{children}</p>
      </div>
    </div>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function GuideView({ g }: { g: Guide }) {
  const header = (
    <>
      <div className="ghead">
        <div className="nm" style={{ alignItems: "flex-start" }}>
          <Logo name={g.name} icon={g.icon} size={56} />
          <div>
            <h1>{g.name}</h1>
            <div className="meta">
              {g.website && <span className="mono">{g.website}</span>}
              <span>{g.category}</span>
              <span>{g.generated ? `Generated ${g.checkedAt} · unverified` : `Checked ${g.checkedAt}`}</span>
              <a href={`/generate?${new URLSearchParams({ name: g.name, url: g.website, recheck: "1" })}`}>Re-check</a>
            </div>
          </div>
        </div>
      </div>
      {g.generated && (
        <div className="gnote">
          Researched by an AI agent on {g.checkedAt}
          {g.research
            ? ` from ${g.research.pagesRead.length} official pages. ${g.research.claimsSourced} of ${g.research.claimsTotal} claims are backed by a quote from the cited page${g.research.aiCalls ? ` and checked by a second AI model` : ""}; the rest are marked Unverified.`
            : "."}{" "}
          No person has reviewed it yet — check anything marked Unverified before relying on it.
        </div>
      )}
    </>
  );

  if (g.status === "no_oauth") {
    return (
      <>
        {header}
        <section className="q">
          <h2>Short answer</h2>
          <p className="ans">
            {g.name} doesn’t seem to offer OAuth for third-party apps
            {g.altAuth ? <> — it uses <b>{g.altAuth}</b></> : null}. You won’t need an OAuth app; users
            connect with credentials instead.
          </p>
        </section>
        <Sources g={g} />
      </>
    );
  }

  const d = DIFFICULTY[g.difficulty];
  const req = g.approval.filter((a) => a.status === "Required");
  const may = g.approval.filter((a) => a.status === "May be required");
  const nAgent = g.steps.filter((s) => s.who === "agent").length;
  const effortEv = g.generated ? "Uncertain" : "Estimate";

  return (
    <>
      {header}

      <section className="glance" aria-labelledby="glance-h">
        <h2 className="gl" id="glance-h">At a glance</h2>
        <dl>
          <div>
            <dt>Difficulty</dt>
            <dd>
              <Tag tone={d.tone}>{g.difficulty}</Tag>
              {g.difficultyNote && <span className="small mute"> {g.difficultyNote}</span>}
            </dd>
          </div>
          <div><dt>Your work to get it working</dt><dd>{g.testing.effort}</dd></div>
          <div><dt>Extra work to launch</dt><dd>{g.live.effort}</dd></div>
          <div><dt>Waiting on the provider</dt><dd>{g.live.wait}</dd></div>
          <div>
            <dt>Approval required</dt>
            <dd>
              {req.length ? req.map((a) => a.name).join("; ") : "None strictly required"}
              {may.length > 0 && <span className="small mute"> · {may.length} more may apply</span>}
            </dd>
          </div>
          <div>
            <dt>OAuth flow</dt>
            <dd>
              <span className="mono">{g.flow}</span>
              <span className="small mute"> · PKCE: {g.pkce}</span>
            </dd>
          </div>
          <div className="wide"><dt>Start here</dt><dd>{g.startHere}</dd></div>
          {g.startToday.length > 0 && (
            <div className="wide">
              <dt>Start today (these take time)</dt>
              <dd>
                <ul className="gotchas" style={{ margin: "4px 0 0" }}>
                  {g.startToday.map((x) => (
                    <li key={x.item}>
                      {x.item}
                      {x.owner && <span className="small mute"> · {x.owner}</span>}{" "}
                      {g.generated && <EvidenceMark ev={x.evidence} src={x.source} />}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>
      </section>

      <nav className="jump" aria-label="Sections">
        <a href="#q1">1. How hard</a>
        <a href="#q2">2. How long</a>
        <a href="#q3">3. What could affect it</a>
        <a href="#q4">4. Who does what</a>
        <a href="#ev">5. Sources</a>
      </nav>

      <section className="q" id="q1">
        <SectionHead n={1} title="How hard is it?">{g.summary}</SectionHead>
        <DataTable
          cols={["Rating", "Scale", "What drives it"]}
          rows={[[
            <Tag key="t" tone={d.tone}>{g.difficulty}</Tag>,
            <DifficultyBar key="b" difficulty={g.difficulty} />,
            req.length
              ? "Required approval: " + req.map((a) => a.name.toLowerCase()).join(", ")
              : may.length
                ? "Approvals that may apply: " + may.map((a) => a.name.toLowerCase()).join(", ")
                : "No provider approval needed",
          ]]}
        />
      </section>

      <section className="q" id="q2">
        <SectionHead n={2} title="How long will it take?">
          About <b>{g.testing.effort}</b> of your time to get it working, then{" "}
          {/^(not published|unknown|not stated)/i.test(g.live.wait) ? (
            <>a provider wait whose length <b>isn’t published</b> before every user can connect.</>
          ) : (
            <><b>{lowerFirst(g.live.wait)}</b> before any user can connect.</>
          )}
        </SectionHead>
        <DataTable
          cols={["Stage", "Time", "What happens", "Basis"]}
          rows={[
            [
              <><b>1. Get it working</b><br /><span className="small mute">you + test users</span></>,
              <b key="v">{g.testing.effort}</b>,
              g.testing.note,
              <EvidenceMark key="e" ev={effortEv} />,
            ],
            [
              <><b>2. Prepare launch</b><br /><span className="small mute">your extra work</span></>,
              <b key="v">{g.live.effort}</b>,
              "Publishing settings, submissions, review materials.",
              <EvidenceMark key="e" ev={effortEv} />,
            ],
            [
              <><b>3. Provider review</b><br /><span className="small mute">waiting time</span></>,
              <b key="v">{g.live.wait}</b>,
              g.live.note,
              <EvidenceMark key="e" ev={g.live.evidence} src={g.live.source} />,
            ],
          ]}
        />
      </section>

      <section className="q" id="q3">
        <SectionHead n={3} title="What could affect your setup?">
          {req.length ? (
            <><b>{plural(req.length, "requirement")}</b> must be met before launch{may.length ? `, and ${may.length} more may apply` : ""}.</>
          ) : (
            <>Nothing is strictly required{may.length ? `, but ${plural(may.length, "approval")} may apply` : ""}.</>
          )}
        </SectionHead>

        <h3 className="sub3">3a. Requirements and approvals</h3>
        <DataTable
          cols={["Requirement", "Status", "Details", "Evidence"]}
          rows={g.approval.map((a) => [
            <b key="k">{a.name}</b>,
            <Tag key="s" tone={APPROVAL_TONE[a.status]}>{a.status}</Tag>,
            <>{a.detail}{a.note && <><br /><span className="small mute">{a.note}</span></>}</>,
            <EvidenceMark key="e" ev={a.evidence} src={a.source} />,
          ])}
        />

        <h3 className="sub3">3b. Known issues and fixes</h3>
        <DataTable
          cols={["If you run into", "Do this", "Evidence"]}
          rows={[
            [
              <b key="t">Not sure you need your own OAuth app</b>,
              "A managed app from your agent platform can work in production. Register your own for your name on the consent screen, your own rate limits, or custom scopes.",
              <EvidenceMark key="e" ev="Sourced" src={MANAGED_SRC} />,
            ],
            ...g.blockers.map((b) => [
              <b key="t">{b.title}</b>,
              b.fix,
              <EvidenceMark key="e" ev={b.evidence} src={b.source} />,
            ]),
          ]}
        />

        {g.scopes.length > 0 && (
          <>
            <h3 className="sub3">3c. {g.scopesLabel ?? "Scopes to request"}</h3>
            <DataTable
              cols={[g.scopesLabel ? "Capability" : "Scope", "What it allows", "Sensitivity", "Evidence"]}
              rows={g.scopes.map((s) => [
                /\s/.test(s.name) && !s.name.startsWith("…") ? <b key="n">{s.name}</b> : <code key="n">{s.name}</code>,
                s.purpose,
                /restricted|broad/i.test(s.sensitivity) ? <Tag key="s" tone="red">{s.sensitivity}</Tag> : s.sensitivity,
                <EvidenceMark key="e" ev={s.evidence} src={g.scopesSource} />,
              ])}
            />
            {g.scopesNote && <p className="small mute">{g.scopesNote}</p>}
          </>
        )}
      </section>

      <section className="q" id="q4">
        <SectionHead n={4} title="Who does what?">
          An agent can handle <b>{nAgent} of {g.steps.length}</b> steps — drafting, scope mapping and code. The rest
          need your account, secrets or a submission.
        </SectionHead>
        <DataTable
          cols={["#", "Step", "Who", "Phase", "Evidence"]}
          rows={g.steps.map((s, i) => [
            <span key="n" className="mono mute">{i + 1}</span>,
            <><b>{s.title}</b><br /><span className="small" style={{ color: "var(--ink2)" }}>{s.detail}</span></>,
            s.who === "agent" ? <Tag key="w" tone="blu">Agent can do this</Tag> : <Tag key="w" tone="mute">You take over</Tag>,
            s.phase === "launch" ? "Launch" : "Build",
            <EvidenceMark key="e" ev={s.evidence} src={s.source} />,
          ])}
        />
        {g.agentDrafts.length > 0 && (
          <>
            <h3 className="sub3">Your agent can draft</h3>
            <ul className="gotchas">
              {g.agentDrafts.map((x) => (
                <li key={x.title}><b>{x.title}.</b> {x.why}</li>
              ))}
            </ul>
          </>
        )}
      </section>

      <Sources g={g} />
      {g.handoffEmail && (
        <details className="q">
          <summary>Email to ask {g.name} support the open questions</summary>
          <pre className="small" style={{ whiteSpace: "pre-wrap" }}>{g.handoffEmail}</pre>
        </details>
      )}
    </>
  );
}

function Sources({ g }: { g: Guide }) {
  const rows: ReactNode[][] = [
    ...g.tested.map((t) => [
      <EvidenceMark key="e" ev="Tested" />,
      t.what,
      <>{!t.ok && <b>Couldn’t test. </b>}{t.result}</>,
    ]),
    ...g.sources.map((s) => [
      <EvidenceMark key="e" ev="Sourced" />,
      <a key="a" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>,
      <><span className="mono small">{host(s.url)}</span>{g.generated ? " · read and quoted by the agent" : ""}</>,
    ]),
    ...g.uncertain.map((u) => [
      <span key="m" className="mark" style={{ "--c": "var(--red)" } as CSSProperties}>Still unknown</span>,
      u,
      "",
    ]),
  ];

  return (
    <section className="q" id="ev">
      <SectionHead n={5} title="Sources and what we checked">
        {`${plural(g.tested.length, "test")} run, ${g.sources.length} official pages ${g.generated ? "quoted" : "read"}, ${g.uncertain.length} questions still open.`}
      </SectionHead>
      <DataTable cols={["Type", "Item", "Result / detail"]} rows={rows.length ? rows : [["—", "No sources", ""]]} />
    </section>
  );
}

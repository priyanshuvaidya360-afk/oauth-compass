"use client";
// Interactive guide helpers driven by guide data: the copy-ready form values shown inside the
// "register the app" step, and the scope advisor ("What does your agent need to do?").
import { AlertTriangle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { COMPOSIO_CALLBACK } from "@/lib/labels";
import { CopyButton, EvidenceChip } from "./interactive";

/** Values to paste into the provider's "new app" form. The callback switches when using Composio. */
export function FormValues({ name }: { name: string }) {
  const [composio, setComposio] = useState(false);
  const rows: { label: string; value: string; placeholder: boolean }[] = [
    { label: "App name", value: "<Your agent name>", placeholder: true },
    { label: "Homepage URL", value: "<your website>", placeholder: true },
    { label: "Callback URL", value: composio ? COMPOSIO_CALLBACK.url : "<your callback URL>", placeholder: !composio },
  ];
  return (
    <div className="formvals" aria-label={`Values for the ${name} app form`}>
      <div className="row fv-head">
        <span className="label">Paste into the form</span>
        <span className="grow" />
        <label className="row xs" style={{ gap: 6 }}>
          <input type="checkbox" checked={composio} onChange={(e) => setComposio(e.target.checked)} />
          Using Composio?
        </label>
      </div>
      {rows.map((r) => (
        <div key={r.label} className="fv-row">
          <span className="xs t3">{r.label}</span>
          <code className={r.placeholder ? "t3" : undefined}>{r.value}</code>
          <span className="row" style={{ gap: 4 }}>
            <CopyButton text={r.value} label={`Copy ${r.label}`} />
            {r.label === "Callback URL" && composio && (
              <EvidenceChip ev="Sourced" src={COMPOSIO_CALLBACK.source} quote={COMPOSIO_CALLBACK.quote} compact />
            )}
          </span>
        </div>
      ))}
      {composio && <p className="xs t3" style={{ margin: 0 }}>{COMPOSIO_CALLBACK.note}</p>}
    </div>
  );
}

export type AdvisorScope = { name: string; broad: boolean; cells: ReactNode[] };

/** Tick what the agent must do; matching scopes are highlighted and listed, with a warning for broad ones. */
export function ScopeAdvisor({ needs, scopes, cols, widths }: {
  needs: { need: string; scopes: string[] }[];
  scopes: AdvisorScope[];
  cols: string[];
  widths: (string | undefined)[];
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const chosen = [...new Set(picked.flatMap((i) => needs[i].scopes))];
  const broad = scopes.filter((s) => s.broad && chosen.includes(s.name)).map((s) => s.name);
  const toggle = (i: number) => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));

  return (
    <>
      <div className="advisor">
        <div className="label" style={{ marginBottom: 8 }}>What does your agent need to do?</div>
        <div className="adv-opts">
          {needs.map((n, i) => (
            <label key={n.need} className="row sm" style={{ gap: 8 }}>
              <input type="checkbox" checked={picked.includes(i)} onChange={() => toggle(i)} />
              {n.need}
            </label>
          ))}
        </div>
        <div className="sm" aria-live="polite" style={{ marginTop: 10 }}>
          {chosen.length ? (
            <span className="row wrap" style={{ gap: 6 }}>
              <b>Recommended scopes:</b>
              {chosen.map((c) => <code key={c}>{c}</code>)}
              <CopyButton text={chosen.join(" ")} label="Copy recommended scopes" />
            </span>
          ) : (
            <span className="t3">Tick what your agent does to see the smallest set of scopes.</span>
          )}
        </div>
        {broad.length > 0 && (
          <div className="callout warn" style={{ marginTop: 10 }}>
            <AlertTriangle size={16} />
            <div>
              <b>{broad.join(", ")}</b> {broad.length === 1 ? "is a broad scope" : "are broad scopes"}: users and admins are
              more likely to refuse it, and it may mean a stricter review. Only keep it if the agent really needs it.
            </div>
          </div>
        )}
      </div>
      <div className="tbl-wrap">
        <table className="dtable">
          <thead>
            <tr>{cols.map((c, i) => <th key={c} scope="col" style={widths[i] ? { width: widths[i] } : undefined}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {scopes.map((s) => (
              <tr key={s.name} className={chosen.includes(s.name) ? "hl" : chosen.length ? "dim" : undefined}>
                {s.cells.map((cell, j) => <td key={j} data-l={cols[j]}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

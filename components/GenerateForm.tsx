"use client";
// Research agent page: the form, the agent shown as a live pipeline with timings and a terminal
// log, then a result card (or app candidates to pick from, or an error with what to do).
import {
  AlertTriangle, ArrowRight, Check, ChevronRight, CircleSlash, Clock3, FileSearch, Globe, Loader2,
  PenLine, Play, ScanSearch, ShieldCheck, Sparkles, Square, Target, Terminal,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Guide } from "@/lib/schema";
import { rememberRun } from "./AppShell";
import { Badge, DifficultyBadge, Logo } from "./ui";

type Candidate = { name: string; website: string; description: string };
type Event =
  | { type: "log"; line: string }
  | { type: "done"; status: "ok" | "no_oauth"; id: string; name: string }
  | { type: "ambiguous"; name: string; candidates: Candidate[] }
  | { type: "unknown"; reason: string }
  | { type: "error"; message: string };

type Phase =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "done"; id: string; name: string; guide?: Guide }
  | { kind: "pick"; name: string; candidates: Candidate[] }
  | { kind: "failed"; message: string }
  | { kind: "cancelled" };

type Line = { text: string; at: number; stage: number };

const STAGES = [
  { key: "discover", name: "Discover", hint: "Search the web and map the provider’s docs site", icon: Globe, re: /^Searched|mapped/i },
  { key: "pick", name: "Identify", hint: "Confirm the app and pick its official OAuth pages", icon: Target, re: /^Identified|Picked|couldn.t be identified/i },
  { key: "read", name: "Read", hint: "Read the chosen pages in full", icon: FileSearch, re: /^Read \d/i },
  { key: "research", name: "Research", hint: "12-question checklist; every fact needs an exact quote", icon: ScanSearch, re: /checklist|Difficulty by|Researcher's AI/i },
  { key: "write", name: "Write", hint: "Turn verified facts into the guide", icon: PenLine, re: /Wrote the guide|Writer's AI/i },
  { key: "verify", name: "Verify", hint: "A second check of each quote, plus safe live tests", icon: ShieldCheck, re: /^Tested|Verifier|Second check|Fact-check|Used \d+ AI call/i },
] as const;

const EXAMPLES = ["Linear", "Zoom", "HubSpot", "Dropbox", "Asana", "Salesforce"];

function stageOf(line: string, prev: number) {
  const i = STAGES.findIndex((s) => s.re.test(line));
  return i < 0 ? Math.max(prev, 0) : i;
}
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export function GenerateForm() {
  const params = useSearchParams(); // "Re-check" and ⌘K link here pre-filled
  const [name, setName] = useState(params.get("name")?.slice(0, 80) ?? "");
  const [url, setUrl] = useState(params.get("url")?.slice(0, 200) ?? "");
  const [recheck, setRecheck] = useState(params.get("recheck") === "1");
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [start, setStart] = useState(0);
  const [now, setNow] = useState(0);
  const [target, setTarget] = useState("");
  const abort = useRef<AbortController | null>(null);
  const term = useRef<HTMLPreElement>(null);
  const running = phase.kind === "running";

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    term.current?.scrollTo({ top: term.current.scrollHeight });
  }, [lines]);

  async function run(appName: string, website: string) {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const t0 = Date.now();
    setStart(t0);
    setNow(t0);
    setTarget(appName);
    setLines([]);
    setPhase({ kind: "running" });

    let final: Phase = { kind: "failed", message: "The run was cut off before it finished, usually because the free AI models were slow. Nothing was saved; please try again in a few minutes." };
    let last = -1;
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: appName, url: website, recheck }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? `The server answered ${res.status}.`);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const parts = buf.split("\n");
        buf = parts.pop() ?? "";
        for (const raw of parts) {
          if (!raw.trim()) continue;
          const e = JSON.parse(raw) as Event;
          if (e.type === "log") {
            last = /^Using the/.test(e.line) ? STAGES.length - 1 : stageOf(e.line, last);
            const l = { text: e.line, at: Date.now(), stage: last };
            setLines((xs) => [...xs, l]);
          } else if (e.type === "done") final = { kind: "done", id: e.id, name: e.name };
          else if (e.type === "ambiguous") final = { kind: "pick", name: e.name, candidates: e.candidates };
          else if (e.type === "unknown") final = { kind: "failed", message: e.reason };
          else final = { kind: "failed", message: e.message };
        }
      }
    } catch (err) {
      final = ctrl.signal.aborted ? { kind: "cancelled" } : { kind: "failed", message: (err as Error).message || "Couldn’t reach the server." };
    }
    setNow(Date.now());
    if (final.kind === "done") {
      const guide = (await fetch(`/api/guides/${final.id}`).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)) as Guide | undefined;
      final = { ...final, guide };
      rememberRun({ id: final.id, name: final.name, icon: guide?.icon });
    }
    setPhase(final);
  }

  const submit = () => name.trim() && run(name.trim(), url.trim());
  const started = phase.kind !== "idle";
  const reached = lines.length ? Math.max(...lines.map((l) => l.stage)) : -1;
  const finished = phase.kind === "done";
  const reused = lines.some((l) => /^Using the/.test(l.text));

  return (
    <div className="gen-grid">
      <form className="card gen-form card-b" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <label className="field">
          <span>App name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Linear" maxLength={80} required disabled={running} autoFocus />
        </label>
        <label className="field">
          <span>Website <span className="t3" style={{ fontWeight: 400 }}>· optional, tells apps apart</span></span>
          <input className="input mono" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="linear.app" maxLength={200} disabled={running} />
        </label>
        <label className="check">
          <input type="checkbox" checked={recheck} onChange={(e) => setRecheck(e.target.checked)} disabled={running} />
          <span>Research again even if a saved guide exists (saved guides are reused for 7 days)</span>
        </label>
        <div className="row">
          <button className="btn acc big grow" type="submit" disabled={running || !name.trim()}>
            {running ? <Loader2 size={15} className="spin" /> : <Play size={14} />}
            {running ? "Agent running…" : "Run agent"}
          </button>
          {running && (
            <button className="btn big" type="button" onClick={() => abort.current?.abort()}>
              <Square size={12} /> Stop
            </button>
          )}
        </div>
        <div className="xs t3 row wrap" style={{ gap: 12 }}>
          <span className="row" style={{ gap: 4 }}><Clock3 size={12} /> about 2–4 min</span>
          <span className="row" style={{ gap: 4 }}><ShieldCheck size={12} /> official docs only</span>
        </div>
      </form>

      <div style={{ display: "grid", gap: 16 }}>
        {phase.kind === "done" && <ResultCard phase={phase} />}

        {!started ? (
          <div className="card idle">
            <div className="row"><Sparkles size={16} style={{ color: "var(--acc)" }} /><h2>What the agent does</h2></div>
            <div className="pipe">
              {STAGES.map((s) => (
                <div key={s.key} className="stage" data-s="pending" style={{ paddingInline: 0 }}>
                  <span className="ic"><s.icon size={12} /></span>
                  <div><div className="nm" style={{ color: "var(--text)" }}>{s.name}</div><div className="ln">{s.hint}</div></div>
                  <span />
                </div>
              ))}
            </div>
            <div>
              <div className="label" style={{ marginBottom: 8 }}>Try one</div>
              <div className="examples">
                {EXAMPLES.map((x) => (
                  <button key={x} type="button" className="chip" onClick={() => setName(x)}>{x}</button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="card" aria-live="polite" aria-busy={running}>
            <div className="card-h">
              {running ? <Loader2 size={15} className="spin" style={{ color: "var(--acc)" }} /> : finished ? <Check size={15} style={{ color: "var(--grn)" }} /> : <CircleSlash size={15} className="t3" />}
              <h2 style={{ fontSize: 14 }}>Run · {target}</h2>
              <span className="grow" />
              {reused && <Badge tone="blu" square dot={false}>Saved guide reused</Badge>}
              <span className="mono xs t3">{clock((running ? now : now || start) - start)}</span>
            </div>
            <div className="pipe">
              {STAGES.map((s, i) => {
                const mine = lines.filter((l) => l.stage === i);
                // Yellow only when something actually went wrong, not when the agent lists what it couldn't confirm.
                const warn = mine.some((l) => /unavailable|partial|busy|failed|stopping/i.test(l.text));
                const state = mine.length
                  ? warn ? "warn" : i < reached || finished ? "done" : running ? "active" : "done"
                  : running && i === reached + 1 ? "active" : "pending";
                const prevAt = i === 0 ? start : (lines.filter((l) => l.stage < i).at(-1)?.at ?? start);
                const took = mine.length ? mine[mine.length - 1].at - prevAt : 0;
                return (
                  <div key={s.key} className="stage" data-s={state}>
                    <span className="ic">
                      {state === "done" ? <Check size={12} strokeWidth={3} /> : state === "active" ? <Loader2 size={12} className="spin" /> : state === "warn" ? <AlertTriangle size={11} /> : <s.icon size={12} />}
                    </span>
                    <div>
                      <div className="nm">{s.name}</div>
                      <div className="ln">{mine.length ? mine.map((l) => l.text).join(" ") : state === "active" ? "Working…" : s.hint}</div>
                    </div>
                    <span className="tm">{mine.length && !reused ? secs(took) : ""}</span>
                  </div>
                );
              })}
            </div>
            <details className="disclose" style={{ margin: 12 }}>
              <summary>
                <Terminal size={15} className="t3" /> Show agent log
                <ChevronRight size={15} className="chev" />
              </summary>
            <pre className="term" ref={term} aria-label="Agent log">
              <div><span className="p">$ </span>agent research &quot;{target}&quot;{recheck ? " --fresh" : ""}</div>
              {lines.map((l, i) => (
                <div key={i} className={/unavailable|partial|couldn.t/i.test(l.text) ? "w" : undefined}>
                  <span className="p">[{secs(l.at - start).padStart(6)}] </span>{l.text}
                </div>
              ))}
              {running && <div><span className="cursor" /></div>}
              {finished && <div className="ok">✓ guide saved</div>}
            </pre>
            </details>
          </div>
        )}

        {phase.kind === "pick" && (
          <div className="card card-b" style={{ display: "grid", gap: 12 }}>
            <div>
              <h2>Which app do you mean?</h2>
              <p className="sm t2">“{phase.name}” could mean more than one app. Pick one and the agent continues.</p>
            </div>
            <div className="cands">
              {phase.candidates.map((c) => (
                <button
                  key={`${c.name}-${c.website}`}
                  type="button"
                  className="cand"
                  onClick={() => { setName(c.name); setUrl(c.website); run(c.name, c.website); }}
                >
                  <span className="row"><Logo name={c.name} size={22} /><b>{c.name}</b></span>
                  <span className="mono xs t3">{c.website}</span>
                  <span className="sm t2">{c.description}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {phase.kind === "failed" && (
          <div className="callout danger" role="alert">
            <AlertTriangle size={16} />
            <div style={{ display: "grid", gap: 6 }}>
              <b>The agent couldn’t finish</b>
              <span>{phase.message}</span>
              <span><button className="btn" type="button" onClick={submit}>Try again</button></span>
            </div>
          </div>
        )}
        {phase.kind === "cancelled" && (
          <div className="callout info" role="status"><CircleSlash size={16} /><span>Stopped. Nothing was saved.</span></div>
        )}
      </div>
    </div>
  );
}

function ResultCard({ phase }: { phase: Extract<Phase, { kind: "done" }> }) {
  const g = phase.guide;
  const r = g?.research;
  return (
    <div className="card" role="status">
      <div className="card-h">
        <Check size={15} style={{ color: "var(--grn)" }} />
        <h2 style={{ fontSize: 14 }}>Guide ready</h2>
      </div>
      <div className="card-b row wrap" style={{ gap: 16 }}>
        <Logo name={phase.name} icon={g?.icon} size={40} />
        <div className="grow" style={{ display: "grid", gap: 4 }}>
          <b style={{ fontSize: 16 }}>{phase.name}</b>
          <span className="row wrap sm t2" style={{ gap: 10 }}>
            {g && g.status === "ok" && <DifficultyBadge difficulty={g.difficulty} meter />}
            {g?.status === "no_oauth" && <Badge tone="mute" square>No OAuth</Badge>}
            {r && <span>{r.claimsSourced} of {r.claimsTotal} claims quote the official docs</span>}
            {g?.status === "ok" && g.live.wait && !/^not (published|stated|found)/i.test(g.live.wait) && <span>Provider wait: {g.live.wait}</span>}
          </span>
        </div>
        <Link className="btn pri big" href={`/guide/${phase.id}`}>Open guide <ArrowRight size={15} /></Link>
      </div>
    </div>
  );
}

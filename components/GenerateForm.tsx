"use client";
// Generate page: ask for an app, stream the agent's progress, then open the saved guide.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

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
  | { kind: "done"; id: string; name: string }
  | { kind: "pick"; name: string; candidates: Candidate[] }
  | { kind: "failed"; message: string };

export function GenerateForm() {
  const router = useRouter();
  const params = useSearchParams(); // "Re-check" on a guide page links here pre-filled
  const [name, setName] = useState(params.get("name")?.slice(0, 80) ?? "");
  const [url, setUrl] = useState(params.get("url")?.slice(0, 200) ?? "");
  const [recheck, setRecheck] = useState(params.get("recheck") === "1");
  const [log, setLog] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const abort = useRef<AbortController | null>(null);
  const running = phase.kind === "running";

  async function run(appName: string, website: string) {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setLog([]);
    setPhase({ kind: "running" });

    let final: Phase = { kind: "failed", message: "The agent stopped without an answer. Try again." };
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
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const raw of lines) {
          if (!raw.trim()) continue;
          const e = JSON.parse(raw) as Event;
          if (e.type === "log") setLog((l) => [...l, e.line]);
          else if (e.type === "done") final = { kind: "done", id: e.id, name: e.name };
          else if (e.type === "ambiguous") final = { kind: "pick", name: e.name, candidates: e.candidates };
          else if (e.type === "unknown") final = { kind: "failed", message: e.reason };
          else final = { kind: "failed", message: e.message };
        }
      }
    } catch (err) {
      if (ctrl.signal.aborted) final = { kind: "idle" };
      else final = { kind: "failed", message: (err as Error).message || "Couldn’t reach the server." };
    }
    setPhase(final);
    if (final.kind === "done") {
      router.refresh();
      router.push(`/guide/${final.id}`);
    }
  }

  return (
    <div className="gen">
      <form
        className="genf"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) run(name.trim(), url.trim());
        }}
      >
        <label>
          <span>App name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Linear"
            maxLength={80}
            required
            disabled={running}
          />
        </label>
        <label>
          <span>
            Website <span className="mute">(optional, helps tell apps apart)</span>
          </span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="e.g. linear.app"
            maxLength={200}
            disabled={running}
          />
        </label>
        <label className="genchk">
          <input type="checkbox" checked={recheck} onChange={(e) => setRecheck(e.target.checked)} disabled={running} />
          <span>Research again, even if a saved guide exists (saved guides are reused for 7 days)</span>
        </label>
        <div className="genb">
          <button className="btn p" type="submit" disabled={running || !name.trim()}>
            {running ? "Researching…" : "Generate guide"}
          </button>
          {running && (
            <button className="btn" type="button" onClick={() => abort.current?.abort()}>
              Cancel
            </button>
          )}
        </div>
        <p className="small mute">Takes about 1–3 minutes. The agent only reads the app’s official developer docs, and uses up to 4 AI calls.</p>
      </form>

      {(running || log.length > 0) && (
        <section className="genlog" aria-live="polite" aria-busy={running}>
          <h2>Progress</h2>
          <ol>
            {log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
            {running && <li className="mute pulse">Working…</li>}
          </ol>
        </section>
      )}

      {phase.kind === "pick" && (
        <section className="genpick">
          <h2>Which app do you mean?</h2>
          <p className="small mute">“{phase.name}” could mean more than one app. Pick one to continue.</p>
          <ul>
            {phase.candidates.map((c) => (
              <li key={`${c.name}-${c.website}`}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setName(c.name);
                    setUrl(c.website);
                    run(c.name, c.website);
                  }}
                >
                  <b>{c.name}</b> <span className="mute">{c.website}</span>
                </button>
                <span className="small mute">{c.description}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {phase.kind === "done" && (
        <p role="status">
          Saved. Opening the <Link href={`/guide/${phase.id}`}>{phase.name} guide</Link>…
        </p>
      )}
      {phase.kind === "failed" && (
        <p role="alert" className="generr">
          {phase.message}
        </p>
      )}
    </div>
  );
}

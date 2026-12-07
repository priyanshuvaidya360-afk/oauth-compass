"use client";
// Guide page pieces that need the browser: the step checklist (ticks saved per guide in
// localStorage) and the right rail (scroll-spy table of contents + progress).
import { Bot, User } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "./ui";

const key = (id: string) => `oc.steps.${id}`;
const EVT = "oc-steps";

function useTicks(id: string) {
  const [ticks, setTicks] = useState<number[]>([]);
  useEffect(() => {
    const load = () => {
      try {
        setTicks(JSON.parse(localStorage.getItem(key(id)) ?? "[]"));
      } catch {}
    };
    load();
    window.addEventListener(EVT, load);
    return () => window.removeEventListener(EVT, load);
  }, [id]);
  const toggle = (i: number) => {
    const next = ticks.includes(i) ? ticks.filter((x) => x !== i) : [...ticks, i];
    try {
      localStorage.setItem(key(id), JSON.stringify(next));
    } catch {}
    setTicks(next);
    window.dispatchEvent(new Event(EVT));
  };
  return { ticks, toggle };
}

export type StepRow = { title: string; detail: string; who: "agent" | "you"; phase: "build" | "launch"; evidence: ReactNode; extra?: ReactNode };

export function Checklist({ id, steps }: { id: string; steps: StepRow[] }) {
  const { ticks, toggle } = useTicks(id);
  return (
    <div className="list">
      {steps.map((s, i) => {
        const done = ticks.includes(i);
        return (
          <div key={i} className={done ? "li done" : "li"}>
            <span className="row" style={{ gap: 10, alignItems: "flex-start" }}>
              <input
                type="checkbox"
                className="tick"
                checked={done}
                onChange={() => toggle(i)}
                aria-label={`Mark step ${i + 1} done: ${s.title}`}
              />
              <span className="step-n" aria-hidden="true">{i + 1}</span>
            </span>
            <div>
              <div className="ttl">{s.title}</div>
              <div className="det">{s.detail}</div>
              {s.extra}
            </div>
            <div className="side-m">
              <span className="xs t3">{s.phase === "launch" ? "Launch" : "Build"}</span>
              {s.who === "agent" ? (
                <Badge tone="blu" square dot={false}><Bot size={12} /> Agent can do</Badge>
              ) : (
                <Badge tone="mute" square dot={false}><User size={12} /> You</Badge>
              )}
              {s.evidence}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Rail({ id, total, sections, legend }: { id: string; total: number; sections: { id: string; label: string }[]; legend: ReactNode }) {
  const { ticks } = useTicks(id);
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [sections]);

  const done = ticks.filter((t) => t < total).length;
  return (
    <aside className="g-rail" aria-label="On this page">
      <div>
        <div className="label" style={{ marginBottom: 8 }}>On this page</div>
        <nav className="toc">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>{s.label}</a>
          ))}
        </nav>
      </div>
      {total > 0 && (
        <div>
          <div className="row label"><span>Your progress</span><span className="grow" /><span className="num">{done}/{total}</span></div>
          <div className="prog"><i style={{ width: `${(done / total) * 100}%` }} /></div>
        </div>
      )}
      <div>
        <div className="label" style={{ marginBottom: 8 }}>Evidence</div>
        <div className="legend">{legend}</div>
      </div>
    </aside>
  );
}

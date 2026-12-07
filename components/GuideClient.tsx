"use client";
// Guide page pieces that need the browser: the numbered step list and the right rail
// (scroll-spy table of contents).
import { Bot, User } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "./ui";

export type StepRow = { title: string; detail: string; who: "agent" | "you"; phase: "build" | "launch"; evidence: ReactNode; extra?: ReactNode };

export function Checklist({ steps }: { steps: StepRow[] }) {
  return (
    <div className="list">
      {steps.map((s, i) => {
        return (
          <div key={i} className="li">
            <span className="step-n">{i + 1}</span>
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

export function Rail({ sections, legend }: { sections: { id: string; label: string }[]; legend: ReactNode }) {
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
      <div>
        <div className="label" style={{ marginBottom: 8 }}>Evidence</div>
        <div className="legend">{legend}</div>
      </div>
    </aside>
  );
}

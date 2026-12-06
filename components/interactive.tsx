"use client";
// Interactive pieces: copy buttons and the evidence chip that reveals the quote behind a claim.
import { Calculator, Check, CircleHelp, Copy, ExternalLink, FileCheck2, FlaskConical, Link2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { EVIDENCE, TONE, host } from "@/lib/labels";
import type { Evidence } from "@/lib/schema";
import { vars } from "./ui";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Icon button that copies `text`, with a tick for a moment afterwards. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy"
      data-done={done}
      aria-label={done ? "Copied" : label}
      title={done ? "Copied" : label}
      onClick={async (e) => {
        e.stopPropagation();
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        }
      }}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

/** Full button that copies `text` (e.g. the coding-agent prompt). */
export function CopyTextButton({ text, children, className = "btn" }: { text: string; children: ReactNode; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }
      }}
    >
      {done ? <Check size={14} /> : null}
      {done ? "Copied" : children}
    </button>
  );
}

const EV_ICON: Record<Evidence, typeof Check> = {
  Tested: FlaskConical,
  Sourced: FileCheck2,
  Uncertain: CircleHelp,
  Estimate: Calculator,
};

/** Evidence label; click to see what it means, the exact quote, and the source page. */
export function EvidenceChip({ ev, src, quote }: { ev: Evidence; src?: string; quote?: string }) {
  const e = EVIDENCE[ev];
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const id = useId();
  const Icon = EV_ICON[ev];
  const safe = src && /^https:\/\//i.test(src) ? src : undefined;
  const color = TONE[e.tone][0];

  useEffect(() => {
    if (!open) return;
    const close = (x: Event) => {
      if (x instanceof KeyboardEvent ? x.key === "Escape" : !box.current?.contains(x.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <span className="ev" ref={box} style={vars({ "--c": color })}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={(x) => {
          x.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        <Icon size={12} style={{ color }} aria-hidden="true" />
        {e.label}
      </button>
      {open && (
        <span className="pop" id={id} role="dialog" aria-label={`Evidence: ${e.label}`}>
          <span className="row" style={{ gap: 6 }}>
            <Icon size={14} style={{ color }} aria-hidden="true" />
            <b>{e.label}</b>
          </span>
          <span className="t2" style={{ display: "block", marginTop: 4 }}>{e.meaning}</span>
          {quote && <blockquote>“{quote}”</blockquote>}
          {safe && (
            <a className="src" href={safe} target="_blank" rel="noopener noreferrer" style={{ marginTop: quote ? 0 : 8 }}>
              <ExternalLink size={12} aria-hidden="true" />
              {host(safe)}
              <span className="sr"> (opens in a new tab)</span>
            </a>
          )}
        </span>
      )}
    </span>
  );
}

/** Copies the current page's address. */
export function CopyLinkButton() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        if (await copyText(window.location.href.split("#")[0])) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }
      }}
    >
      {done ? <Check size={14} /> : <Link2 size={14} />}
      {done ? "Link copied" : "Copy link"}
    </button>
  );
}

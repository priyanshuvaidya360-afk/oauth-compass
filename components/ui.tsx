// Small display pieces shared by the pages: tags, evidence marks, difficulty bar, tables.
export { Logo } from "./Logo";
import type { CSSProperties, ReactNode } from "react";
import { DIFFICULTY, EVIDENCE, TONE, type Tone } from "@/lib/labels";
import type { Evidence, Guide } from "@/lib/schema";

const vars = (v: Record<string, string>) => v as CSSProperties;

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  const [c, cb] = TONE[tone];
  return <span className="tag" style={vars({ "--c": c, "--cb": cb })}>{children}</span>;
}

/** Coloured dot + where a claim came from. Links to the source when there is one. */
export function EvidenceMark({ ev, src }: { ev: Evidence; src?: string }) {
  const e = EVIDENCE[ev];
  const safe = src && /^https:\/\//i.test(src) ? src : undefined;
  return (
    <span className="mark" style={vars({ "--c": TONE[e.tone][0] })}>
      {safe ? (
        <a href={safe} target="_blank" rel="noopener noreferrer">
          {e.label} ↗<span className="sr"> (opens in a new tab)</span>
        </a>
      ) : (
        e.label
      )}
    </span>
  );
}

export function DifficultyBar({ difficulty }: { difficulty: Guide["difficulty"] }) {
  const d = DIFFICULTY[difficulty];
  return (
    <span className="diff" role="img" aria-label={`${d.level} of 3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= d.level ? "on" : undefined} style={vars({ "--c": TONE[d.tone][0] })} />
      ))}
    </span>
  );
}

/** Table that turns into labelled stacked rows on phones. */
export function DataTable({ cols, rows }: { cols: string[]; rows: ReactNode[][] }) {
  return (
    <div className="tw">
      <table className="tbl">
        <thead>
          <tr>{cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j} data-l={cols[j]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

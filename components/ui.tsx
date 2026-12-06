// Small display pieces shared by the pages (server-safe). Interactive pieces live in interactive.tsx.
export { Logo } from "./Logo";
import type { CSSProperties, ReactNode } from "react";
import { DIFFICULTY, TONE, type Tone } from "@/lib/labels";
import type { Guide } from "@/lib/schema";

export const vars = (v: Record<string, string>) => v as CSSProperties;

/** Pill with a coloured dot. Status colour always comes with a word. */
export function Badge({ tone, children, dot = true, square }: { tone: Tone; children: ReactNode; dot?: boolean; square?: boolean }) {
  const [c, cb] = TONE[tone];
  return (
    <span className={square ? "badge sq" : "badge"} style={vars({ "--c": c, "--cb": cb })}>
      {dot && <span className="dot" />}
      {children}
    </span>
  );
}

export function Meter({ difficulty }: { difficulty: Guide["difficulty"] }) {
  const d = DIFFICULTY[difficulty];
  return (
    <span className="meter" role="img" aria-label={`${d.level} of 3`} style={vars({ "--c": TONE[d.tone][0] })}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= d.level ? "on" : undefined} />)}
    </span>
  );
}

export function DifficultyBadge({ difficulty, meter }: { difficulty: Guide["difficulty"]; meter?: boolean }) {
  return (
    <span className="row" style={{ gap: 8 }}>
      <Badge tone={DIFFICULTY[difficulty].tone}>{difficulty}</Badge>
      {meter && <Meter difficulty={difficulty} />}
    </span>
  );
}

/** Table that turns into labelled stacked rows on phones. */
export function DataTable({ cols, rows, widths }: { cols: string[]; rows: ReactNode[][]; widths?: (string | undefined)[] }) {
  return (
    <div className="tbl-wrap">
      <table className="dtable">
        <thead>
          <tr>{cols.map((c, i) => <th key={c} scope="col" style={widths?.[i] ? { width: widths[i] } : undefined}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => <td key={j} data-l={cols[j]}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SectionHead({ id, icon, title, count, end }: { id?: string; icon?: ReactNode; title: string; count?: ReactNode; end?: ReactNode }) {
  return (
    <div className="sec-h">
      {icon}
      <h2 id={id}>{title}</h2>
      {count !== undefined && <span className="ct">{count}</span>}
      {end && <span className="end">{end}</span>}
    </div>
  );
}

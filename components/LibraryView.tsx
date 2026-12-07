"use client";
// Library: stat cards that double as filters, search, source filter, sortable table, empty state.
// Filters are kept in the URL (?q=&d=&src=&sort=) so a filtered view can be shared.
import { ArrowDown, ArrowRight, ArrowUp, Search, SearchX, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Guide } from "@/lib/schema";
import { Badge, DifficultyBadge, Logo, vars } from "./ui";

export type LibRow = Pick<Guide, "id" | "name" | "website" | "icon" | "category" | "difficulty" | "generated" | "checkedAt"> & {
  effort: string;
  wait: string;
  waitRank: number;
  effortRank: number;
  required: number;
  maybe: number;
  /** A person's spot-check verdict on an agent guide, if any. */
  spot?: "agrees" | "partly" | "disagrees";
};

type Diff = "all" | Guide["difficulty"];
type Src = "all" | "checked" | "ai";
type SortKey = "name" | "difficulty" | "effort" | "wait" | "approvals";
const RANK = { Easy: 1, Moderate: 2, Hard: 3 } as const;
const DIFFS: Guide["difficulty"][] = ["Easy", "Moderate", "Hard"];
const TONE_VAR = { Easy: "var(--grn)", Moderate: "var(--amb)", Hard: "var(--red)" } as const;

export type MissingApp = { name: string; website: string };

export function LibraryView({ rows, target, missing }: { rows: LibRow[]; target: number; missing: MissingApp[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [d, setD] = useState<Diff>("all");
  const [src, setSrc] = useState<Src>("all");
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "difficulty", asc: true });
  const [ready, setReady] = useState(false);
  const filterRef = useRef<HTMLInputElement>(null);

  // Read filters from the URL once, then keep the URL in step.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQ(p.get("q") ?? "");
    const dd = p.get("d");
    if (dd && DIFFS.some((x) => x.toLowerCase() === dd)) setD(DIFFS.find((x) => x.toLowerCase() === dd)!);
    const s = p.get("src");
    if (s === "checked" || s === "ai") setSrc(s);
    const so = p.get("sort") as SortKey | null;
    if (so && ["name", "difficulty", "effort", "wait", "approvals"].includes(so)) setSort({ key: so, asc: p.get("dir") !== "desc" });
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (d !== "all") p.set("d", d.toLowerCase());
    if (src !== "all") p.set("src", src);
    if (sort.key !== "difficulty" || !sort.asc) { p.set("sort", sort.key); if (!sort.asc) p.set("dir", "desc"); }
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [q, d, src, sort, ready]);

  // "/" focuses the filter box.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/input|textarea|select/i.test(t.tagName)) {
        e.preventDefault();
        filterRef.current?.focus();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const query = q.trim().toLowerCase();
  const shown = rows
    .filter((g) => !query || `${g.name} ${g.website} ${g.category}`.toLowerCase().includes(query))
    .filter((g) => d === "all" || g.difficulty === d)
    .filter((g) => src === "all" || (src === "ai" ? g.generated : !g.generated))
    .sort((a, b) => {
      const by: Record<SortKey, number> = {
        name: a.name.localeCompare(b.name),
        difficulty: RANK[a.difficulty] - RANK[b.difficulty],
        effort: cmp(a.effortRank, b.effortRank),
        wait: cmp(a.waitRank, b.waitRank),
        approvals: a.required - b.required || a.maybe - b.maybe,
      };
      const r = by[sort.key] || a.name.localeCompare(b.name);
      return sort.asc ? r : -r;
    });

  const count = (x: Guide["difficulty"]) => rows.filter((g) => g.difficulty === x).length;
  const longest = [...rows].filter((r) => Number.isFinite(r.waitRank)).sort((a, b) => b.waitRank - a.waitRank)[0];

  const th = (key: SortKey, label: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.asc ? "ascending" : "descending") : undefined}>
      <button data-on={sort.key === key} onClick={() => setSort((s) => ({ key, asc: s.key === key ? !s.asc : true }))}>
        {label}
        {sort.key === key && (sort.asc ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
      </button>
    </th>
  );

  return (
    <>
      <div className="stats">
        <button className="stat" aria-pressed={d === "all"} onClick={() => setD("all")}>
          <span className="label">All guides</span>
          <span className="v">{rows.length}</span>
          <span className="xs t2">{target - missing.length} of {target} target apps covered</span>
          <span className="prog" aria-hidden="true"><i style={{ width: `${((target - missing.length) / target) * 100}%` }} /></span>
        </button>
        {DIFFS.map((x) => (
          <button key={x} className="stat" aria-pressed={d === x} style={vars({ "--c": TONE_VAR[x] })} onClick={() => setD(d === x ? "all" : x)}>
            <span className="label row" style={{ gap: 6 }}><span className="dot" style={vars({ "--c": TONE_VAR[x] })} />{x}</span>
            <span className="v">{count(x)}</span>
          </button>
        ))}
        <div className="stat">
          <span className="label">Longest provider wait</span>
          <span className="v txt">{longest ? longest.name : "—"}</span>
          <span className="xs t2">{longest?.wait ?? "No published waits"}</span>
        </div>
      </div>

      <div className="toolbar">
        <label className="search">
          <Search size={14} />
          <span className="sr">Filter guides</span>
          <input
            ref={filterRef}
            className="input"
            type="search"
            placeholder="Filter by app, domain or category"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {!q && <kbd>/</kbd>}
        </label>
        <div className="seg" role="group" aria-label="Difficulty">
          {(["all", ...DIFFS] as Diff[]).map((x) => (
            <button key={x} aria-pressed={d === x} onClick={() => setD(x)}>{x === "all" ? "All" : x}</button>
          ))}
        </div>
        <label className="row">
          <span className="sr">Source</span>
          <select className="select" value={src} onChange={(e) => setSrc(e.target.value as Src)}>
            <option value="all">All sources</option>
            <option value="checked">Hand-checked</option>
            <option value="ai">AI-generated</option>
          </select>
        </label>
        <span className="grow" />
        <span className="sm t3">{shown.length} of {rows.length}</span>
      </div>

      {shown.length > 0 ? (
        <div className="tbl-wrap">
          <table className="lib">
            <thead>
              <tr>
                {th("name", "App")}
                <th scope="col">Category</th>
                {th("difficulty", "Difficulty")}
                {th("effort", "Your effort")}
                {th("wait", "Provider wait")}
                {th("approvals", "Approvals")}
                <th scope="col">Source</th>
                <th scope="col"><span className="sr">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((g) => (
                <tr
                  key={g.id}
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("a")) router.push(`/guide/${g.id}`);
                  }}
                >
                  <td>
                    <span className="app-cell">
                      <Logo name={g.name} icon={g.icon} size={30} />
                      <span>
                        <Link href={`/guide/${g.id}`}>{g.name}</Link>
                        <span className="d">{g.website}</span>
                      </span>
                    </span>
                  </td>
                  <td data-l="Category" className="t2 hide-m">{g.category}</td>
                  <td data-l="Difficulty"><DifficultyBadge difficulty={g.difficulty} meter /></td>
                  <td data-l="Your effort" className="num">{g.effort}</td>
                  <td data-l="Provider wait" className="t2">{g.wait}</td>
                  <td data-l="Approvals" className="num">
                    {g.required > 0 ? <b>{g.required} required</b> : <span className="t2">None required</span>}
                    {g.maybe > 0 && <span className="t3"> · {g.maybe} may</span>}
                  </td>
                  <td data-l="Source">
                    {g.generated ? <Badge tone="amb" square>AI · unverified</Badge> : <Badge tone="grn" square>Hand-checked</Badge>}
                    <span className="xs t3" style={{ display: "block", marginTop: 2 }}>
                      {g.checkedAt}
                      {g.spot && ` · spot-check: ${g.spot === "agrees" ? "agrees" : g.spot === "partly" ? "partly agrees" : "disagrees"}`}
                    </span>
                  </td>
                  <td className="hide-m" style={{ width: 32 }}><ArrowRight size={15} className="go" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty">
          <span className="ic"><SearchX size={18} /></span>
          <h2>{q ? `No guide for “${q}” yet` : "No guides match these filters"}</h2>
          <p className="t2 sm">The research agent can read the official docs and write one in 1–3 minutes.</p>
          <div className="row" style={{ marginTop: 8 }}>
            {q && (
              <Link className="btn acc" href={`/generate?${new URLSearchParams({ name: q.trim() })}`}>
                <Sparkles size={14} /> Research “{q.trim()}”
              </Link>
            )}
            <button className="btn" onClick={() => { setQ(""); setD("all"); setSrc("all"); }}>Clear filters</button>
          </div>
        </div>
      )}

      {missing.length > 0 && (
        <section className="sec" aria-labelledby="todo-h">
          <div className="sec-h">
            <h2 id="todo-h">Not covered yet</h2>
            <span className="sm t3">{missing.length} of the {target} target apps · click one to research it now</span>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            {missing.map((a) => (
              <Link key={a.name} className="chip row" style={{ gap: 4 }} href={`/generate?${new URLSearchParams({ name: a.name, url: a.website })}`}>
                <Sparkles size={11} /> {a.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const cmp = (a: number, b: number) => (a === b ? 0 : a === Number.POSITIVE_INFINITY ? 1 : b === Number.POSITIVE_INFINITY ? -1 : a - b);

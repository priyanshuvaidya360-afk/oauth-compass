"use client";
// App frame: sidebar, top bar with breadcrumbs, ⌘K command palette, theme toggle, mobile menu.
import {
  ArrowRight, BookOpen, ChevronRight, Compass, CornerDownLeft, History, LibraryBig, Menu, Moon,
  Plus, Search, ShieldCheck, Sparkles, Sun, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Guide } from "@/lib/schema";
import { DifficultyBadge, Logo } from "./ui";

export type GuideIndex = Pick<Guide, "id" | "name" | "website" | "icon" | "difficulty" | "generated">;
type Recent = { id: string; name: string; icon?: string };

const RECENT_KEY = "oc.recent";
export function rememberRun(r: Recent) {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as Recent[];
    const next = [r, ...list.filter((x) => x.id !== r.id)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("oc-recent"));
  } catch {}
}

export function AppShell({ guides, ai, children }: { guides: GuideIndex[]; ai: string; children: ReactNode }) {
  const path = usePathname();
  // The mobile menu closes itself on navigation: it is open only on the page where it was opened.
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const menu = menuAt === path;
  const setMenu = (open: boolean) => setMenuAt(open ? path : null);
  const [pal, setPal] = useState(false);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPal((p) => !p);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  return (
    <div className="shell">
      <Sidebar guides={guides} ai={ai} open={menu} />
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <div className="main">
        <header className="top">
          <button className="icon-btn menu-btn" aria-label="Open menu" onClick={() => setMenu(true)}>
            <Menu size={18} />
          </button>
          <Crumbs path={path} guides={guides} />
          <span className="grow" />
          <button className="search-btn" onClick={() => setPal(true)} aria-label="Search guides and commands">
            <Search size={14} />
            <span className="lbl">Search guides…</span>
            <kbd>⌘K</kbd>
          </button>
          <ThemeToggle />
        </header>
        <main className="content" id="main">{children}</main>
      </div>
      {pal && <Palette guides={guides} onClose={() => setPal(false)} />}
    </div>
  );
}

function Sidebar({ guides, ai, open }: { guides: GuideIndex[]; ai: string; open: boolean }) {
  const path = usePathname();
  const [recent, setRecent] = useState<Recent[]>([]);
  useEffect(() => {
    const load = () => {
      try {
        setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"));
      } catch {}
    };
    load();
    window.addEventListener("oc-recent", load);
    return () => window.removeEventListener("oc-recent", load);
  }, []);
  const cur = (on: boolean) => (on ? "page" : undefined);

  return (
    <aside className="side" data-open={open} aria-label="Primary">
      <Link className="brand" href="/">
        <span className="mk"><Compass size={15} strokeWidth={2.2} /></span>
        OAuth Compass
      </Link>
      <Link className="btn acc full" href="/generate">
        <Plus size={15} /> New guide
      </Link>
      <nav className="nav" aria-label="Main">
        <Link className="nv" href="/" aria-current={cur(path === "/" || path.startsWith("/guide/"))}>
          <LibraryBig size={16} /> Library <span className="ct">{guides.length}</span>
        </Link>
        <Link className="nv" href="/generate" aria-current={cur(path === "/generate")}>
          <Sparkles size={16} /> Research agent
        </Link>
        <Link className="nv" href="/method" aria-current={cur(path === "/method")}>
          <ShieldCheck size={16} /> How it’s checked
        </Link>
        {recent.length > 0 && (
          <>
            <div className="grp label">Recent runs</div>
            {recent.map((r) => (
              <Link key={r.id} className="nv" href={`/guide/${r.id}`} aria-current={cur(path === `/guide/${r.id}`)}>
                <History size={16} /> <span className="nm-t">{r.name}</span>
              </Link>
            ))}
          </>
        )}
      </nav>
      <div className="side-foot">
        <span className="status" title="The AI provider the research agent is using">
          <span className="dot live" /> Agent online · {ai}
        </span>
        <span className="status">
          <BookOpen size={12} /> Free tiers only · v0.4
        </span>
      </div>
    </aside>
  );
}

function Crumbs({ path, guides }: { path: string; guides: GuideIndex[] }) {
  const parts: { label: string; href?: string }[] = [];
  if (path === "/") parts.push({ label: "Library" });
  else if (path.startsWith("/guide/")) {
    const id = decodeURIComponent(path.split("/")[2] ?? "");
    parts.push({ label: "Library", href: "/" }, { label: guides.find((g) => g.id === id)?.name ?? id });
  } else if (path === "/generate") parts.push({ label: "Research agent" });
  else if (path === "/method") parts.push({ label: "How it’s checked" });
  else parts.push({ label: "Not found" });

  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {parts.map((p, i) => (
        <span key={i} className="row" style={{ gap: 6 }}>
          {i > 0 && <ChevronRight size={13} />}
          {p.href ? <Link href={p.href}>{p.label}</Link> : <span aria-current="page">{p.label}</span>}
        </span>
      ))}
    </nav>
  );
}

const themeEvt = "oc-theme";
const subscribeTheme = (cb: () => void) => {
  window.addEventListener(themeEvt, cb);
  return () => window.removeEventListener(themeEvt, cb);
};

function ThemeToggle() {
  const light = useSyncExternalStore(subscribeTheme, () => document.documentElement.dataset.theme === "light", () => false);
  return (
    <button
      className="icon-btn"
      aria-label={light ? "Switch to dark theme" : "Switch to light theme"}
      title={light ? "Dark theme" : "Light theme"}
      onClick={() => {
        const next = !light;
        if (next) document.documentElement.dataset.theme = "light";
        else delete document.documentElement.dataset.theme;
        try {
          localStorage.setItem("oc.theme", next ? "light" : "dark");
        } catch {}
        window.dispatchEvent(new Event(themeEvt));
      }}
    >
      {light ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}

type Item = { key: string; group: string; label: ReactNode; icon: ReactNode; end?: ReactNode; run: () => void };

function Palette({ guides, onClose }: { guides: GuideIndex[]; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const go = useCallback((href: string) => { onClose(); router.push(href); }, [onClose, router]);

  const items = useMemo<Item[]>(() => {
    const query = q.trim().toLowerCase();
    const hits = guides.filter((g) => !query || `${g.name} ${g.website}`.toLowerCase().includes(query)).slice(0, 8);
    const list: Item[] = hits.map((g) => ({
      key: g.id,
      group: "Guides",
      label: <>{g.name} <span className="t3 mono xs">{g.website}</span></>,
      icon: <Logo name={g.name} icon={g.icon} size={20} />,
      end: <DifficultyBadge difficulty={g.difficulty} />,
      run: () => go(`/guide/${g.id}`),
    }));
    if (query) {
      list.push({
        key: "gen",
        group: "Agent",
        label: <>Research “{q.trim()}” with the agent</>,
        icon: <Sparkles size={16} />,
        run: () => go(`/generate?${new URLSearchParams({ name: q.trim() })}`),
      });
    }
    const pages: Item[] = [
      { key: "lib", group: "Go to", label: "Library", icon: <LibraryBig size={16} />, run: () => go("/") },
      { key: "new", group: "Go to", label: "New guide", icon: <Plus size={16} />, run: () => go("/generate") },
      { key: "how", group: "Go to", label: "How guides are checked", icon: <ShieldCheck size={16} />, run: () => go("/method") },
    ];
    return [...list, ...pages.filter((p) => !query || String(p.label).toLowerCase().includes(query))];
  }, [q, guides, go]);

  useEffect(() => input.current?.focus(), []);

  let lastGroup = "";
  return (
    <div className="pal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="Search">
        <div className="pal-in">
          <Search size={16} className="t3" />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            placeholder="Search guides, or type an app to research…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="pal-list"
            aria-activedescendant={items[sel] ? `pi-${items[sel].key}` : undefined}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, items.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
              else if (e.key === "Enter") items[sel]?.run();
            }}
          />
          <button className="icon-btn" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="pal-list" id="pal-list" role="listbox">
          {items.map((it, i) => {
            const head = it.group !== lastGroup ? <div className="pal-grp label">{it.group}</div> : null;
            lastGroup = it.group;
            return (
              <div key={it.key}>
                {head}
                <button
                  id={`pi-${it.key}`}
                  role="option"
                  aria-selected={i === sel}
                  className="pal-it"
                  onMouseMove={() => setSel(i)}
                  onClick={it.run}
                >
                  {it.icon}
                  <span>{it.label}</span>
                  <span className="end">{it.end ?? (i === sel ? <ArrowRight size={14} className="t3" /> : null)}</span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="pal-foot">
          <span className="row" style={{ gap: 4 }}><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span className="row" style={{ gap: 4 }}><kbd><CornerDownLeft size={10} /></kbd> open</span>
          <span className="row" style={{ gap: 4 }}><kbd>esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

"use client";
// Left sidebar (top bar on phones): brand, Generate button, Library link, method link.
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Sidebar() {
  const path = usePathname();
  const here = (p: string) => (path === p ? "page" : undefined);
  const inLibrary = path === "/" || path.startsWith("/guide/");

  return (
    <aside className="side" aria-label="Primary">
      <Link className="brand" href="/">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2 5-5 2 2-5z" />
        </svg>
        OAuth Compass
      </Link>
      <nav aria-label="Main" style={{ display: "contents" }}>
        <Link className="cta" href="/generate" aria-current={here("/generate")}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Generate a guide
        </Link>
        <Link className="nv" href="/" aria-current={inLibrary ? "page" : undefined}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 4h6v16H4zM14 4l6 1.5-3.5 15L11 19z" />
          </svg>
          Library
        </Link>
      </nav>
      <div className="foot">
        <Link href="/method" aria-current={here("/method")}>How guides are checked</Link>
      </div>
    </aside>
  );
}

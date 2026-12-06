"use client";
// Brand logo from the Simple Icons font. The app's initials show until the icon has
// actually drawn — some brands (e.g. Slack) aren't in the font, and the font loads from a CDN.
import { useEffect, useRef, useState, type CSSProperties } from "react";

const initials = (name: string) => {
  const w = name.trim().split(/\s+/);
  return ((w[0]?.[0] ?? "?") + (w[1]?.[0] ?? w[0]?.[1] ?? "")).toUpperCase();
};

export function Logo({ name, icon, size = 32 }: { name: string; icon?: string; size?: number }) {
  const ref = useRef<HTMLElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (!icon) return;
    const check = () => {
      if ((ref.current?.getBoundingClientRect().width ?? 0) > 1) setDrawn(true);
    };
    check();
    document.fonts?.ready.then(check);
    document.fonts?.addEventListener("loadingdone", check);
    const t = setTimeout(check, 2000);
    return () => {
      document.fonts?.removeEventListener("loadingdone", check);
      clearTimeout(t);
    };
  }, [icon]);

  return (
    <span className={drawn ? "lg ok" : "lg"} style={{ "--s": `${size}px` } as CSSProperties} aria-hidden="true">
      {icon && <i ref={ref} className={`si si-${icon} si--color`} />}
      <span className="mn">{initials(name)}</span>
    </span>
  );
}

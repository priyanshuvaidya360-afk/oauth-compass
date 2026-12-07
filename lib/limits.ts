// Daily limits on new guides (SPEC.md M5), so visitors can't use up the free AI and search quotas.
// Counted per visitor (a one-way hash of their IP address, never the address itself) and in total,
// per UTC day, in Supabase Storage. Reusing a saved guide doesn't count, only a new research run.
// On by default when deployed on Vercel; LIMITS=on/off overrides. Server-only.
import { createHash } from "node:crypto";
import { getJson, onlineConfigured, putJson } from "./online";

const num = (v: string | undefined, d: number) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
export const PER_VISITOR = () => num(process.env.DAILY_LIMIT_PER_VISITOR, 3);
export const TOTAL = () => num(process.env.DAILY_LIMIT_TOTAL, 25);

const enabled = () => {
  const v = process.env.LIMITS?.trim().toLowerCase();
  if (v === "off") return false;
  return onlineConfigured() && (v === "on" || Boolean(process.env.VERCEL));
};

/** The visitor's IP from the proxy headers, hashed with a server secret so it can't be reversed. */
export function visitorId(req: Request): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${process.env.SUPABASE_SECRET_KEY ?? ""}:${ip}`).digest("hex").slice(0, 24);
}

type Count = { n: number };

/**
 * Take one generation from today's allowance. Returns null if allowed, or a message saying why not.
 * (Two requests at the same moment may both pass; that's fine for a soft limit.)
 */
export async function takeGeneration(req: Request): Promise<string | null> {
  if (!enabled()) return null;
  const day = new Date().toISOString().slice(0, 10);
  const who = visitorId(req);
  try {
    const [mine, all] = await Promise.all([getJson<Count>(`limits/${day}/${who}.json`), getJson<Count>(`limits/${day}/total.json`)]);
    if ((all?.n ?? 0) >= TOTAL()) {
      return `The site has made its ${TOTAL()} new guides for today (free AI limits). Browse the library, or try again tomorrow.`;
    }
    if ((mine?.n ?? 0) >= PER_VISITOR()) {
      return `You've made ${PER_VISITOR()} new guides today, the daily limit per visitor on this free demo. Saved guides still open instantly; try again tomorrow.`;
    }
    await Promise.all([putJson(`limits/${day}/${who}.json`, { n: (mine?.n ?? 0) + 1 }), putJson(`limits/${day}/total.json`, { n: (all?.n ?? 0) + 1 })]);
    return null;
  } catch (err) {
    // If the counter can't be read, let the request through rather than block the demo.
    console.warn(`Limit check skipped: ${(err as Error).message}`);
    return null;
  }
}

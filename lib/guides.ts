// Load guides (server only): the files in data/guides/ that ship with the site, plus the
// agent-written guides saved online when deployed (lib/online.ts).
// Both are cached and tagged "guides"; when the agent saves a new guide the generate route
// calls revalidateTag("guides") so the Library picks it up. Online guides are also re-read at
// least every minute, because on Vercel each server instance keeps its own cache.
import { readdirSync, statSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { getJson, listNames, onlineConfigured } from "./online";
import { Guide } from "./schema";
import { GUIDES_DIR } from "./store";

const RANK = { Easy: 1, Moderate: 2, Hard: 3 } as const;

function check(raw: unknown, label: string): Guide | null {
  const parsed = Guide.safeParse(raw);
  if (parsed.success) return parsed.data;
  console.warn(`Skipping ${label}: ${parsed.error.issues[0]?.message}`);
  return null;
}

/**
 * Locally, npm run batch / agent add or delete files behind the server's back. The folder's
 * file names and change times become part of the cache key, so any change is picked up on the
 * next request. Deployed, the files never change, so the key is constant.
 * (A short cacheLife would do it too, but makes every page that lists guides un-prerenderable.)
 */
function folderStamp(): string {
  if (process.env.NODE_ENV !== "development") return "";
  try {
    return readdirSync(GUIDES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => `${f}:${statSync(path.join(GUIDES_DIR, f)).mtimeMs}`)
      .join("|");
  } catch {
    return "";
  }
}

/** Guides in data/guides/*.json. Files that fail the schema are skipped with a warning. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- only used as part of the cache key
async function fileGuides(_stamp: string): Promise<Guide[]> {
  "use cache";
  cacheLife("max");
  cacheTag("guides");
  const files = (await readdir(GUIDES_DIR)).filter((f) => f.endsWith(".json"));
  const out: Guide[] = [];
  for (const file of files) {
    try {
      const g = check(JSON.parse(await readFile(path.join(GUIDES_DIR, file), "utf8")), file);
      if (g) out.push(g);
    } catch (err) {
      console.warn(`Skipping ${file}: ${(err as Error).message}`);
    }
  }
  return out;
}

/** Agent-written guides saved online. Empty when Supabase isn't configured or can't be reached. */
async function onlineGuides(): Promise<Guide[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("guides");
  if (!onlineConfigured()) return [];
  try {
    const names = (await listNames("guides")).filter((n) => n.endsWith(".json"));
    const raws = await Promise.all(names.map((n) => getJson(`guides/${n}`).catch(() => null)));
    return raws.map((r, i) => (r ? check(r, `online ${names[i]}`) : null)).filter((g): g is Guide => g !== null);
  } catch (err) {
    console.warn(`Online guides unavailable: ${(err as Error).message}`);
    return [];
  }
}

/** All valid guides, easiest first. An online copy replaces a file with the same id. */
export async function listGuides(): Promise<Guide[]> {
  const [files, online] = await Promise.all([fileGuides(folderStamp()), onlineGuides()]);
  const byId = new Map(files.map((g) => [g.id, g]));
  for (const g of online) {
    const file = byId.get(g.id);
    // Never replace a guide a person has checked (by hand, or spot-checked) with an unreviewed re-run.
    if (file && (file.generated === false || (file.spotCheck && !g.spotCheck))) continue;
    byId.set(g.id, g);
  }
  return [...byId.values()].sort((a, b) => RANK[a.difficulty] - RANK[b.difficulty] || a.name.localeCompare(b.name));
}

/** One guide saved online, read directly (for a guide generated moments ago). */
async function onlineGuide(id: string): Promise<Guide | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("guides");
  if (!onlineConfigured() || !/^[a-z0-9-]{1,48}$/.test(id)) return null;
  try {
    const raw = await getJson(`guides/${id}.json`);
    return raw ? check(raw, `online ${id}`) : null;
  } catch {
    return null;
  }
}

export async function getGuide(id: string): Promise<Guide | null> {
  return (await listGuides()).find((g) => g.id === id) ?? (await onlineGuide(id));
}

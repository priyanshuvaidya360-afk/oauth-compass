// Load guides from data/guides/*.json (server only).
// Results are cached and tagged "guides"; when the agent saves a new guide (M3)
// it calls updateTag("guides") so the Library picks it up.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cacheTag } from "next/cache";
import { Guide } from "./schema";
import { GUIDES_DIR } from "./store";

const DIR = GUIDES_DIR;
const RANK = { Easy: 1, Moderate: 2, Hard: 3 } as const;

/** All valid guides, easiest first. Files that fail the schema are skipped with a warning. */
export async function listGuides(): Promise<Guide[]> {
  "use cache";
  cacheTag("guides");

  const files = (await readdir(DIR)).filter((f) => f.endsWith(".json"));
  const guides: Guide[] = [];
  for (const file of files) {
    try {
      const parsed = Guide.safeParse(JSON.parse(await readFile(path.join(DIR, file), "utf8")));
      if (parsed.success) guides.push(parsed.data);
      else console.warn(`Skipping ${file}: ${parsed.error.issues[0]?.message}`);
    } catch (err) {
      console.warn(`Skipping ${file}: ${(err as Error).message}`);
    }
  }
  return guides.sort(
    (a, b) => RANK[a.difficulty] - RANK[b.difficulty] || a.name.localeCompare(b.name),
  );
}

export async function getGuide(id: string): Promise<Guide | null> {
  return (await listGuides()).find((g) => g.id === id) ?? null;
}

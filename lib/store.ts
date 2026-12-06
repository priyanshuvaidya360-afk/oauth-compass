// Save guides as JSON files in data/guides/ (no Next.js imports, so scripts can use it too).
// M5 swaps this for the hosted database.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Guide } from "./schema";

export const GUIDES_DIR = path.join(process.cwd(), "data", "guides");

export async function saveGuide(guide: Guide): Promise<string> {
  const valid = Guide.parse(guide);
  await mkdir(GUIDES_DIR, { recursive: true });
  const file = path.join(GUIDES_DIR, `${valid.id}.json`);
  await writeFile(file, JSON.stringify(valid, null, 2) + "\n");
  return file;
}

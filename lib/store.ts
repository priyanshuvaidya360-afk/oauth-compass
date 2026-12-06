// Save guides as JSON files in data/guides/ (no Next.js imports, so scripts can use it too).
// M5 swaps this for the hosted database.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Guide } from "./schema";

export const GUIDES_DIR = path.join(process.cwd(), "data", "guides");

/** True if a hand-checked (not agent-written) guide is saved under this id. */
async function isHandChecked(id: string): Promise<boolean> {
  try {
    const old = JSON.parse(await readFile(path.join(GUIDES_DIR, `${id}.json`), "utf8")) as { generated?: boolean };
    return old.generated === false;
  } catch {
    return false;
  }
}

/**
 * Save a guide. An agent-written guide never overwrites a hand-checked one:
 * it is saved beside it as "<id>-agent".
 */
export async function saveGuide(guide: Guide): Promise<{ id: string; file: string }> {
  const valid = Guide.parse(guide);
  if (valid.generated && (await isHandChecked(valid.id))) valid.id = `${valid.id}-agent`.slice(0, 48);
  await mkdir(GUIDES_DIR, { recursive: true });
  const file = path.join(GUIDES_DIR, `${valid.id}.json`);
  await writeFile(file, JSON.stringify(valid, null, 2) + "\n");
  return { id: valid.id, file };
}

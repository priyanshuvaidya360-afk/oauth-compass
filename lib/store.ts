// Save guides: as JSON files in data/guides/ locally, or online (Supabase Storage) when deployed.
// No Next.js imports, so scripts can use it too.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { TARGET_APPS, covers } from "./apps";
import { putJson, saveOnline } from "./online";
import { Guide } from "./schema";

export const GUIDES_DIR = path.join(process.cwd(), "data", "guides");

/** True if a hand-checked (not agent-written) guide ships with the site under this id. */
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
  // For an app on the list of 100, the list's category and logo are more consistent than the agent's guesses.
  const listed = valid.generated ? TARGET_APPS.find((a) => covers(valid, a)) : undefined;
  if (listed) {
    valid.category = listed.category;
    valid.icon = listed.icon ?? valid.icon;
  }
  if (valid.generated && (await isHandChecked(valid.id))) valid.id = `${valid.id}-agent`.slice(0, 48);
  if (saveOnline()) {
    await putJson(`guides/${valid.id}.json`, valid);
    return { id: valid.id, file: `online: guides/${valid.id}.json` };
  }
  await mkdir(GUIDES_DIR, { recursive: true });
  const file = path.join(GUIDES_DIR, `${valid.id}.json`);
  await writeFile(file, JSON.stringify(valid, null, 2) + "\n");
  return { id: valid.id, file };
}

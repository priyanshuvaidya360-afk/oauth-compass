// The 100 apps the library aims to cover (data/apps.json), and which ones have a guide.
// No Next.js imports, so the batch script can use it too.
import apps from "../data/apps.json";
import { slugify } from "./slug";

export type TargetApp = { name: string; website: string; category: string; icon?: string };

export const TARGET_APPS: TargetApp[] = apps;

const host = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");

/** True if this guide (by id or website) covers the target app. */
export function covers(g: { id: string; website: string; name: string }, app: TargetApp): boolean {
  const id = slugify(app.name);
  return g.id === id || g.id === `${id}-agent` || slugify(g.name) === id || host(g.website) === host(app.website);
}

/** Each target app with the id of the guide that covers it, if any. */
export function coverage(guides: { id: string; website: string; name: string; generated?: boolean }[]) {
  return TARGET_APPS.map((app) => {
    const matches = guides.filter((g) => covers(g, app));
    // Prefer a hand-checked guide over an agent one.
    const g = matches.find((x) => !x.generated) ?? matches[0];
    return { ...app, guideId: g?.id };
  });
}

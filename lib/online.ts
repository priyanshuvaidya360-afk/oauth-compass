// Online storage for the deployed site (SPEC.md M5): Supabase Storage, free tier.
// A private bucket holds one JSON file per agent-written guide (guides/<id>.json) and small
// daily counters for the generation limits (limits/<date>/<who>.json). Storage needs no
// table setup, so the only configuration is SUPABASE_URL and SUPABASE_SECRET_KEY.
// Server-only: the secret key is never sent to the browser.
const BUCKET = "oauth-compass";

export const onlineConfigured = () => Boolean(process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SECRET_KEY?.trim());

/** Save guides online instead of to data/guides/: on Vercel (read-only disk), or with GUIDE_STORE=supabase. */
export const saveOnline = () =>
  onlineConfigured() && (process.env.GUIDE_STORE?.trim() === "supabase" || (Boolean(process.env.VERCEL) && process.env.GUIDE_STORE?.trim() !== "files"));

function api(path: string, init: RequestInit = {}) {
  const key = process.env.SUPABASE_SECRET_KEY!.trim();
  return fetch(`${process.env.SUPABASE_URL!.trim().replace(/\/+$/, "")}/storage/v1/${path}`, {
    ...init,
    cache: "no-store",
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...(init.headers ?? {}) },
  });
}

let bucketReady = false;
async function ensureBucket() {
  if (bucketReady) return;
  const res = await api("bucket", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  });
  // 400/409 "already exists" is fine.
  if (!res.ok && ![400, 409].includes(res.status)) throw new Error(`Supabase bucket setup failed (${res.status})`);
  bucketReady = true;
}

export async function putJson(path: string, data: unknown): Promise<void> {
  await ensureBucket();
  const res = await api(`object/${BUCKET}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-upsert": "true", "cache-control": "no-cache" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Saving online failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
}

export async function getJson<T = unknown>(path: string): Promise<T | null> {
  const res = await api(`object/authenticated/${BUCKET}/${path}`);
  if (res.status === 400 || res.status === 404) return null;
  if (!res.ok) throw new Error(`Reading online failed (${res.status})`);
  return (await res.json()) as T;
}

/** File names (not paths) in a folder, newest first. */
export async function listNames(folder: string): Promise<string[]> {
  const res = await api(`object/list/${BUCKET}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: folder, limit: 1000, sortBy: { column: "updated_at", order: "desc" } }),
  });
  if (res.status === 400 || res.status === 404) return [];
  if (!res.ok) throw new Error(`Listing online files failed (${res.status})`);
  return ((await res.json()) as { name: string; id: string | null }[]).filter((o) => o.id).map((o) => o.name);
}

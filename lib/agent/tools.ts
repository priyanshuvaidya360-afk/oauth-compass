// Firecrawl: Search, Map and Scrape (SPEC.md section 5). Code does all fetching; AI only thinks.
// Costs: Search 2 credits per 10 results, Map 1 credit per call, Scrape 1 credit per page.
// Free plan: 10 requests a minute per endpoint, 2 at a time.
// API: https://docs.firecrawl.dev/api-reference
const API = "https://api.firecrawl.dev/v2";
const PER_MINUTE = 10;

export type SearchHit = { url: string; title: string; content: string };
export type MapLink = { url: string; title: string; description: string };
export type Scraped = { url: string; title: string; markdown: string; status: number };

/** Remember when each endpoint was called, and wait if the last minute already had 10 calls. */
const recent: Record<string, number[]> = {};
async function slot(endpoint: string) {
  for (;;) {
    const now = Date.now();
    const list = (recent[endpoint] = (recent[endpoint] ?? []).filter((t) => now - t < 60_000));
    if (list.length < PER_MINUTE) {
      list.push(now);
      return;
    }
    await new Promise((r) => setTimeout(r, 60_000 - (now - list[0]) + 250));
  }
}

async function post<T>(endpoint: string, body: unknown, timeoutMs = 60_000): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await slot(endpoint);
    const res = await fetch(`${API}/${endpoint}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Rate-limited: wait (at most 30 s) and try once more.
    if (res.status === 429 && attempt === 0) {
      const wait = Math.min(30, Number(res.headers.get("retry-after")) || 15);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    const json = (await res.json().catch(() => ({}))) as T & { success?: boolean; error?: string };
    if (!res.ok || json.success === false) {
      const why =
        res.status === 402 ? "Out of Firecrawl credits for this month." :
        res.status === 429 ? "Firecrawl rate limit reached." :
        res.status === 401 ? "The Firecrawl key was rejected." :
        json.error ?? res.statusText;
      throw new Error(`Firecrawl ${endpoint} failed (${res.status}): ${why}`);
    }
    return json;
  }
}

const https = (u: unknown): u is string => typeof u === "string" && /^https:\/\//i.test(u);

/** Web search. Returns titles and snippets only (no page text). */
export async function search(query: string, max = 6): Promise<SearchHit[]> {
  const res = await post<{ data?: { web?: { url: string; title?: string; description?: string }[] } }>("search", {
    query,
    limit: max,
  });
  return (res.data?.web ?? [])
    .filter((r) => https(r.url))
    .map((r) => ({ url: r.url, title: r.title || r.url, content: r.description ?? "" }));
}

/** List the pages of one website. With `search`, the most relevant pages come first. */
export async function map(site: string, opts: { search?: string; limit?: number } = {}): Promise<MapLink[]> {
  const res = await post<{ links?: (string | { url: string; title?: string; description?: string })[] }>("map", {
    url: `https://${site}`,
    limit: opts.limit ?? 1000,
    ...(opts.search ? { search: opts.search } : {}),
  });
  return (res.links ?? [])
    .map((l) => (typeof l === "string" ? { url: l } : l))
    .filter((l) => https(l.url))
    .map((l) => ({ url: l.url, title: l.title ?? "", description: l.description ?? "" }));
}

/** Read one page as markdown (main content only, PDFs skipped to save credits). */
export async function scrape(url: string): Promise<Scraped> {
  const res = await post<{ data?: { markdown?: string; metadata?: { title?: string; statusCode?: number } } }>(
    "scrape",
    { url, formats: ["markdown"], onlyMainContent: true, parsers: [] },
    90_000,
  );
  return {
    url,
    title: res.data?.metadata?.title || url,
    markdown: res.data?.markdown ?? "",
    status: res.data?.metadata?.statusCode ?? 200,
  };
}

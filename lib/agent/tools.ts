// Web search (Firecrawl). Costs 2 credits per search (up to 10 results),
// plus 1 credit per page when `raw` asks Firecrawl to read each result.
// API: https://docs.firecrawl.dev/api-reference/endpoint/search
export type SearchHit = { url: string; title: string; content: string; raw: string };

type FirecrawlResponse = {
  success?: boolean;
  error?: string;
  data?: { web?: { url: string; title?: string; description?: string; markdown?: string | null }[] };
};

const ENDPOINT = "https://api.firecrawl.dev/v2/search";

/** Search the web. With `domains`, only those sites (and their subdomains) are searched. */
export async function search(query: string, opts: { domains?: string[]; max?: number; raw?: boolean } = {}) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      limit: opts.max ?? 4,
      ...(opts.domains?.length ? { includeDomains: opts.domains } : {}),
      // Reading each page returns its text as markdown. PDFs are skipped to save credits.
      ...(opts.raw ? { scrapeOptions: { formats: ["markdown"], onlyMainContent: true, parsers: [] } } : {}),
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const body = (await res.json().catch(() => ({}))) as FirecrawlResponse;
  if (!res.ok || body.success === false) {
    throw new Error(`Search failed (${res.status}): ${body.error ?? res.statusText}`);
  }
  return (body.data?.web ?? [])
    .filter((r) => /^https:\/\//i.test(r.url))
    .map<SearchHit>((r) => ({
      url: r.url,
      title: r.title || r.url,
      content: r.description ?? "",
      raw: r.markdown ?? "",
    }));
}

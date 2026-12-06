// Web search (Tavily, free tier). Each call costs one Tavily credit.
import { TavilySearch } from "@langchain/tavily";

export type SearchHit = { url: string; title: string; content: string; raw: string };

type TavilyResponse = {
  results?: { url: string; title?: string; content?: string; raw_content?: string | null }[];
  error?: unknown;
};

/** Search the web. With `domains`, only those sites (and their subdomains) are searched. */
export async function search(query: string, opts: { domains?: string[]; max?: number; raw?: boolean } = {}) {
  const tool = new TavilySearch({
    maxResults: opts.max ?? 4,
    includeRawContent: opts.raw ? "markdown" : false,
    searchDepth: "basic",
  });
  const res = (await tool.invoke({
    query,
    ...(opts.domains?.length ? { includeDomains: opts.domains } : {}),
  })) as TavilyResponse;
  if (res.error) throw new Error(`Search failed: ${String(res.error)}`);
  return (res.results ?? [])
    .filter((r) => /^https:\/\//i.test(r.url))
    .map<SearchHit>((r) => ({ url: r.url, title: r.title ?? r.url, content: r.content ?? "", raw: r.raw_content ?? "" }));
}

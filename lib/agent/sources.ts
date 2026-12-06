// Pages the agent read, and the code-based fact-check that matches quotes against them.

export type Page = {
  id: string; // "S1", "S2", … — how the model cites a page
  url: string;
  title: string;
  excerpt: string; // the relevant part shown to the model
  fullText: string; // everything we fetched, used to verify quotes
};

const KEYWORDS =
  /oauth|scope|consent|review|verif|approv|marketplace|publish|distribut|redirect|callback|client[ _-]?(id|secret)|authoriz|token|pkce|admin|install|permission|restricted|sensitive|security|rate limit|app (directory|store|listing)/i;

/** Keep the paragraphs most about OAuth setup and review, in page order, up to `max` characters. */
export function excerpt(text: string, max = 3500): string {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b.length > 30 && !/^!\[|^\[.*\]\(.*\)$/.test(b)); // drop image/link-only lines
  const scored = blocks.map((b, i) => ({ b, i, s: (b.match(new RegExp(KEYWORDS, "gi")) ?? []).length }));
  const picked: typeof scored = [];
  let size = 0;
  for (const x of [...scored].filter((x) => x.s > 0).sort((a, b) => b.s - a.s)) {
    if (size + x.b.length > max) continue;
    picked.push(x);
    size += x.b.length;
  }
  if (!picked.length) return text.slice(0, max);
  return picked
    .sort((a, b) => a.i - b.i)
    .map((x) => x.b)
    .join("\n\n");
}

/** Lowercase, drop markdown symbols and fancy punctuation, collapse spaces. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // markdown links → their text
    .replace(/[*_`#>|\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True if the quote really appears on the page. The model may shorten a quote with "…",
 * so each fragment (15+ characters) must appear in order.
 */
export function quoteOnPage(quote: string, page: Page): boolean {
  const q = normalize(quote);
  if (q.length < 15) return false;
  const text = normalize(page.fullText);
  const parts = q.split(/\s*(?:\.\.\.|…)\s*/).filter((p) => p.length >= 15);
  if (!parts.length) return false;
  let from = 0;
  for (const p of parts) {
    const at = text.indexOf(p, from);
    if (at < 0) return false;
    from = at + p.length;
  }
  return true;
}

export const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

/** "docs.slack.dev" → "slack.dev". Good enough for matching provider domains. */
export const baseDomain = (host: string) => host.split(".").slice(-2).join(".");

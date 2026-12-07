// The guides shown in the Library: a small, varied set (hand-checked and AI-researched, Easy to Hard).
// Every other guide, including ones visitors research with the agent, still opens at /guide/<id>,
// so links that were shared keep working.
export const FEATURED = [
  // Hand-checked
  "github",
  "slack",
  "notion",
  "webflow",
  "google-drive",
  // AI-researched
  "linear",
  "stripe",
  "hubspot",
  "zoom",
  "salesforce",
] as const;

const order = new Map<string, number>(FEATURED.map((id, i) => [id, i]));

/** Only the featured guides, in the order above. */
export function featured<T extends { id: string }>(guides: T[]): T[] {
  return guides.filter((g) => order.has(g.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
}

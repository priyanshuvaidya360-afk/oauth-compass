// GET /api/guides/[id] — one guide as JSON, or 404.
// GET /api/guides/[id]?format=md — the same guide as Markdown (for coding agents and tickets).
import { getGuide } from "@/lib/guides";
import { guideMarkdown } from "@/lib/markdown";

export async function GET(req: Request, ctx: RouteContext<"/api/guides/[id]">) {
  const g = await getGuide((await ctx.params).id);
  if (!g) return Response.json({ error: "Guide not found" }, { status: 404 });
  if (new URL(req.url).searchParams.get("format") === "md") {
    const page = new URL(`/guide/${g.id}`, req.url).toString();
    return new Response(guideMarkdown(g, page), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
  }
  return Response.json(g);
}

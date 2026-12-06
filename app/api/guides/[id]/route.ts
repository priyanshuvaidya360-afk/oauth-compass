// GET /api/guides/[id] — one guide as JSON, or 404.
import { getGuide } from "@/lib/guides";

export async function GET(_req: Request, ctx: RouteContext<"/api/guides/[id]">) {
  const g = await getGuide((await ctx.params).id);
  return g ? Response.json(g) : Response.json({ error: "Guide not found" }, { status: 404 });
}

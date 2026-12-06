// GET /api/guides — all guides as JSON.
import { listGuides } from "@/lib/guides";

export async function GET() {
  return Response.json(await listGuides());
}

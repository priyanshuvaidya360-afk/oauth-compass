// POST /api/generate — runs the research agent and streams its progress.
// Body: { name: string, url?: string }
// Response: one JSON object per line (NDJSON):
//   { type: "log", line }                         a progress line
//   { type: "done", status: "ok" | "no_oauth", id, name }   guide saved
//   { type: "ambiguous", name, candidates }       the user must pick an app
//   { type: "unknown", reason }                   no guide could be made
//   { type: "error", message }                    something failed
import { revalidateTag } from "next/cache";
import { runAgent } from "@/lib/agent/graph";
import { saveGuide } from "@/lib/store";

export const maxDuration = 300;

const MAX_NAME = 80;
const MAX_URL = 200;

type Event =
  | { type: "log"; line: string }
  | { type: "done"; status: "ok" | "no_oauth"; id: string; name: string }
  | { type: "ambiguous"; name: string; candidates: { name: string; website: string; description: string }[] }
  | { type: "unknown"; reason: string }
  | { type: "error"; message: string };

/** Turn internal errors into a sentence a visitor can act on. */
function friendly(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/missing .*\.env\.local/i.test(msg)) return "The server is missing an API key. Check .env.local.";
  if (/quota|rate.?limit|429|402|insufficient credits/i.test(msg)) {
    return "The free daily limit for the AI or search service is used up. Try again later.";
  }
  if (/abort/i.test(msg)) return "Generation was cancelled.";
  return "Something went wrong while researching this app. Try again in a minute.";
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { name?: unknown; url?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  if (!name || name.length > MAX_NAME || url.length > MAX_URL) {
    return Response.json(
      { error: `Give an app name (up to ${MAX_NAME} characters) and optionally its website.` },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: Event) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          // The visitor closed the page; nothing to send to.
        }
      };
      try {
        const result = await runAgent(
          { name, url },
          { onLog: (line) => send({ type: "log", line }), signal: req.signal, tags: ["generate", "web"] },
        );
        if ("guide" in result) {
          await saveGuide(result.guide);
          revalidateTag("guides", { expire: 0 }); // the Library shows the new guide right away
          send({ type: "done", status: result.status, id: result.guide.id, name: result.guide.name });
        } else if (result.status === "ambiguous") {
          send({ type: "ambiguous", name: result.name, candidates: result.candidates });
        } else {
          send({ type: "unknown", reason: result.reason });
        }
      } catch (err) {
        console.error("generate failed:", err);
        send({ type: "error", message: friendly(err) });
      } finally {
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

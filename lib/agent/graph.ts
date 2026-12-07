// LangGraph wiring (SPEC.md section 5): three agents, at most 4 AI calls per guide.
//   Researcher: discover → pick (AI 1) → read → answer the checklist (AI 2)
//   Writer:     write (AI 3)
//   Verifier:   verify (code checks, safe tests, AI 4)
//   pick ─not ok→ finish;  read ─no pages→ finish;  answer ─no facts→ finish
import { END, START, StateGraph } from "@langchain/langgraph";
import { agentModels } from "../env";
import type { Usage } from "./llm";
import { checklist, discover, pick, read } from "./researcher";
import { AgentState, type AgentInput, type AgentResult } from "./state";
import { finish, verify } from "./verifier";
import { write } from "./writer";

export const graph = new StateGraph(AgentState)
  .addNode("discover", discover)
  .addNode("pick", pick)
  .addNode("read", read)
  .addNode("answer", checklist)
  .addNode("write", write)
  .addNode("verify", verify)
  .addNode("finish", finish)
  .addEdge(START, "discover")
  .addEdge("discover", "pick")
  .addConditionalEdges("pick", (s) => (s.identity?.status === "ok" && s.picked.length ? "read" : "finish"), ["read", "finish"])
  .addConditionalEdges("read", (s) => (s.pages.length ? "answer" : "finish"), ["answer", "finish"])
  // No quote-confirmed facts at all: say so rather than write a guide from nothing.
  .addConditionalEdges("answer", (s) => (s.facts.length ? "write" : "finish"), ["write", "finish"])
  .addEdge("write", "verify")
  .addEdge("verify", END)
  .addEdge("finish", END)
  .compile();

/** Run the agents. `onLog` receives each progress line as it happens. */
export async function runAgent(
  input: AgentInput,
  opts: { onLog?: (line: string) => void; signal?: AbortSignal; tags?: string[] } = {},
): Promise<AgentResult> {
  const m = agentModels();
  const models = { researcher: m.RESEARCHER_MODEL, writer: m.WRITER_MODEL, verifier: m.VERIFIER_MODEL, fallback: m.FALLBACK_MODEL, backup: m.BACKUP_MODEL, fast: m.FAST_MODEL };
  // The live site stops a request after 300 s: leave time after the last AI call for checks and saving.
  const usage: Usage = { calls: 0, models: [], deadline: Date.now() + 270_000 };
  let result: AgentResult | null = null;
  const stream = await graph.stream(
    { input: { name: input.name.trim(), url: input.url?.trim() ?? "" }, models, usage },
    {
      streamMode: "updates",
      signal: opts.signal,
      runName: `guide:${input.name}`,
      tags: opts.tags ?? ["generate"],
      metadata: { app: input.name, url: input.url ?? "", ...models },
    },
  );
  for await (const chunk of stream) {
    for (const update of Object.values(chunk) as { log?: string[]; result?: AgentResult }[]) {
      update?.log?.forEach((l) => opts.onLog?.(l));
      if (update?.result) result = update.result;
    }
  }
  console.log(`[agent] ${input.name}: ${usage.calls} AI calls (${usage.models.join(", ") || "none succeeded"})`);
  if (!result) throw new Error("The agent finished without a result.");
  return result;
}

// LangGraph wiring (SPEC.md section 5):
//   identify ─ok→ research ─pages→ write → probe → assemble
//       └─other→ finish ←─no pages─┘
import { END, START, StateGraph } from "@langchain/langgraph";
import { agentEnv } from "../env";
import { assemble, draft, finish, identify, probe, research } from "./nodes";
import { AgentState, type AgentInput, type AgentResult } from "./state";

export const graph = new StateGraph(AgentState)
  .addNode("identify", identify)
  .addNode("research", research)
  .addNode("write", draft)
  .addNode("probe", probe)
  .addNode("assemble", assemble)
  .addNode("finish", finish)
  .addEdge(START, "identify")
  .addConditionalEdges("identify", (s) => (s.identity?.status === "ok" ? "research" : "finish"), ["research", "finish"])
  .addConditionalEdges("research", (s) => (s.pages.length ? "write" : "finish"), ["write", "finish"])
  .addEdge("write", "probe")
  .addEdge("probe", "assemble")
  .addEdge("assemble", END)
  .addEdge("finish", END)
  .compile();

/** Run the agent. `onLog` receives each progress line as it happens. */
export async function runAgent(
  input: AgentInput,
  opts: { onLog?: (line: string) => void; signal?: AbortSignal; tags?: string[] } = {},
): Promise<AgentResult> {
  const { models } = agentEnv();
  let result: AgentResult | null = null;
  const stream = await graph.stream(
    { input: { name: input.name.trim(), url: input.url?.trim() ?? "" }, models },
    {
      streamMode: "updates",
      signal: opts.signal,
      runName: `guide:${input.name}`,
      tags: opts.tags ?? ["generate"],
      metadata: { app: input.name, url: input.url ?? "", models: models.join(",") },
    },
  );
  for await (const chunk of stream) {
    for (const update of Object.values(chunk) as { log?: string[]; result?: AgentResult }[]) {
      update?.log?.forEach((l) => opts.onLog?.(l));
      if (update?.result) result = update.result;
    }
  }
  if (!result) throw new Error("The agent finished without a result.");
  return result;
}

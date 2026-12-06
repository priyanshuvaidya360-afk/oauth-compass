// The agent's shared state: what each step reads and writes.
import { Annotation } from "@langchain/langgraph";
import type { Guide } from "../schema";
import type { DraftOut, IdentifyOut } from "./model";
import type { Discovery, TestResult } from "./probe";
import type { Page } from "./sources";

export type AgentInput = { name: string; url?: string };

export type AgentResult =
  | { status: "ok" | "no_oauth"; guide: Guide }
  | { status: "ambiguous"; name: string; candidates: IdentifyOut["candidates"] }
  | { status: "unknown"; reason: string };

const value = <T,>(init: T) => Annotation<T>({ reducer: (_old, next) => next, default: () => init });

export const AgentState = Annotation.Root({
  input: Annotation<AgentInput>(),
  /** Gemini models to try, in order. */
  models: Annotation<string[]>(),
  /** The model that actually wrote the guide. */
  modelUsed: value<string>(""),
  /** Plain-language progress lines, shown live to the user. Each step appends. */
  log: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  identity: value<IdentifyOut | null>(null),
  pages: value<Page[]>([]),
  draft: value<DraftOut | null>(null),
  discovery: value<Discovery | null>(null),
  tests: value<TestResult[]>([]),
  authorizeUrl: value<string>(""),
  result: value<AgentResult | null>(null),
});
export type AgentStateT = typeof AgentState.State;

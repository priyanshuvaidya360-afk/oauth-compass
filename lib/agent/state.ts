// The agents' shared state: what each step reads and writes.
import { Annotation } from "@langchain/langgraph";
import type { Guide } from "../schema";
import type { Usage } from "./llm";
import type { Level } from "./rules";
import type { ChecklistOut, PickOut, WriterOut } from "./schemas";
import type { Page } from "./sources";
import type { SearchHit } from "./tools";

export type AgentInput = { name: string; url?: string };

export type AgentResult =
  | { status: "ok" | "no_oauth"; guide: Guide }
  | { status: "ambiguous"; name: string; candidates: PickOut["candidates"] }
  | { status: "unknown"; reason: string };

/** A checklist fact whose quote code confirmed is on its official page. */
export type Fact = { id: string; q: number; fact: string; quote: string; page: Page };

/** Candidate page found by Search or Map, before the Researcher picks. */
export type Candidate = { url: string; title: string; score: number };

export type Models = { researcher: string; writer: string; verifier: string; fallback: string; backup: string; fast: string };

const value = <T,>(init: T) => Annotation<T>({ reducer: (_old, next) => next, default: () => init });

export const AgentState = Annotation.Root({
  input: Annotation<AgentInput>(),
  models: Annotation<Models>(),
  /** AI calls made for this guide (attempts, including failed ones). Shared object, mutated by ask(). */
  usage: Annotation<Usage>(),
  /** Plain-language progress lines, shown live to the user. Each step appends. */
  log: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  hits: value<SearchHit[]>([]),
  candidates: value<Candidate[]>([]),
  identity: value<PickOut | null>(null),
  picked: value<string[]>([]),
  pages: value<Page[]>([]),
  checklist: value<ChecklistOut | null>(null),
  facts: value<Fact[]>([]),
  /** The checklist call failed on every model (busy or rate-limited), not for lack of docs. */
  researchBusy: value<boolean>(false),
  difficulty: value<{ difficulty: Level; reason: string; note?: string } | null>(null),
  draft: value<WriterOut | null>(null),
  /** Friendly notes for the reader when part of the work couldn't be done. */
  notices: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  result: value<AgentResult | null>(null),
});
export type AgentStateT = typeof AgentState.State;

// Agent 2 — Writer (SPEC.md section 5). AI call 3: turn the Researcher's verified facts into
// the guide format, following prompts/writer-skill.md. It cites fact IDs, never its own quotes.
import { AiUnavailable, ask } from "./llm";
import { readPrompt } from "./prompts";
import { WriterOut } from "./schemas";
import type { AgentStateT } from "./state";

type Update = Partial<AgentStateT>;
const safe = (s: string, max = 600) => s.replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// Short labels for the 12 questions in prompts/researcher-checklist.md (same order).
export const QUESTIONS = [
  "Register", "Account needed", "Flow, endpoints and tokens", "Redirect URIs", "Scopes", "Testing mode",
  "Distribution", "Review", "Review requirements", "Wait", "Regions and instances", "Limits and changes",
];

export async function write(s: AgentStateT): Promise<Update> {
  const id = s.identity!;
  const d = s.difficulty!;
  const answers = new Map((s.checklist?.answers ?? []).map((a) => [a.q, a.answer]));
  const prompt = await readPrompt("writer-skill", {
    name: safe(id.name, 80),
    website: safe(id.website, 120),
    difficulty: d.difficulty,
    difficultyReason: safe(d.reason, 300),
    facts:
      s.facts
        .map((f) => `<source id="${f.id}" question="${f.q}" url="${f.page.url}">${safe(f.fact, 400)}\nQuote: "${safe(f.quote, 400)}"</source>`)
        .join("\n") || "(no verified facts)",
    signals: Object.entries(s.checklist?.signals ?? {})
      .map(([k, v]) => `${k}: ${v.value}${v.quote ? ` (${v.page}: "${safe(v.quote, 300)}")` : ""}`)
      .join("\n") || "(none)",
    answers: QUESTIONS.map((q, i) => `Q${i + 1} ${q}: ${safe(answers.get(i + 1) ?? "Unknown", 400)}`).join("\n"),
  });

  try {
    const { out } = await ask({ role: "Writer", model: s.models.writer, fallback: s.models.fallback, backup: s.models.backup, fast: s.models.fast, prompt, name: "guide", schema: WriterOut, usage: s.usage });
    return {
      draft: out,
      log: [`Wrote the guide: ${out.steps.length} steps, ${out.approval.length} approvals, ${out.scopes.length} scopes.`],
    };
  } catch (e) {
    if (!(e instanceof AiUnavailable)) throw e;
    return {
      draft: partialDraft(s),
      notices: ["The writing model was busy, so this guide is partial: it lists the research facts directly."],
      log: ["The Writer's AI model was unavailable; built a partial guide straight from the research facts."],
    };
  }
}

/** Reliability rule: if the Writer is unavailable, list the verified facts as steps. */
function partialDraft(s: AgentStateT): WriterOut {
  const first = (q: number) => s.facts.find((f) => f.q === q);
  const steps = [1, 2, 3, 4, 6, 7, 8, 9]
    .map((q) => ({ q, f: first(q) }))
    .filter((x) => x.f)
    .map(({ q, f }) => ({
      phase: q <= 6 ? ("build" as const) : ("launch" as const),
      title: QUESTIONS[q - 1],
      detail: f!.fact,
      who: "you" as const,
      facts: [f!.id],
    }));
  const answered = new Set(s.facts.map((f) => f.q));
  const register = first(1);
  return {
    summary: `${s.difficulty!.difficulty}. ${s.difficulty!.reason}`,
    difficultyNote: "",
    startToday: [],
    testing: { effort: "Not estimated", note: "" },
    live: { effort: "Not estimated", wait: "Not published", note: "", facts: first(10) ? [first(10)!.id] : [] },
    startHere: register ? register.fact : "Open the provider's developer documentation.",
    flow: "",
    pkce: "Not stated",
    authorizeUrl: "",
    steps,
    approval: [],
    scopes: [],
    blockers: [],
    agentDrafts: [],
    handoffEmail: "",
    uncertain: QUESTIONS.filter((_, i) => !answered.has(i + 1)).map((q) => `${q}: not answered by the pages read.`),
  };
}

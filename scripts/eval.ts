// Quality test: run the agent on the hand-checked guides and score it against them.
//   npm run eval                 all hand-checked apps
//   npm run eval -- github slack only these
//   npm run eval -- --rescore     re-score the last saved answers (no AI or Firecrawl calls)
// With LANGSMITH_API_KEY set, results are recorded as an experiment on the
// "oauth-compass-gold" dataset in LangSmith; otherwise they're only printed.
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Guide } from "../lib/schema";

const DATASET = "oauth-compass-gold";
const OUT = path.join(process.cwd(), "evals", "results");
const PASS_RULE = "difficulty matches exactly AND approval path scores ≥ 0.5";

type Ref = { id: string; difficulty: Guide["difficulty"]; review: Review; scopes: string[] };
type Review = "yes" | "depends" | "unknown" | "no";

/** Does the provider (not the customer's admin) need to review the app before public launch? */
export function reviewPath(g: Pick<Guide, "approval">): Review {
  const provider = g.approval.filter(
    (a) =>
      /review|verif|marketplace|listing|approv|security|assessment|directory/i.test(a.name) &&
      !/admin|owner|organi[sz]ation|workspace|customer|tenant|member|user/i.test(a.name),
  );
  if (provider.some((a) => a.status === "Required")) return "yes";
  if (provider.some((a) => a.status === "May be required")) return "depends";
  if (provider.some((a) => a.status === "Unknown")) return "unknown";
  return "no";
}

const normScope = (s: string) => s.toLowerCase().replace(/^https:\/\/www\.googleapis\.com\/auth\//, "").replace(/^…\/auth\//, "").trim();
const isScopeString = (s: string) => !/\s/.test(s) || s.startsWith("…");

function score(g: Guide, ref: Ref) {
  const rank = { Easy: 1, Moderate: 2, Hard: 3 };
  const diff = g.difficulty === ref.difficulty ? 1 : Math.abs(rank[g.difficulty] - rank[ref.difficulty]) === 1 ? 0.5 : 0;
  const got = reviewPath(g);
  const review = got === ref.review ? 1 : got === "depends" || ref.review === "depends" ? 0.5 : 0;
  const found = new Set(g.scopes.map((s) => normScope(s.name)));
  const scopeRecall = ref.scopes.length ? ref.scopes.filter((s) => found.has(s)).length / ref.scopes.length : null;
  const read = new Set(g.research?.pagesRead.map((p) => p.url) ?? []);
  const cited = [g.live.source, ...g.steps.map((x) => x.source), ...g.approval.map((x) => x.source), ...g.blockers.map((x) => x.source), ...g.sources.map((x) => x.url)].filter(Boolean) as string[];
  const madeUpLinks = cited.filter((u) => !read.has(u)).length;
  const sourcedShare = g.research ? g.research.claimsSourced / Math.max(1, g.research.claimsTotal) : 0;
  return { diff, review, got, scopeRecall, madeUpLinks, sourcedShare, tests: g.tested.length, pass: diff === 1 && review >= 0.5 };
}

async function main() {
  const rescore = process.argv.includes("--rescore");
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const dir = path.join(process.cwd(), "data", "guides");
  const gold: (Guide & { ref: Ref })[] = [];
  for (const f of await readdir(dir)) {
    const g = JSON.parse(await readFile(path.join(dir, f), "utf8")) as Guide;
    if (g.generated || g.status !== "ok" || (only.length && !only.includes(g.id))) continue;
    gold.push({ ...g, ref: { id: g.id, difficulty: g.difficulty, review: reviewPath(g), scopes: g.scopes.map((s) => s.name).filter(isScopeString).map(normScope) } });
  }
  if (!gold.length) throw new Error("No hand-checked guides matched.");
  const { runAgent } = await import("../lib/agent/graph");
  const model = Object.values((await import("../lib/env")).modelNames()).join(", ");
  const modelsUsed = new Set<string>();

  const rows: { id: string; secs: number; s?: ReturnType<typeof score>; error?: string }[] = [];
  const runOne = async (name: string, url: string, ref: Ref) => {
    const t = Date.now();
    try {
      const r = await runAgent({ name, url }, { tags: ["eval"], onLog: (l) => console.log(`  [${ref.id} +${Math.round((Date.now() - t) / 1000)}s] ${l}`) });
      const secs = Math.round((Date.now() - t) / 1000);
      if (r.status !== "ok") {
        rows.push({ id: ref.id, secs, error: `agent returned ${r.status}` });
        return { status: r.status };
      }
      const s = score(r.guide, ref);
      if (r.guide.research?.model) modelsUsed.add(r.guide.research.model);
      await mkdir(OUT, { recursive: true });
      await writeFile(path.join(OUT, `${ref.id}.json`), JSON.stringify(r.guide, null, 2) + "\n");
      rows.push({ id: ref.id, secs, s });
      return { status: "ok", guide: r.guide, score: s, secs };
    } catch (e) {
      rows.push({ id: ref.id, secs: Math.round((Date.now() - t) / 1000), error: (e as Error).message.slice(0, 160) });
      return { status: "error", error: (e as Error).message };
    }
  };

  if (rescore) {
    for (const g of gold) {
      try {
        const saved = JSON.parse(await readFile(path.join(OUT, `${g.id}.json`), "utf8")) as Guide;
        if (saved.research?.model) modelsUsed.add(saved.research.model);
        rows.push({ id: g.id, secs: 0, s: score(saved, g.ref) });
      } catch {
        rows.push({ id: g.id, secs: 0, error: "no saved answer — run npm run eval first" });
      }
    }
  } else if (process.env.LANGSMITH_API_KEY) {
    const { Client } = await import("langsmith");
    const { evaluate } = await import("langsmith/evaluation");
    const client = new Client();
    if (!(await client.hasDataset({ datasetName: DATASET }))) {
      const ds = await client.createDataset(DATASET, { description: "Hand-checked OAuth Compass guides used as the answer key." });
      await client.createExamples(
        gold.map((g) => ({ dataset_id: ds.id, inputs: { name: g.name, url: g.website }, reference_outputs: g.ref })),
      );
      console.log(`Created LangSmith dataset "${DATASET}" with ${gold.length} examples.`);
    }
    const ids = new Set(gold.map((g) => g.id));
    const metric = (key: keyof ReturnType<typeof score>) => ({ outputs }: { outputs: Record<string, unknown> }) => {
      const s = outputs.score as ReturnType<typeof score> | undefined;
      const v = s?.[key];
      return { key, score: typeof v === "boolean" ? (v ? 1 : 0) : typeof v === "number" ? v : 0 };
    };
    const examples = [];
    for await (const ex of client.listExamples({ datasetName: DATASET })) if (ids.has((ex.outputs as Ref).id)) examples.push(ex);
    await evaluate(
      async (inputs: Record<string, unknown>) => {
        const ref = gold.find((g) => g.name === inputs.name)!.ref;
        return runOne(String(inputs.name), String(inputs.url ?? ""), ref);
      },
      {
        data: examples,
        evaluators: [metric("pass"), metric("diff"), metric("review"), metric("scopeRecall"), metric("sourcedShare"), metric("madeUpLinks")],
        experimentPrefix: "agent",
        metadata: { model, rule: PASS_RULE },
        maxConcurrency: 1,
      },
    );
  } else {
    for (const g of gold) await runOne(g.name, g.website, g.ref);
  }

  // Scorecard
  const pct = (n: number | null) => (n == null ? "  —  " : `${Math.round(n * 100)}%`.padStart(5));
  console.log(`\nConfigured:   ${model}${process.env.AI_PROVIDER?.trim() === "gemini" ? " (AI_PROVIDER=gemini: Gemini first, OpenRouter when Gemini is busy)" : ""}\nModels used:  ${[...modelsUsed].join(", ") || "—"}\nPass rule:    ${PASS_RULE}\n`);
  console.log("App            Pass  Difficulty  Approval path      Scopes  Sourced  Made-up links  Tests  Time");
  for (const r of rows.sort((a, b) => a.id.localeCompare(b.id))) {
    if (!r.s) {
      console.log(`${r.id.padEnd(14)} FAIL  ${r.error}`);
      continue;
    }
    const ref = gold.find((g) => g.id === r.id)!.ref;
    console.log(
      `${r.id.padEnd(14)} ${r.s.pass ? "PASS" : "FAIL"}  ${String(r.s.diff).padEnd(10)}  ${`${r.s.got} (want ${ref.review})`.padEnd(17)}  ${pct(r.s.scopeRecall)}   ${pct(r.s.sourcedShare)}    ${String(r.s.madeUpLinks).padStart(3)}            ${r.s.tests}      ${r.secs}s`,
    );
  }
  const passed = rows.filter((r) => r.s?.pass).length;
  console.log(`\nResult: ${passed} of ${rows.length} passed (target: 4 of 5).`);

  if (rescore) return;
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, "latest.json"), JSON.stringify({ at: new Date().toISOString(), model, rule: PASS_RULE, rows }, null, 2) + "\n");
}

main().catch((e) => {
  console.error("Eval failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});

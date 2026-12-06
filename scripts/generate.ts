// Run the research agent from the terminal.
//   npm run agent -- "Linear" linear.app          (prints a summary)
//   npm run agent -- "Linear" linear.app --save   (also saves to data/guides/)
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

async function main() {
  const args = process.argv.slice(2);
  const save = args.includes("--save");
  const [name, url] = args.filter((a) => a !== "--save");
  if (!name) {
    console.log('Usage: npm run agent -- "App name" [website] [--save]');
    process.exit(1);
  }
  const { runAgent } = await import("../lib/agent/graph");
  const { saveGuide } = await import("../lib/store");
  const started = Date.now();
  const result = await runAgent({ name, url }, { onLog: (l) => console.log("  •", l) });
  const secs = ((Date.now() - started) / 1000).toFixed(0);

  if (result.status === "ambiguous") {
    console.log(`\nAmbiguous (${secs}s). Did you mean:`);
    result.candidates.forEach((c) => console.log(`  - ${c.name} (${c.website}): ${c.description}`));
    return;
  }
  if (result.status === "unknown") {
    console.log(`\nNo guide (${secs}s): ${result.reason}`);
    return;
  }
  const g = result.guide;
  console.log(`\n${g.name} — ${g.difficulty} (${secs}s)`);
  console.log(`  Your work: ${g.testing.effort} | Launch: ${g.live.effort} | Wait: ${g.live.wait}`);
  console.log(`  Approvals: ${g.approval.map((a) => `${a.name} [${a.status}, ${a.evidence}]`).join("; ") || "none"}`);
  console.log(`  Scopes: ${g.scopes.map((s) => `${s.name}${s.evidence === "Sourced" ? "✓" : "?"}`).join(", ")}`);
  console.log(`  Tests: ${g.tested.map((t) => `${t.what} → ${t.result}`).join(" | ") || "none"}`);
  console.log(`  Sourced claims: ${g.research?.claimsSourced}/${g.research?.claimsTotal} · pages read: ${g.research?.pagesRead.length}`);
  if (save) console.log(`  Saved: ${(await saveGuide(g)).file}`);
}
main().catch((e) => {
  console.error("Agent failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});

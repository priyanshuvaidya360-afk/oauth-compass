// Fill the library from the list of 100 apps (data/apps.json), one app at a time.
//   npm run batch -- --next 5             the next 5 apps that have no guide yet
//   npm run batch -- Linear Dropbox Zoom  these apps (names as in data/apps.json)
//   npm run batch -- --status             only print coverage (no AI or search calls)
// Apps that already have a guide are skipped. Stops early after two failures in a row
// (usually a free daily limit), so it never burns through the quota on errors.
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

async function main() {
  const args = process.argv.slice(2);
  const { TARGET_APPS, coverage } = await import("../lib/apps");
  const { GUIDES_DIR, saveGuide } = await import("../lib/store");

  const guides: { id: string; website: string; name: string; generated?: boolean; status: string }[] = [];
  for (const f of (await readdir(GUIDES_DIR)).filter((x) => x.endsWith(".json"))) {
    guides.push(JSON.parse(await readFile(path.join(GUIDES_DIR, f), "utf8")));
  }
  const cov = coverage(guides);
  const done = cov.filter((a) => a.guideId);
  console.log(`Coverage: ${done.length} of ${TARGET_APPS.length} apps have a guide.`);
  if (args.includes("--status")) {
    console.log(`  Covered: ${done.map((a) => a.name).join(", ")}`);
    return;
  }

  const nextIdx = args.indexOf("--next");
  const names = args.filter((a, i) => !a.startsWith("--") && !(nextIdx >= 0 && i === nextIdx + 1));
  let todo = nextIdx >= 0 ? cov.filter((a) => !a.guideId).slice(0, Number(args[nextIdx + 1]) || 1) : [];
  if (names.length) {
    const wanted = names.map((n) => n.toLowerCase());
    const unknown = wanted.filter((n) => !TARGET_APPS.some((a) => a.name.toLowerCase() === n));
    if (unknown.length) throw new Error(`Not in data/apps.json: ${unknown.join(", ")}`);
    todo = cov.filter((a) => wanted.includes(a.name.toLowerCase()));
  }
  if (!todo.length) {
    console.log('Nothing to do. Usage: npm run batch -- --next 5   or   npm run batch -- "Linear" "Zoom"');
    return;
  }

  const { runAgent } = await import("../lib/agent/graph");
  let failsInRow = 0;
  for (const app of todo) {
    if (app.guideId) {
      console.log(`\n= ${app.name}: already has a guide (${app.guideId}), skipped.`);
      continue;
    }
    console.log(`\n= ${app.name} (${app.website})`);
    const started = Date.now();
    try {
      const result = await runAgent({ name: app.name, url: app.website }, { onLog: (l) => console.log("  •", l), tags: ["batch"] });
      const secs = Math.round((Date.now() - started) / 1000);
      if ("guide" in result) {
        const g = result.guide;
        const saved = await saveGuide(g); // takes the category and logo from data/apps.json
        console.log(`  ✓ ${g.difficulty} · ${g.research?.claimsSourced}/${g.research?.claimsTotal} claims sourced · ${g.research?.aiCalls} AI calls · ${secs}s → ${saved.id}`);
        failsInRow = 0;
      } else {
        console.log(`  ✗ No guide (${result.status}${"reason" in result ? `: ${result.reason}` : ""}) · ${secs}s`);
        failsInRow++;
      }
    } catch (e) {
      console.log(`  ✗ Failed: ${(e as Error).message}`);
      failsInRow++;
    }
    if (failsInRow >= 2) {
      console.log("\nTwo failures in a row: stopping (probably a free daily limit). Run again later.");
      break;
    }
  }
}

main().catch((e) => {
  console.error("Batch failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});

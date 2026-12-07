// npm run check-guides: check every guide in data/guides/ against the trust rules (lib/trust.ts).
// Flags header values that contradict "Still unknown", "Tested" without a passed test,
// "Estimate" on non-time items, garbled template text and lowercased provider names.
// Exits with 1 when any guide has an issue, so it can run as a test.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Guide } from "../lib/schema";
import { guideIssues } from "../lib/trust";

const dir = path.join(process.cwd(), "data", "guides");
let bad = 0;
let total = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
  total++;
  const parsed = Guide.safeParse(JSON.parse(readFileSync(path.join(dir, f), "utf8")));
  if (!parsed.success) {
    bad++;
    console.log(`✗ ${f}: doesn't match the guide schema: ${parsed.error.issues[0]?.message}`);
    continue;
  }
  const issues = guideIssues(parsed.data);
  if (!issues.length) continue;
  bad++;
  console.log(`✗ ${parsed.data.id}`);
  for (const i of issues) console.log(`    ${i.field}: ${i.problem}`);
}
console.log(`\n${total - bad} of ${total} guides pass the trust checks.`);
process.exit(bad ? 1 : 0);

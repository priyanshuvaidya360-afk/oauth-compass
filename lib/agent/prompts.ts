// Loads the prompt files in prompts/*.md and fills in their {{placeholders}}.
// The files are the readable source of every instruction the agents get.
import { readFile } from "node:fs/promises";
import path from "node:path";

export type PromptName = "system" | "researcher-pick" | "researcher-checklist" | "writer-skill" | "verifier-judge";

const cache = new Map<PromptName, string>();

export async function readPrompt(name: PromptName, vars: Record<string, string | number>): Promise<string> {
  let text = cache.get(name);
  if (text === undefined) {
    const raw = await readFile(path.join(process.cwd(), "prompts", `${name}.md`), "utf8");
    text = raw.replace(/^<!--[\s\S]*?-->\s*/, ""); // the comment at the top is for people, not the model
    cache.set(name, text);
  }
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    if (!(k in vars)) throw new Error(`Prompt ${name} needs {{${k}}}`);
    return String(vars[k]);
  });
}

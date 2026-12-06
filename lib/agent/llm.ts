// OpenRouter (free models) and the structured answers we ask for. SPEC.md sections 3 and 5.
// Reliability rule: a failed or rate-limited call is retried once with FALLBACK_MODEL.
// Every attempt counts toward the free daily limit, so every attempt is counted.
import { z } from "zod";
import { today } from "../slug";
import { readPrompt } from "./prompts";

const URL = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 150_000;

export type Role = "Researcher" | "Writer" | "Verifier";

/** Counts AI calls for one guide (attempts, including failed ones). */
export type Usage = { calls: number; models: string[] };

export class AiUnavailable extends Error {
  constructor(public role: Role, reason: string) {
    super(`The ${role} model was unavailable: ${reason}`);
  }
}

/** Plain-language reason for a failed call. */
function reason(status: number, msg: string): string {
  if (/upstream/i.test(msg)) return "this free model is busy at its provider right now (shared pool, not your limit)";
  if (status === 429 || /rate.?limit/i.test(msg)) return "free AI limit reached (50 a day, 20 a minute)";
  if (status === 401) return "the OpenRouter key was rejected";
  if (status === 402) return "the OpenRouter balance is below zero";
  if (/data policy|privacy/i.test(msg)) return "blocked by OpenRouter privacy settings";
  if (status === 404) return "model not found";
  return msg || `error ${status}`;
}

/** AI_DEBUG=1: save each raw reply to .debug/ (git-ignored) to see what a model actually returned. */
async function debugDump(name: string, model: string, message: unknown) {
  const { mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(".debug", { recursive: true });
  const file = `.debug/${Date.now()}-${name}-${model.replace(/[^a-z0-9.-]+/gi, "_")}.json`;
  await writeFile(file, JSON.stringify(message, null, 2));
}

/** Pull a JSON object out of a reply: a tool call's arguments, or JSON written in the text. */
function extractJson(message: { content?: string | null; tool_calls?: { function?: { arguments?: string } }[] }) {
  const args = message.tool_calls?.[0]?.function?.arguments;
  const raw = args ?? message.content ?? "";
  // Take the outermost {...}: this also drops ```json fences and any text around them.
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("the model's answer wasn't in the expected format");
  return JSON.parse(raw.slice(start, end + 1));
}

async function callOnce<T>(model: string, role: Role, user: string, name: string, schema: z.ZodType<T>, signal?: AbortSignal) {
  const system = await readPrompt("system", { role, today: today() });
  const parameters = z.toJSONSchema(schema, { io: "input" }) as Record<string, unknown>;
  delete parameters.$schema;
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const res = await fetch(URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "X-Title": "OAuth Compass",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 16_000,
      // Thinking models can spend the whole allowance thinking and never answer.
      // The Researcher needs to reason over the pages; the Writer and Verifier mostly arrange and compare.
      reasoning: { effort: role === "Researcher" ? "medium" : "low" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      tools: [{ type: "function", function: { name, description: `Return the ${name} answer.`, parameters } }],
      tool_choice: { type: "function", function: { name } },
      // Only route to providers that support function calling for this model.
      provider: { require_parameters: true },
    }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const body = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; metadata?: { raw?: unknown } };
    model?: string;
    choices?: { finish_reason?: string; message?: { content?: string | null; tool_calls?: { function?: { arguments?: string } }[] } }[];
  };
  if (!res.ok || body.error) throw new Error(reason(res.status, `${body.error?.message ?? ""} ${String(body.error?.metadata?.raw ?? "")}`.trim()));
  const message = body.choices?.[0]?.message;
  if (!message) throw new Error("the model returned no answer");
  if (!message.tool_calls?.length && !message.content?.trim()) {
    throw new Error(
      body.choices?.[0]?.finish_reason === "length"
        ? "the model used its whole allowance thinking and never wrote an answer"
        : "the model returned an empty answer",
    );
  }
  if (process.env.AI_DEBUG) await debugDump(name, model, message);
  const parsed = schema.safeParse(extractJson(message));
  if (!parsed.success) throw new Error(`the answer didn't match the format (${parsed.error.issues[0]?.message})`);
  return { out: parsed.data, model: body.model ?? model };
}

/**
 * Ask one model for a structured answer; on any failure retry once with the fallback model.
 * Throws AiUnavailable (with a plain reason) if both fail.
 */
export async function ask<T>(opts: {
  role: Role;
  model: string;
  fallback: string;
  prompt: string;
  name: string;
  schema: z.ZodType<T>;
  usage: Usage;
  signal?: AbortSignal;
}): Promise<{ out: T; model: string }> {
  const tries = [opts.model, opts.fallback].filter((m, i, a) => m && a.indexOf(m) === i);
  let last = "";
  for (const model of tries) {
    opts.usage.calls++;
    try {
      const r = await callOnce(model, opts.role, opts.prompt, opts.name, opts.schema, opts.signal);
      opts.usage.models.push(r.model);
      return r;
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      const msg = (e as Error).name === "TimeoutError" ? "no answer within 150 seconds" : (e as Error).message;
      last = msg;
      console.warn(`[${opts.role}] ${model} failed: ${msg}`);
    }
  }
  throw new AiUnavailable(opts.role, last);
}

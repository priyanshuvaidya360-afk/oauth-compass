// OpenRouter (free models) and the structured answers we ask for. SPEC.md sections 3 and 5.
// Reliability rule: a failed or rate-limited call is retried with FALLBACK_MODEL, then with
// BACKUP_MODEL on Google Gemini's own free tier (separate from OpenRouter's 50 a day).
// AI_PROVIDER=gemini tries Gemini first (large free daily limit) and uses OpenRouter's free
// models only when Gemini is busy, so OpenRouter's 50 a day last.
// FAST_MODEL ("groq/<model>", needs GROQ_API_KEY) sits right after Gemini: Groq's free plan is
// fast, so a busy Gemini no longer means minutes of waiting on slow shared OpenRouter models.
// BACKUP_MODEL may list several Gemini models, comma-separated: each has its own free limit.
// A model that says "busy" is skipped for a short while (see coolDown), so one run's later
// calls don't each pay for finding that out again.
// Every attempt is counted.
import { z } from "zod";
import { today } from "../slug";
import { readPrompt } from "./prompts";

type Provider = "gemini" | "groq" | "openrouter";
const PROVIDERS: Record<Provider, { url: string; key: () => string | undefined }> = {
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", key: () => process.env.GOOGLE_API_KEY },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", key: () => process.env.GROQ_API_KEY },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", key: () => process.env.OPENROUTER_API_KEY },
};
/** "gemini/<name>" goes to Google, "groq/<name>" to Groq, everything else to OpenRouter. */
const providerOf = (model: string): Provider => (model.startsWith("gemini/") ? "gemini" : model.startsWith("groq/") ? "groq" : "openrouter");
const hasKey = (model: string) => !!PROVIDERS[providerOf(model)].key()?.trim();

/** Models that just said "busy" or "rate limited", and until when to skip them. Limits are per model. */
const coolingUntil: Record<string, number> = {};
const COOL_MS = 90_000;
function coolDown(model: string, ms = COOL_MS) {
  coolingUntil[model] = Date.now() + ms;
}
const cooling = (model: string) => (coolingUntil[model] ?? 0) > Date.now();
/** Set once OpenRouter says the daily free limit is used up: skip it for the rest of this process. */
let openRouterSpent = false;
/** Temporary overload messages worth one more try after a short wait. */
const BUSY = /high demand|overloaded|unavailable|try again later|busy/i;
/** The request is bigger than the provider's free per-minute token allowance: skip it at once. */
const TOO_BIG = /request too large|too large for model|tokens per minute|\bTPM\b|context.?length/i;
/** Give up on one attempt after this long; a slow free model rarely answers later. */
const TIMEOUT_MS = 75_000;
/** Don't start an attempt with less time than this left in the run's budget. */
const MIN_ATTEMPT_MS = 20_000;

export type Role = "Researcher" | "Writer" | "Verifier";

/** Counts AI calls for one guide (attempts, including failed ones). */
export type Usage = {
  calls: number;
  models: string[];
  byRole?: Partial<Record<Role, string>>;
  /** Time (ms since epoch) by which all AI calls must be done, so the run ends before the host's limit. */
  deadline?: number;
};

export class AiUnavailable extends Error {
  constructor(public role: Role, reason: string) {
    super(`The ${role} model was unavailable: ${reason}`);
  }
}

/** Plain-language reason for a failed call. */
function reason(status: number, msg: string): string {
  if (/upstream/i.test(msg)) return "this free model is busy at its provider right now (shared pool, not your limit)";
  if (TOO_BIG.test(msg) || status === 413) return "request too large for this free model's limit";
  if (status === 429 || /rate.?limit/i.test(msg)) return "free AI limit reached";
  if (/quota|RESOURCE_EXHAUSTED/i.test(msg)) return "Gemini's free daily limit reached";
  if (status === 401) return "the API key was rejected";
  if (status === 402) return "the account balance is below zero";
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

async function callOnce<T>(model: string, role: Role, user: string, name: string, schema: z.ZodType<T>, signal?: AbortSignal, timeoutMs = TIMEOUT_MS) {
  const system = await readPrompt("system", { role, today: today() });
  const parameters = z.toJSONSchema(schema, { io: "input" }) as Record<string, unknown>;
  delete parameters.$schema;
  const timeout = AbortSignal.timeout(timeoutMs);
  const provider = providerOf(model);
  // Thinking models can spend the whole allowance thinking and never answer.
  // The Researcher needs to reason over the pages; the Writer and Verifier mostly arrange and compare.
  const effort = role === "Researcher" ? "medium" : "low";
  const res = await fetch(PROVIDERS[provider].url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${PROVIDERS[provider].key()}`,
      "Content-Type": "application/json",
      "X-Title": "OAuth Compass",
    },
    body: JSON.stringify({
      model: provider === "openrouter" ? model : model.slice(provider.length + 1),
      temperature: 0,
      // Groq's free plan counts the reserved answer length against its per-minute token allowance.
      max_tokens: provider === "groq" ? 6_000 : 16_000,
      ...(provider === "openrouter" ? { reasoning: { effort } } : { reasoning_effort: effort }),
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      tools: [{ type: "function", function: { name, description: `Return the ${name} answer.`, parameters } }],
      tool_choice: { type: "function", function: { name } },
      // OpenRouter: only route to providers that support function calling for this model.
      ...(provider === "openrouter" ? { provider: { require_parameters: true } } : {}),
    }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const raw = await res.json().catch(() => ({}));
  // Gemini wraps errors in a one-item array.
  const body = (Array.isArray(raw) ? raw[0] : raw) as {
    error?: { message?: string; metadata?: { raw?: unknown }; failed_generation?: string };
    model?: string;
    choices?: { finish_reason?: string; message?: { content?: string | null; tool_calls?: { function?: { arguments?: string } }[] } }[];
  };
  // Groq's gpt-oss sometimes names its tool call wrongly (e.g. "json") and Groq rejects it, but sends
  // the model's answer back as failed_generation. If that answer has the right shape, use it.
  const failed = body.error?.failed_generation;
  if (provider === "groq" && failed) {
    try {
      let obj = extractJson({ content: failed });
      // Either the answer itself, or wrapped as { name, arguments | parameters }.
      const inner = obj?.arguments ?? obj?.parameters;
      if (inner && !schema.safeParse(obj).success) obj = typeof inner === "string" ? JSON.parse(inner) : inner;
      const parsed = schema.safeParse(obj);
      if (parsed.success) return { out: parsed.data, model: model.slice(provider.length + 1) };
    } catch {
      // Not usable: report the original error below.
    }
  }
  if (!res.ok || body.error) {
    const msg = `${body.error?.message ?? ""} ${String(body.error?.metadata?.raw ?? "")}`.trim();
    // OpenRouter's own daily limit (not a busy provider): stop trying OpenRouter until restart.
    if (provider === "openrouter" && res.status === 429 && !/upstream/i.test(msg) && /per-day|free-models-per-day|daily/i.test(msg)) openRouterSpent = true;
    // Busy or rate-limited (but not "too big for this request"): skip this provider for a while.
    if (provider !== "openrouter" && !TOO_BIG.test(msg) && res.status !== 413 && (res.status === 429 || res.status === 503 || BUSY.test(msg))) {
      const after = Number(res.headers.get("retry-after"));
      // "High demand" spikes clear quickly; a rate limit takes longer.
      coolDown(model, after > 0 && after < 600 ? after * 1000 : res.status === 429 ? COOL_MS : 30_000);
    }
    throw new Error(reason(res.status, msg));
  }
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
  /** Gemini model ("gemini/<name>"), tried first with AI_PROVIDER=gemini. Empty to skip. */
  backup?: string;
  /** Fast free model ("groq/<name>"), tried right after Gemini. Skipped without its key. */
  fast?: string;
  prompt: string;
  name: string;
  schema: z.ZodType<T>;
  usage: Usage;
  signal?: AbortSignal;
}): Promise<{ out: T; model: string }> {
  const geminiOnly = process.env.AI_PROVIDER?.trim().toLowerCase() === "gemini";
  const backups = (opts.backup ?? "").split(",").map((m) => m.trim()).filter((m) => m && hasKey(m));
  const fast = opts.fast && hasKey(opts.fast) ? opts.fast : "";
  // Reliable providers first (Groq and Gemini, each with its own free limit), then OpenRouter's
  // auto-router, and the slow shared OpenRouter model only as the very last resort.
  const order = geminiOnly && backups.length ? [...backups, fast, opts.fallback, opts.model] : [fast, ...backups, opts.fallback, opts.model];
  const all = order.filter((m, i, a) => m && a.indexOf(m) === i);
  // Skip providers that just said they're busy, unless that would leave nothing to try.
  const ready = all.filter((m) => !cooling(m));
  const tries = ready.length ? ready : all;
  const skipped = all.filter((m) => !tries.includes(m));
  if (skipped.length) console.warn(`[${opts.role}] skipping ${skipped.join(", ")}: busy a moment ago`);
  let last = "";
  /** Models whose limit is smaller than this request: no point retrying them. */
  const tooBig = new Set<string>();
  const attempt = async (model: string) => {
    const left = (opts.usage.deadline ?? Infinity) - Date.now();
    if (left < MIN_ATTEMPT_MS) throw new AiUnavailable(opts.role, last ? `${last}; out of time for more tries` : "out of time for this run");
    opts.usage.calls++;
    try {
      const r = await callOnce(model, opts.role, opts.prompt, opts.name, opts.schema, opts.signal, Math.min(TIMEOUT_MS, left - 5_000));
      opts.usage.models.push(r.model);
      opts.usage.byRole = { ...opts.usage.byRole, [opts.role]: r.model };
      return r;
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      const msg = (e as Error).name === "TimeoutError" ? "no answer in time" : (e as Error).message;
      last = msg;
      if (TOO_BIG.test(msg)) tooBig.add(model);
      console.warn(`[${opts.role}] ${model} failed: ${msg}`);
      return null;
    }
  };
  for (const model of tries) {
    if (openRouterSpent && providerOf(model) === "openrouter") {
      last = "OpenRouter's free daily limit (50) is used up";
      continue;
    }
    const r = await attempt(model);
    if (r) return r;
  }
  // Everything failed. Groq and Gemini "busy" / per-minute limits usually clear within seconds,
  // so wait and give each of them one more chance before giving up.
  const reliable = all.filter((m) => providerOf(m) !== "openrouter" && !tooBig.has(m));
  for (const wait of [8_000, 20_000]) {
    if (!reliable.length) break;
    const left = (opts.usage.deadline ?? Infinity) - Date.now();
    if (left < wait + MIN_ATTEMPT_MS) break;
    console.warn(`[${opts.role}] all models failed; retrying ${reliable.join(", ")} in ${wait / 1000}s`);
    await new Promise((r) => setTimeout(r, wait));
    for (const model of reliable) {
      const r = await attempt(model);
      if (r) return r;
    }
  }
  throw new AiUnavailable(opts.role, last);
}

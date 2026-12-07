// Checks every API key with one tiny request each, in plain words. Never prints key values.
//   npm run check-keys
// Uses about 4 of OpenRouter's 50 free AI requests a day and 1 Firecrawl credit.
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd(), true);

import { modelNames } from "../lib/env";

const env = (k: string) => process.env[k]?.trim() ?? "";
const secrets = ["OPENROUTER_API_KEY", "FIRECRAWL_API_KEY", "SUPABASE_SECRET_KEY"].map(env).filter(Boolean);
/** Remove any key value from text before printing it. */
const clean = (s: string) => secrets.reduce((t, k) => t.split(k).join("[hidden]"), s).slice(0, 220);

let failed = 0;
const ok = (label: string, note = "") => console.log(`  ✔ ${label}${note ? ` — ${note}` : ""}`);
const bad = (label: string, why: string, required = true) => {
  if (required) failed++;
  console.log(`  ✘ ${label} — ${clean(why)}`);
};
const warn = (label: string, why: string) => console.log(`  ! ${label} — ${clean(why)}`);
const skip = (label: string, why: string) => console.log(`  – ${label} — ${why}`);

async function call(url: string, init: RequestInit, timeoutMs = 60_000) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, body: body as Record<string, unknown> | null, text };
}

function openRouterWhy(status: number, message: string): string {
  if (status === 401) return "The OpenRouter key was rejected. Copy it again from openrouter.ai/keys.";
  if (status === 402) return "Your OpenRouter balance is below zero. Free models stop working until it is 0 or more.";
  if (status === 404 && /data policy|privacy/i.test(message)) {
    return "Blocked by your privacy settings. At openrouter.ai/settings/privacy, allow free models' providers.";
  }
  if (status === 404) return "This model name wasn't found. Check the spelling, or pick another ':free' model.";
  if (status === 429) return "Rate limit reached (20 a minute or 50 a day for free models). Try again later.";
  if (/data policy|privacy/i.test(message)) {
    return "Blocked by your privacy settings. At openrouter.ai/settings/privacy, allow free models' providers.";
  }
  return `Error ${status}: ${message || "no details"}`;
}

/** Set when Groq or Gemini answers: then OpenRouter's shared free models are only a last resort. */
let reliableAi = false;

async function checkOpenRouter() {
  console.log(`\nAI models (OpenRouter)${reliableAi ? " — last resort only, Groq/Gemini handle runs" : ""}`);
  const key = env("OPENROUTER_API_KEY");
  const models = modelNames();
  if (!key) {
    bad("OPENROUTER_API_KEY", "Not set in .env.local. No AI requests were made.");
    return;
  }
  for (const [role, model] of Object.entries(models)) {
    if (model.startsWith("gemini/") || model.startsWith("groq/")) continue; // checked by checkGemini / checkGroq
    const label = `${role.replace("_MODEL", "").toLowerCase()}: ${model}`;
    try {
      const r = await call("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "OAuth Compass key check" },
        body: JSON.stringify({ model, messages: [{ role: "user", content: "Reply with the word OK." }], max_tokens: 20 }),
      });
      const err = (r.body?.error as { message?: string } | undefined)?.message ?? "";
      if (r.status === 200 && !err) {
        const used = typeof r.body?.model === "string" && r.body.model !== model ? `answered by ${r.body.model}` : "answered";
        ok(label, used);
      } else if (r.status === 429 && /upstream/i.test(r.text)) {
        warn(label, "Busy at the model's provider right now (a shared free pool, not your key or your limit). Your key works; during a run the fallback model covers for it.");
      } else if (reliableAi && r.status !== 401 && r.status !== 402) {
        warn(label, `${openRouterWhy(r.status, err || r.text)} Not needed while Groq/Gemini work.`);
      } else {
        bad(label, openRouterWhy(r.status, err || r.text));
      }
    } catch (e) {
      const why = /timeout|abort/i.test(String(e)) ? "No answer within 60 seconds (shared free model overloaded)." : String(e);
      if (reliableAi) warn(label, `${why} Not needed while Groq/Gemini work.`);
      else bad(label, why);
    }
  }
}

async function checkGemini() {
  console.log("\nBackup AI (Google Gemini, separate free limit per model)");
  const key = env("GOOGLE_API_KEY");
  const models = modelNames().BACKUP_MODEL.split(",").map((m) => m.trim()).filter(Boolean);
  if (!key) return warn("GOOGLE_API_KEY", "Not set. Optional: without it there is no backup when OpenRouter's 50 a day run out.");
  let answered = 0;
  const problems: [string, string][] = [];
  for (const model of models) {
    try {
      const r = await call("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: model.replace(/^gemini\//, ""), messages: [{ role: "user", content: "Reply with the word OK." }], max_tokens: 20 }),
      });
      const body = (Array.isArray(r.body) ? r.body[0] : r.body) as { error?: { message?: string } } | undefined;
      if (r.status === 200 && !body?.error) {
        answered++;
        reliableAi = true;
        ok(`backup: ${model}`, "answered");
      } else if (r.status === 429) problems.push([model, "Gemini's free limit for this model is used up for now."]);
      else if (r.status === 503) problems.push([model, "Busy at Google right now (high demand). Usually clears in minutes."]);
      else problems.push([model, `Error ${r.status}: ${(body?.error?.message ?? r.text).slice(0, 200)}`]);
    } catch (e) {
      problems.push([model, String(e)]);
    }
  }
  // One working Gemini model is enough: the others are spares.
  for (const [model, why] of problems) (answered ? warn : bad)(`backup: ${model}`, why);
}

async function checkGroq() {
  console.log("\nFast AI (Groq, free plan)");
  const key = env("GROQ_API_KEY");
  const model = modelNames().FAST_MODEL;
  if (!key) return warn("GROQ_API_KEY", "Not set. Optional, but without it a busy Gemini means slow, unreliable fallbacks.");
  try {
    // The agent forces one named tool call for structured answers, so test exactly that.
    const r = await call("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model.replace(/^groq\//, ""),
        messages: [{ role: "user", content: "Say OK using the tool." }],
        max_tokens: 200,
        tools: [{ type: "function", function: { name: "reply", description: "Reply.", parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } } }],
        tool_choice: { type: "function", function: { name: "reply" } },
      }),
    });
    const body = r.body as { error?: { message?: string }; choices?: { message?: { tool_calls?: unknown[] } }[] } | undefined;
    if (r.status === 200 && body?.choices?.[0]?.message?.tool_calls?.length) {
      reliableAi = true;
      ok(`fast: ${model}`, "answered with a structured (tool) reply");
    }
    else if (r.status === 200) bad(`fast: ${model}`, "answered, but not with the structured reply the agent needs");
    else if (r.status === 401) bad("GROQ_API_KEY", "The key was rejected. Copy it again from https://console.groq.com/keys");
    else bad(`fast: ${model}`, `Error ${r.status}: ${(body?.error?.message ?? r.text).slice(0, 200)}`);
  } catch (e) {
    bad(`fast: ${model}`, String(e));
  }
}

async function checkFirecrawl() {
  console.log("\nResearch (Firecrawl)");
  const key = env("FIRECRAWL_API_KEY");
  if (!key) return bad("FIRECRAWL_API_KEY", "Not set in .env.local.");
  try {
    const r = await call("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app",
        formats: ["markdown"],
        onlyMainContent: true,
      }),
    }, 90_000);
    const data = r.body?.data as { metadata?: { title?: string } } | undefined;
    if (r.status === 200 && r.body?.success !== false) {
      ok("Scrape", `read “${data?.metadata?.title ?? "untitled page"}” (1 credit)`);
    } else if (r.status === 401) {
      bad("Scrape", "The Firecrawl key was rejected. Copy it again from firecrawl.dev/app/api-keys.");
    } else if (r.status === 402) {
      bad("Scrape", "Out of Firecrawl credits for this month.");
    } else if (r.status === 429) {
      bad("Scrape", "Firecrawl rate limit reached (10 a minute on the free plan). Wait a minute.");
    } else {
      bad("Scrape", `Error ${r.status}: ${String(r.body?.error ?? r.text)}`);
    }
  } catch (e) {
    bad("Scrape", String(e));
  }
}

async function checkSupabase() {
  console.log("\nDatabase (Supabase, optional)");
  const url = env("SUPABASE_URL").replace(/\/+$/, "");
  const key = env("SUPABASE_SECRET_KEY");
  if (!url && !key) return skip("Supabase", "not set, skipped (only needed when deployed)");
  if (!url || !key) return bad("Supabase", `Only one of SUPABASE_URL and SUPABASE_SECRET_KEY is set. Both are needed.`, false);
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
    return bad("Supabase", "SUPABASE_URL should look like https://your-project.supabase.co", false);
  }
  try {
    const r = await call(`${url}/rest/v1/`, { headers: { apikey: key } });
    if (r.status === 200) ok("Supabase", "connected");
    else if (r.status === 401 || r.status === 403) bad("Supabase", "The key was rejected. Use the secret key (sb_secret_…) from Settings > API Keys.", false);
    else bad("Supabase", `Error ${r.status}`, false);
  } catch (e) {
    bad("Supabase", `Couldn't reach ${url}. Check the address. (${String(e)})`, false);
  }
}

async function main() {
  console.log("Checking your keys. Key values are never printed.");
  console.log("Note: this uses about 4 of your 50 free AI requests for today, and 1 Firecrawl credit.");
  await checkGroq();
  await checkGemini();
  await checkOpenRouter();
  await checkFirecrawl();
  await checkSupabase();
  console.log(failed ? `\n${failed} required check(s) failed. Fix them in .env.local and run again.` : "\nAll required keys work.");
  process.exit(failed ? 1 : 0);
}

main();

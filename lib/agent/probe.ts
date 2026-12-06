// Safe, account-free tests the agent runs against the provider ("Tested" evidence):
//  1. Fetch the public OpenID discovery document (login endpoints, PKCE support).
//  2. Call the authorize endpoint with a fake client ID and record how it responds.
// Rules: https only, public hostnames only, short timeouts, and respect robots.txt.
import { hostOf } from "./sources";

export type TestResult = { what: string; result: string; ok: boolean };
export type Discovery = { authorize?: string; token?: string; pkceS256?: boolean };

const UA = "OAuthCompass/0.1 (research agent; reads public OAuth metadata)";
const FAKE_CLIENT = "oauth-compass-probe-invalid";

function isSafeHttps(u: string): boolean {
  try {
    const url = new URL(u);
    const h = url.hostname;
    return (
      url.protocol === "https:" &&
      !/^(localhost|.*\.local|.*\.internal)$/i.test(h) &&
      !/^\d+\.\d+\.\d+\.\d+$/.test(h) &&
      !h.includes(":")
    );
  } catch {
    return false;
  }
}

async function get(u: string, init: RequestInit = {}) {
  return fetch(u, { ...init, headers: { "user-agent": UA, ...init.headers }, signal: AbortSignal.timeout(8000) });
}

/** True if robots.txt for this host disallows the path for all agents. */
async function robotsDisallows(u: string): Promise<boolean> {
  const url = new URL(u);
  try {
    const res = await get(`${url.origin}/robots.txt`);
    if (!res.ok) return false;
    let applies = false;
    for (const raw of (await res.text()).split(/\r?\n/)) {
      const line = raw.replace(/#.*/, "").trim();
      const [k, ...rest] = line.split(":");
      const v = rest.join(":").trim();
      if (/^user-agent$/i.test(k)) applies = v === "*";
      else if (applies && /^disallow$/i.test(k) && v && url.pathname.startsWith(v)) return true;
    }
  } catch {
    /* no robots.txt reachable: treat as allowed */
  }
  return false;
}

/** Look for an OpenID discovery document on each candidate origin. */
export async function probeDiscovery(origins: string[]): Promise<{ test?: TestResult; found?: Discovery }> {
  const tried: string[] = [];
  for (const origin of [...new Set(origins)].filter(isSafeHttps).slice(0, 3)) {
    const u = `${origin.replace(/\/$/, "")}/.well-known/openid-configuration`;
    tried.push(hostOf(u));
    try {
      const res = await get(u, { redirect: "follow" });
      if (!res.ok) continue;
      const j = (await res.json()) as Record<string, unknown>;
      if (typeof j.authorization_endpoint !== "string") continue;
      const methods = Array.isArray(j.code_challenge_methods_supported) ? (j.code_challenge_methods_supported as string[]) : [];
      const found: Discovery = {
        authorize: j.authorization_endpoint,
        token: typeof j.token_endpoint === "string" ? j.token_endpoint : undefined,
        pkceS256: methods.includes("S256"),
      };
      const short = (x?: string) => (x ? x.replace(/^https:\/\//, "") : "not listed");
      return {
        found,
        test: {
          what: `Fetched ${hostOf(u)}/.well-known/openid-configuration`,
          result: `Live. Authorization endpoint ${short(found.authorize)}, token endpoint ${short(found.token)}; PKCE methods: ${methods.length ? methods.join(", ") : "not listed"}. (These are the OpenID Connect sign-in endpoints; an app-install flow can use different ones.)`,
          ok: true,
        },
      };
    } catch {
      /* try the next origin */
    }
  }
  if (!tried.length) return {};
  return {
    test: {
      what: `Looked for an OpenID discovery document on ${tried.join(", ")}`,
      result: "None found. The provider doesn’t publish one there, so endpoints come from its docs.",
      ok: true,
    },
  };
}

/** Call the authorize endpoint with a fake client ID; report what happens (without following redirects). */
export async function probeAuthorize(authorizeUrl: string): Promise<TestResult | undefined> {
  if (!isSafeHttps(authorizeUrl)) return undefined;
  const url = new URL(authorizeUrl);
  const what = `Requested ${url.host}${url.pathname} with an invalid client_id`;
  if (await robotsDisallows(authorizeUrl)) {
    return { what, result: "Not tested — the site’s robots.txt asks automated clients not to request this page.", ok: false };
  }
  url.searchParams.set("client_id", FAKE_CLIENT);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", "https://example.com/callback");
  try {
    const res = await get(url.toString(), { redirect: "manual" });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      const to = new URL(loc, url);
      return { what, result: `Live. Responded ${res.status} → ${to.host}${to.pathname}.`, ok: true };
    }
    const body = (await res.text()).slice(0, 4000);
    const hint =
      body.match(/"error(?:_description)?"\s*:\s*"([^"]{3,120})"/)?.[1] ??
      body.match(/<title>([^<]{3,120})<\/title>/i)?.[1]?.trim();
    return { what, result: `Live. Responded ${res.status}${hint ? ` (“${hint}”)` : ""}.`, ok: true };
  } catch (e) {
    return { what, result: `No response (${(e as Error).name === "TimeoutError" ? "timed out" : "network error"}).`, ok: false };
  }
}

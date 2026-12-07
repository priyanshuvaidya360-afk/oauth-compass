// Display labels and colours shared by the pages.
import type { Evidence, Guide } from "./schema";

export type Tone = "red" | "amb" | "grn" | "blu" | "mute";

export const TONE: Record<Tone, [string, string]> = {
  red: ["var(--red)", "var(--red-bg)"],
  amb: ["var(--amb)", "var(--amb-bg)"],
  grn: ["var(--grn)", "var(--grn-bg)"],
  blu: ["var(--blu)", "var(--blu-bg)"],
  mute: ["var(--text-2)", "var(--hover)"],
};

export const EVIDENCE: Record<Evidence, { label: string; tone: Tone; meaning: string }> = {
  Tested: {
    label: "Tested",
    tone: "blu",
    meaning:
      "We ran something against the provider and saw the result — fetched its OpenID discovery document, or hit its authorize endpoint with a fake client ID.",
  },
  Sourced: {
    label: "From official docs",
    tone: "grn",
    meaning: "Stated on a provider page we opened. The marker links to it.",
  },
  Uncertain: {
    label: "Not yet confirmed",
    tone: "mute",
    meaning: "The official docs we read didn’t state this clearly, so treat it as a lead and confirm it when you get to that step.",
  },
  Estimate: {
    label: "Estimate",
    tone: "mute",
    meaning: "Our estimate of how long something takes. Used for time values only.",
  },
  ToTest: {
    label: "To test",
    tone: "mute",
    meaning: "A step you do and check yourself. No doc page or live test backs it, so confirm it works when you get there.",
  },
};

/** Shown next to scope ratings that are ours (Narrow / Moderate / Broad), not the provider's. */
export const OUR_RATING = "Rated by OAuth Compass based on what the scope allows.";
export const isOurRating = (s: string) => /^(narrow|moderate|broad)\b/i.test(s.trim());

export const APPROVAL_TONE: Record<Guide["approval"][number]["status"] | "Not found in docs", Tone> = {
  Required: "red",
  "Not found in docs": "mute",
  "May be required": "amb",
  "Not required": "grn",
  Unknown: "mute",
};

export const DIFFICULTY: Record<Guide["difficulty"], { level: number; tone: Tone }> = {
  Easy: { level: 1, tone: "grn" },
  Moderate: { level: 2, tone: "amb" },
  Hard: { level: 3, tone: "red" },
};

/** Shown on every guide: managed OAuth apps are a valid alternative. */
export const MANAGED_SRC = "https://docs.composio.dev/toolkits/managed-auth";
/** Why register your own app (Composio's comparison page). */
export const OWN_APP_SRC = "https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app";
/** Guides whose provider is listed under "Composio-managed OAuth available" on MANAGED_SRC (checked Dec 7, 2026). */
export const COMPOSIO_MANAGED = new Set(["github", "gmail", "slack"]);

/** The callback URL to register when connecting your own OAuth app through Composio. */
export const COMPOSIO_CALLBACK = {
  url: "https://backend.composio.dev/api/v3/toolkits/auth/callback",
  source: "https://docs.composio.dev/docs/custom-auth-configs",
  quote: "When creating your OAuth app, make sure to configure the Authorized Redirect URI to point to the Composio callback URL below:",
  note: "It must exactly match oauth_redirect_uri in your Composio auth config. Some toolkits still default to https://backend.composio.dev/api/v1/auth-apps/add, so use the one your auth config shows.",
};

export const host = (u: string) =>
  u.trim().replace(/^https?:\/\//i, "").replace(/^www\./, "").replace(/\/.*$/, "").toLowerCase();

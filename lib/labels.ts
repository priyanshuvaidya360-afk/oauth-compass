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
    label: "Unverified",
    tone: "amb",
    meaning: "Inferred, conflicting, or from an AI agent’s own knowledge. A lead, not a fact.",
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
export const isOurRating = (s: string) => /^(narrow|moderate|broad)$/i.test(s.trim());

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

export const host = (u: string) =>
  u.trim().replace(/^https?:\/\//i, "").replace(/^www\./, "").replace(/\/.*$/, "").toLowerCase();

// Difficulty from the checklist signals, by fixed rules (SPEC.md section 8). Code decides, not AI.
//   Hard:     paid plan or approved partner program (a free sign-up doesn't count), credentials only on request, security assessment,
//             or a provider wait over 2 weeks for a required approval.
//   Moderate: required provider review, separate approval for sensitive scopes, a user cap or
//             unverified-app warning before approval, lower limits until approval,
//             or a wait of 1 day to 2 weeks for a required approval.
//   Easy:     none of these.
// Only things required for every app count. Optional listings, per-customer admin approval and
// regions are shown in the guide but don't change difficulty. A signal the docs don't confirm
// never raises difficulty; it is listed in the note as "Couldn't confirm".
import type { Signals } from "./schemas";

export type Level = "Easy" | "Moderate" | "Hard";

type Flag = Exclude<keyof Signals, "wait">;
type Trigger = { hit: boolean; unknown: boolean; label: string };

export function difficultyFrom(s: Signals): { difficulty: Level; reason: string; note?: string } {
  const yes = (k: Flag) => s[k].value === "yes";
  const unk = (k: Flag) => s[k].value === "unknown";
  // A wait only matters if something has to be approved before launch.
  const gated = yes("review_required") || yes("sensitive_scope_approval") || yes("security_assessment") || yes("manual_registration");
  const waitUnknown = s.wait.value === "unknown";
  const flag = (k: Flag, label: string): Trigger => ({ hit: yes(k), unknown: unk(k), label });

  const hard: Trigger[] = [
    flag("paid_or_partner", "a paid plan or an approved partner program to register"),
    flag("manual_registration", "contacting the provider to get credentials"),
    flag("security_assessment", "a security assessment to launch"),
    { hit: gated && s.wait.value === "over_14_days", unknown: gated && waitUnknown, label: "a provider wait of over 2 weeks" },
  ];
  const moderate: Trigger[] = [
    flag("review_required", "a provider review before other users can connect"),
    flag("sensitive_scope_approval", "separate approval for the scopes an agent needs"),
    flag("user_cap_before_approval", "approval to lift a user cap or unverified-app warning"),
    flag("limits_depend_on_approval", "approval to get full rate limits or API access"),
    { hit: gated && s.wait.value === "1_to_14_days", unknown: false, label: "a provider wait of 1 day to 2 weeks" },
  ];

  const hits = (t: Trigger[]) => t.filter((x) => x.hit).map((x) => x.label);
  const level: Level = hits(hard).length ? "Hard" : hits(moderate).length ? "Moderate" : "Easy";
  const reason =
    level === "Hard"
      ? `Needs ${hits(hard).join(" and ")}.`
      : level === "Moderate"
        ? `Needs ${hits(moderate).join(" and ")}.`
        : "Self-serve registration, and no required approval was found before users can connect.";

  // Unconfirmed signals that would make it harder: listed, never counted.
  // Most telling first: review, security assessment, paid plan.
  const byImportance = [moderate[0], hard[2], hard[0], hard[1], moderate[1], hard[3], moderate[2], moderate[3]];
  const above = byImportance.filter((t) => (level === "Easy" ? true : level === "Moderate" ? hard.includes(t) : false));
  const unconfirmed = above.filter((x) => x.unknown && !x.hit).map((x) => x.label);
  const extras = [
    yes("org_admin_approval") && "each customer's admin may need to approve the app",
    yes("multi_region_or_instance") && "setup differs by region or instance",
  ].filter(Boolean) as string[];

  const parts = [
    unconfirmed.length && `Couldn't confirm whether it needs ${unconfirmed.slice(0, 2).join(" or ")}.`,
    extras.length && `Also: ${extras.join("; ")}.`,
  ].filter(Boolean) as string[];
  const note = parts.join(" ");
  return note ? { difficulty: level, reason: `${reason} ${note}`, note: shorten(note, 160) } : { difficulty: level, reason };
}

/** Cut at a word boundary, with "…", so a long note never ends mid-word. */
function shorten(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cut.length).replace(/[\s.,:;]+$/, "") + "…";
}

// Difficulty from the checklist signals, by fixed rules (SPEC.md section 8). Code decides, not AI.
import type { Signals } from "./schemas";

export type Level = "Easy" | "Moderate" | "Hard";
const LEVELS: Level[] = ["Easy", "Moderate", "Hard"];

type Trigger = { hit: boolean; unknown: boolean; label: string };

export function difficultyFrom(s: Signals): { difficulty: Level; reason: string; note?: string } {
  const yes = (k: keyof Omit<Signals, "wait">) => s[k].value === "yes";
  const unk = (k: keyof Omit<Signals, "wait">) => s[k].value === "unknown";
  const waitUnknown = s.wait.value === "unknown";

  const hard: Trigger[] = [
    { hit: yes("paid_or_partner"), unknown: unk("paid_or_partner"), label: "a paid plan or partner program to register" },
    { hit: yes("security_assessment"), unknown: unk("security_assessment"), label: "a security assessment to launch" },
    { hit: s.wait.value === "over_14_days", unknown: waitUnknown, label: "a provider wait of over 2 weeks" },
  ];
  const moderate: Trigger[] = [
    { hit: yes("review_required"), unknown: unk("review_required"), label: "a provider review before launch" },
    { hit: yes("sensitive_scope_approval"), unknown: unk("sensitive_scope_approval"), label: "separate approval for sensitive scopes" },
    { hit: s.wait.value === "1_to_14_days", unknown: waitUnknown, label: "a provider wait of 1 day to 2 weeks" },
    { hit: yes("org_admin_approval"), unknown: unk("org_admin_approval"), label: "each customer's admin to approve the app" },
  ];

  const hits = (t: Trigger[]) => t.filter((x) => x.hit).map((x) => x.label);
  const base = hits(hard).length ? 2 : hits(moderate).length ? 1 : 0;
  const reason = hits(hard).length
    ? `Needs ${hits(hard).join(" and ")}.`
    : hits(moderate).length
      ? `Needs ${hits(moderate).join(" and ")}.`
      : "Self-serve registration, and no required review was found before users can connect.";

  // An unconfirmed answer that would make it harder raises difficulty one level (never more).
  const above = [moderate, hard].slice(base);
  const unconfirmed = above.flat().filter((x) => x.unknown && !x.hit).map((x) => x.label);
  if (!unconfirmed.length || base === 2) return { difficulty: LEVELS[base], reason };

  const raised = LEVELS[base + 1];
  const note = `Raised from ${LEVELS[base]}: couldn't confirm whether it needs ${unconfirmed[0]}.`;
  return { difficulty: raised, reason: `${reason} ${note}`, note: note.slice(0, 160) };
}

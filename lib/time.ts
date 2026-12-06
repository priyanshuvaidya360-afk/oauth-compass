// Turn free-text durations ("15–30 minutes", "Up to several months") into rough minutes for sorting.
// Unknown or unpublished waits sort last.
const UNIT: [RegExp, number][] = [
  [/min/, 1],
  [/hour|hr/, 60],
  [/business day|day/, 60 * 24],
  [/week/, 60 * 24 * 7],
  [/month/, 60 * 24 * 30],
];

export function roughMinutes(text: string): number {
  const s = text.toLowerCase();
  if (/^\s*(no |none|no extra|instant)/.test(s)) return 0;
  if (/unknown|not published|not stated|conflict|not estimated/.test(s)) return Number.POSITIVE_INFINITY;
  const unit = UNIT.find(([re]) => re.test(s))?.[1];
  if (!unit) return Number.POSITIVE_INFINITY;
  const nums = [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const n = nums.length ? Math.max(...nums) : /several|few/.test(s) ? 4 : 1;
  return n * unit;
}

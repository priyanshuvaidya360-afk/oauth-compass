// One wording for values the agent writes in many ways ("authorization_code",
// "Authorization Code Flow", …), so every guide reads the same. Used when a guide is
// generated and again when it is shown, so guides saved earlier are covered too.

/** Standard flow names. Hand-checked guides keep their own (already consistent) wording. */
export function flowLabel(raw: string, generated = true): string {
  if (!generated) return raw;
  const t = raw.toLowerCase().replace(/[_-]/g, " ");
  const flows: string[] = [];
  if (/authori[sz]ation code|auth code|\b3lo\b|web server flow/.test(t)) flows.push("Authorization code");
  if (/client credentials/.test(t)) flows.push("client credentials");
  if (/device (code|authori[sz]ation)/.test(t)) flows.push("device code");
  if (!flows.length) return "Not confirmed";
  const s = flows.join(" + ");
  return s[0].toUpperCase() + s.slice(1);
}

/** "Not stated" (agent) and "Not checked" (hand-checked) both mean nobody confirmed it. */
export function pkceLabel(raw: string): string {
  const t = raw.trim();
  if (!t || /^not (stated|checked|confirmed)|^unknown/i.test(t)) return "Not confirmed";
  return t;
}

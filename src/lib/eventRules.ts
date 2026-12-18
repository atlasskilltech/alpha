/**
 * Event settings an organiser sets in the admin (who may play, one entry per college, rules), shared by the
 * server (it checks every registration) and the pages (they show the settings and ask what is needed).
 */
export type Gender = "open" | "male" | "female" | "mixed";

export const GENDER_OPTIONS: [Gender, string][] = [
  ["open", "Open (anyone)"], ["male", "Boys only"], ["female", "Girls only"], ["mixed", "Mixed (boys + girls)"],
];

export const genderOf = (v: unknown): Gender => (v === "male" || v === "female" || v === "mixed" ? v : "open");

/** A player's gender as stored: "M", "F" or "" (not given). */
export function playerGender(v: unknown): "M" | "F" | "" {
  const s = String(v ?? "").trim().toLowerCase();
  if (s === "m" || s === "male") return "M";
  if (s === "f" || s === "female") return "F";
  return "";
}

interface EvLike { kind?: string; gender?: unknown; team_min?: number; team_max?: number }

/** The rule that applies: a solo event cannot be mixed, so "mixed" there means open. */
export function effectiveGender(ev: EvLike): Gender {
  const g = genderOf(ev.gender);
  return g === "mixed" && ev.kind !== "team" ? "open" : g;
}

/** Whether the registration form must ask each player's gender (only mixed teams need it). */
export const asksGender = (ev: EvLike) => effectiveGender(ev) === "mixed";

/** Short tag for cards: "Boys", "Girls", "Mixed · 1 boy + 1 girl", or "". */
export function genderTag(ev: EvLike): string {
  const g = effectiveGender(ev);
  if (g === "male") return "Boys";
  if (g === "female") return "Girls";
  if (g === "mixed") return ev.team_min === 2 && ev.team_max === 2 ? "Mixed · 1 boy + 1 girl" : "Mixed";
  return "";
}

/**
 * Fills in and checks the players' genders (captain first). For a boys-only or girls-only event a missing
 * gender is the event's; a mixed team needs every gender given, and a mixed pair exactly one of each.
 * Returns the genders to save, or throws the message to show.
 */
export function checkGenders(ev: EvLike, given: unknown[]): ("M" | "F" | "")[] {
  const g = effectiveGender(ev);
  const list = given.map(playerGender);
  if (g === "open") return list;
  if (g === "male" || g === "female") {
    const want = g === "male" ? "M" : "F";
    if (list.some((x) => x && x !== want)) throw new Error(`This event is for ${g === "male" ? "boys" : "girls"} only`);
    return list.map(() => want);
  }
  if (list.some((x) => !x)) throw new Error("Select Male or Female for every player (this is a mixed event)");
  const m = list.filter((x) => x === "M").length, f = list.length - m;
  if (list.length === 2 && m !== 1) throw new Error("A mixed pair must be 1 male + 1 female");
  if (!m || !f) throw new Error("A mixed team needs at least 1 male and 1 female player");
  return list;
}

/** Rules text: keeps line breaks, trims each line, at most n characters. */
export const cleanRules = (s: unknown, n = 8000) => String(s ?? "").replace(/\r\n?/g, "\n").split("\n")
  .map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);

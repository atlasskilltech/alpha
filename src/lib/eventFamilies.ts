/**
 * One card per event on the site: events that are categories of the same event (Spin and Smash: Men's Singles,
 * Women's Singles, Doubles) share a card, and the registration form asks which category. Each category is still its
 * own event in the admin (status, team size, cap, rules), and the form uses the chosen category's settings.
 * 13 cards: 7 indoor, 6 outdoor.
 */
export interface Family { key: string; name: string; sport: string; cats: Record<string, string> }

export const FAMILIES: Family[] = [
  { key: "spin-and-smash", name: "Spin and Smash", sport: "Table Tennis", cats: {
    "table-tennis-mens-singles": "Men's Singles", "table-tennis-womens-singles": "Women's Singles",
    "table-tennis-doubles": "Doubles (Men's / Women's / Mixed)" } },
  { key: "beyond-the-boundary", name: "Beyond the Boundary", sport: "Cricket", cats: {
    "cricket-9v9": "9v9" } },
  { key: "atlas-champions-league", name: "ATLAS Champions League", sport: "Football", cats: {
    "football-girls": "Girls (5-a-side)", "football-boys": "Boys (9-a-side)" } },
  { key: "rally-royale", name: "Rally Royale", sport: "Padel", cats: {
    "padel-mens-doubles": "Men's Doubles", "padel-mixed-doubles": "Mixed Doubles" } },
  { key: "dink-dynasty", name: "Dink Dynasty", sport: "Pickleball", cats: {
    "pickleball-mens-singles": "Men's Singles", "pickleball-mixed-doubles": "Mixed Doubles" } },
];

const BY_SLUG = new Map<string, Family>();
FAMILIES.forEach((f) => Object.keys(f.cats).forEach((s) => BY_SLUG.set(s, f)));

/** The card key an event belongs to: its family's key, or its own slug. */
export const cardKeyOf = (slug: string) => BY_SLUG.get(slug)?.key ?? slug;

interface Ev { slug: string; name: string; description?: string; group_name: string; reg_status?: string; status_label?: string; reg_open?: boolean | number }

export interface EventCard<E extends Ev = Ev> {
  key: string; name: string; sport: string; group_name: string;
  /** the categories in order; one entry with label "" for a single event */
  cats: { ev: E; label: string }[];
  reg_status: string; status_label: string; reg_open: boolean;
}

/** The event's own name without its category in brackets: "Pickle Palooza (Men's Singles)" -> "Pickle Palooza". */
const baseName = (name: string) => name.replace(/\s*\([^()]*\)\s*$/, "").trim();
/** The sport line without its category: "Pickleball — Men's Singles" -> "Pickleball". */
const baseSport = (desc?: string) => (desc || "").split(" — ")[0].trim();

const LABELS: Record<string, string> = { open: "Registration Open", coming_soon: "Coming Soon", closed: "Registration Closed" };

/** Groups the event list into cards, in list order (a family sits where its first category is). */
export function eventCards<E extends Ev>(events: E[]): EventCard<E>[] {
  const out: EventCard<E>[] = [], seen = new Map<string, EventCard<E>>();
  for (const ev of events) {
    const fam = BY_SLUG.get(ev.slug);
    const key = fam ? fam.key : ev.slug;
    let card = seen.get(key);
    if (!card) {
      // a family's card takes its name and sport from the admin's event (renames show at once); the list above is the fallback
      card = { key, name: fam ? baseName(ev.name || "") || fam.name : ev.name,
        sport: fam ? baseSport(ev.description) || fam.sport : ev.description || "", group_name: ev.group_name,
        cats: [], reg_status: "", status_label: "", reg_open: false };
      seen.set(key, card); out.push(card);
    }
    card.cats.push({ ev, label: fam ? fam.cats[ev.slug] : "" });
  }
  for (const c of out) { // the card's status: open if any category is open, else coming soon, else closed
    const st = c.cats.map((x) => x.ev.reg_status || "coming_soon");
    c.reg_status = st.includes("open") ? "open" : st.includes("coming_soon") ? "coming_soon" : "closed";
    c.status_label = c.cats.length === 1 ? c.cats[0].ev.status_label || LABELS[c.reg_status] : LABELS[c.reg_status];
    c.reg_open = c.cats.some((x) => Boolean(x.ev.reg_open));
  }
  return out;
}

/** One rules text for a card: each category's rules under its own heading. */
export function cardRules(card: EventCard<Ev & { rules?: string | null }>): string {
  if (card.cats.length === 1) return card.cats[0].ev.rules || "";
  return card.cats.map(({ ev, label }) => `${label}:\n${ev.rules || "- No rules yet."}`).join("\n");
}

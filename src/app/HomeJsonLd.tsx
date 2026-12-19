import { cacheLife } from "next/cache";
import { EVENT_CATALOG } from "@/lib/eventCatalog";
import { ORGANIZER, SITE_DESCRIPTION, SITE_URL, VENUE } from "@/lib/site";

/**
 * Structured data for Google (schema.org JSON-LD): the organiser, the website, the fest as a SportsEvent (when the
 * fest date is set in Admin → Countdown) and the list of events. Read from the database, refreshed every hour;
 * without the database (e.g. while building) it falls back to the built-in event list and leaves the date out.
 */
async function festFacts() {
  "use cache";
  cacheLife("hours");
  let events: { name: string; sport: string; group: string }[] = EVENT_CATALOG.filter((e) => e.start !== "hidden").map((e) => ({ name: e.name, sport: e.sport, group: e.group }));
  let start = "";
  try {
    const { getSetting, q } = await import("@/server/db");
    const rows = await q("SELECT name, description, group_name FROM alpha_events WHERE archived=0 AND reg_status<>'hidden' ORDER BY sort, id");
    if (rows.length) events = rows.map((r) => ({ name: String(r.name), sport: String(r.description || ""), group: String(r.group_name || "") }));
    const t = Number(await getSetting("countdown_target"));
    if (t > 0) start = new Date(t).toISOString();
  } catch {
    // no database here: keep the built-in list
  }
  return { events, start };
}

export async function HomeJsonLd() {
  const { events, start } = await festFacts();
  const place = {
    "@type": "Place", name: VENUE.name,
    address: { "@type": "PostalAddress", addressLocality: VENUE.locality, addressRegion: VENUE.region, addressCountry: VENUE.country },
  };
  const org = { "@type": "CollegeOrUniversity", "@id": `${SITE_URL}/#organizer`, name: ORGANIZER.name, url: ORGANIZER.url };
  const graph: Record<string, unknown>[] = [
    org,
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "ALPHA Sports Fest", alternateName: "ALPHA", inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organizer` } },
    { "@type": "ItemList", name: "ALPHA events", numberOfItems: events.length,
      itemListElement: events.map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.sport ? `${e.name} · ${e.sport}` : e.name })) },
  ];
  if (start) {
    graph.push({
      "@type": "SportsEvent", "@id": `${SITE_URL}/#fest`, name: "ALPHA · Intercollegiate Sports Fest", description: SITE_DESCRIPTION,
      startDate: start, eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: place, organizer: { "@id": `${SITE_URL}/#organizer` }, image: [`${SITE_URL}/opengraph-image`], url: SITE_URL,
      sport: [...new Set(events.map((e) => e.sport.split(/\s+[—-]\s+/)[0]).filter(Boolean))],
    });
  }
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

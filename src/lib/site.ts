/**
 * Site-wide facts for SEO: the address, the name and the words search engines and link previews show.
 * NEXT_PUBLIC_SITE_URL changes the address (default: the live site).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://alpha.atlasskilltech.app").replace(/\/+$/, "");
export const SITE_NAME = "ALPHA";
export const SITE_TITLE = "ALPHA · Intercollegiate Sports Fest · ATLAS SkillTech University, Mumbai";
export const SITE_DESCRIPTION =
  "ALPHA is the intercollegiate sports fest of ATLAS SkillTech University, Mumbai. Football, turf cricket, padel, pickleball, " +
  "table tennis, pool, BGMI, Valorant, FIFA, F1 simulator and more. College teams register through their CL, ACL or PRNC, " +
  "get a QR entry pass and follow the live leaderboard.";
export const SITE_KEYWORDS = [
  "ALPHA sports fest", "ALPHA ATLAS", "intercollegiate sports fest", "college sports fest Mumbai", "ATLAS SkillTech University",
  "sports fest 2027", "inter college tournament Mumbai", "football tournament", "turf cricket", "padel", "pickleball",
  "table tennis", "BGMI tournament", "Valorant tournament", "FIFA tournament", "esports Mumbai", "Rule the Game",
];
export const ORGANIZER = { name: "ATLAS SkillTech University", url: "https://atlasuniversity.edu.in" };
export const VENUE = { name: "ATLAS SkillTech University", locality: "Mumbai", region: "Maharashtra", country: "IN" };
export const THEME = "#03050a";

import type { Metadata } from "next";

/** A page's title, description, address and link preview. noindex: keep it out of search results (private pages). */
export function pageMeta(title: string, description: string, path: string, o: { noindex?: boolean } = {}): Metadata {
  const full = `${title} · ALPHA Sports Fest`;
  return {
    title, description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "en_IN", siteName: "ALPHA Sports Fest", url: path, title: full, description },
    twitter: { card: "summary_large_image", title: full, description },
    ...(o.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

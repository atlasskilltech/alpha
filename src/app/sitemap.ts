import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// The public pages. Private ones (admin, tickets, My Events, the registration form) are left out and blocked in robots.ts.
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]) =>
    ({ url: `${SITE_URL}${path}`, changeFrequency, priority });
  return [
    page("/", 1, "daily"),
    page("/leaderboard", 0.8, "hourly"),
    page("/register", 0.7, "weekly"),
    page("/prnc", 0.7, "weekly"),
    page("/rep", 0.6, "weekly"),
    page("/sponsors", 0.6, "monthly"),
  ];
}

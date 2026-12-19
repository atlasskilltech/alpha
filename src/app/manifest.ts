import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, THEME } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ALPHA · Intercollegiate Sports Fest",
    short_name: "ALPHA",
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: THEME,
    theme_color: THEME,
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}

import type { Metadata, Viewport } from "next";
import { preconnect, preload } from "react-dom";
import "./globals.css";
import { Motion } from "@/legacy/Motion";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TITLE, SITE_URL, ORGANIZER } from "@/lib/site";

// Search engines and link previews (WhatsApp, Instagram, LinkedIn, X). The share image is app/opengraph-image.tsx.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s · ALPHA Sports Fest" },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: ORGANIZER.name, url: ORGANIZER.url }],
  creator: ORGANIZER.name,
  publisher: ORGANIZER.name,
  category: "sports",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website", locale: "en_IN", url: "/", siteName: "ALPHA Sports Fest",
    title: SITE_TITLE, description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#03050a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const MEDIA_ORIGIN = new URL(process.env.NEXT_PUBLIC_MEDIA_BASE || "https://atlas-web-cdn.s3.ap-south-1.amazonaws.com").origin;

export default function RootLayout({ children }: LayoutProps<"/">) {
  preconnect(MEDIA_ORIGIN); // videos and photos come from S3: open the connection early
  // the two fonts of the first screen (ALPHA title and body text), fetched before the CSS asks for them
  preload("/static/fonts/anton-latin-400-normal.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  preload("/static/fonts/inter-latin-400-normal.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="en">
      <body>
        {children}
        <div className="curtain" aria-hidden="true" suppressHydrationWarning>
          <div className="curtain-logo">ALPHA</div>
          <div className="curtain-line" />
        </div>
        {/* coming from another page: keep the curtain down until this page can lift it (motion.js) */}
        <script dangerouslySetInnerHTML={{ __html: 'try{if(sessionStorage.getItem("alpha_wipe"))document.currentScript.previousElementSibling.classList.add("cover")}catch(e){}' }} />
        <Motion />
      </body>
    </html>
  );
}

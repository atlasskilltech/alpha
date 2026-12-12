import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Motion } from "@/legacy/Motion";

export const metadata: Metadata = {
  title: "ALPHA · Rule the Game · Sports Fest",
  description: "ALPHA Intercollegiate Sports Fest. Register for events, CL Meet, live leaderboard and QR entry.",
};

export const viewport: Viewport = {
  themeColor: "#03050a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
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

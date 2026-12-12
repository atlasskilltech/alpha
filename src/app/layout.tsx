import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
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
        <Suspense fallback={null}>
          <Motion />
        </Suspense>
      </body>
    </html>
  );
}

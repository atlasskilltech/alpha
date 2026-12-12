import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource/anton/400.css";
import "@fontsource/black-ops-one/400.css";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";
import { Cursor } from "@/components/site/Cursor";
import { Curtain } from "@/components/site/Curtain";
import { ToastProvider } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: { default: "ALPHA Sports Fest · Rule the Game", template: "%s · ALPHA Sports Fest" },
  description: "ALPHA Sports Fest: fifteen sports, one arena. Events, CL Meet, live leaderboard and QR entry passes.",
};

export const viewport: Viewport = {
  themeColor: "#04060c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full overflow-x-clip bg-ink antialiased">
      <body className="flex min-h-full flex-col overflow-x-hidden bg-ink print:bg-white font-sans text-[#e8ecf8]">
        <ToastProvider>
          {children}
          <Suspense fallback={null}>
            <Curtain />
          </Suspense>
          <Cursor />
        </ToastProvider>
      </body>
    </html>
  );
}

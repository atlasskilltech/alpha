import type { Metadata } from "next";
import Page from "@/legacy/pages/CursorDesignsPage";

export const metadata: Metadata = {
  title: "Mouse cursor · design options · ALPHA",
  robots: { index: false, follow: false },
};

export default function Route() {
  return <Page />;
}

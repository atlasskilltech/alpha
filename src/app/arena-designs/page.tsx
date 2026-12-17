import type { Metadata } from "next";
import Page from "@/legacy/pages/ArenaDesignsPage";

export const metadata: Metadata = {
  title: "Pick your arena · design options · ALPHA",
  robots: { index: false, follow: false },
};

export default function Route() {
  return <Page />;
}

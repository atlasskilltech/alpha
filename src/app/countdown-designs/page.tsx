import type { Metadata } from "next";
import Page from "@/legacy/pages/CountdownDesignsPage";

export const metadata: Metadata = {
  title: "Fest countdown · design options · ALPHA",
  robots: { index: false, follow: false },
};

export default function Route() {
  return <Page />;
}

import type { Metadata } from "next";
import Page from "@/legacy/pages/OrbitDesignsPage";

export const metadata: Metadata = {
  title: "ALPHA orbit · design options · ALPHA",
  robots: { index: false, follow: false },
};

export default function Route() {
  return <Page />;
}

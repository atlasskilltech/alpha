import type { Metadata } from "next";
import Page from "@/legacy/pages/MyEventsPage";

export const metadata: Metadata = { title: "My Events · ALPHA" };

export default function Route() {
  return <Page />;
}

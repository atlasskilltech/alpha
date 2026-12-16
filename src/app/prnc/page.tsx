import type { Metadata } from "next";
import Page from "@/legacy/pages/PrncPage";

export const metadata: Metadata = {
  title: "PRNC Registration · ALPHA",
  description: "PRNC (Participant Registration Non-Contingent): register your college for ALPHA Intercollegiate Sports Fest, add participants, review and submit.",
};

export default function Route() {
  return <Page />;
}

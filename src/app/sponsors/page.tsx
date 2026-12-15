import type { Metadata } from "next";
import Page from "@/legacy/pages/SponsorsPage";

export const metadata: Metadata = {
  title: "Sponsors · ALPHA",
  description: "Partner with ALPHA Intercollegiate Sports Fest: monetary, barter or dual sponsorship enquiries.",
};

export default function Route() {
  return <Page />;
}

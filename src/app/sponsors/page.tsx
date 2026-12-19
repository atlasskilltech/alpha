import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import Page from "@/legacy/pages/SponsorsPage";

export const metadata: Metadata = pageMeta("Sponsors", "Partner with ALPHA, the intercollegiate sports fest of ATLAS SkillTech University, Mumbai. Send a monetary, barter or dual sponsorship enquiry and reach thousands of college students.", "/sponsors");

export default function Route() {
  return <Page />;
}

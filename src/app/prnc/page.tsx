import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import Page from "@/legacy/pages/PrncPage";

export const metadata: Metadata = pageMeta("PRNC Registration", "PRNC (Participant Registration Non-Contingent): register your college for ALPHA, the intercollegiate sports fest at ATLAS SkillTech University, Mumbai, then add participants, review and submit.", "/prnc");

export default function Route() {
  return <Page />;
}

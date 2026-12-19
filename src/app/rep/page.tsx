import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import Page from "@/legacy/pages/RepPage";

export const metadata: Metadata = pageMeta("CL / ACL Portal", "College Leaders (CL) and Assistant College Leaders (ACL) log in here to register their college's players and teams for ALPHA, the intercollegiate sports fest at ATLAS SkillTech University, Mumbai.", "/rep");

export default function Route() {
  return <Page />;
}

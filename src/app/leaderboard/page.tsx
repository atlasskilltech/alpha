import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import Page from "@/legacy/pages/LeaderboardPage";

export const metadata: Metadata = pageMeta("Live Leaderboard", "Live points table and results of ALPHA, the intercollegiate sports fest at ATLAS SkillTech University, Mumbai: see which college is ruling the game.", "/leaderboard");

export default function Route() {
  return <Page />;
}

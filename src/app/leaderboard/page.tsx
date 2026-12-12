import type { Metadata } from "next";
import Page from "@/legacy/pages/LeaderboardPage";

export const metadata: Metadata = { title: "Leaderboard · ALPHA" };

export default function Route() {
  return <Page />;
}

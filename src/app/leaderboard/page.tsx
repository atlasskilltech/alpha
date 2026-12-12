import type { Metadata } from "next";
import { LeaderboardClient } from "@/components/leaderboard/LeaderboardClient";
import { PageShell, PageTitle } from "@/components/site/PageShell";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <PageShell wide>
      <PageTitle eyebrow="Live" title="Leaderboard">Scores update live during the fest. Find your rank with your Ref ID.</PageTitle>
      <LeaderboardClient />
    </PageShell>
  );
}

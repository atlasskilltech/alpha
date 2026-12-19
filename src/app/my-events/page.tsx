import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import Page from "@/legacy/pages/MyEventsPage";

export const metadata: Metadata = pageMeta("My Events", "See the ALPHA events you are registered for and get your QR entry passes.", "/my-events", { noindex: true });

export default function Route() {
  return <Page />;
}

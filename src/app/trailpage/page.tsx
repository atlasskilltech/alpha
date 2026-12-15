import type { Metadata } from "next";
import TrialHomePage from "@/legacy/pages/TrialHomePage";

/** Trial copy of the home page with the intro video. Not for search engines while it is being tried out. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Page() {
  return <TrialHomePage />;
}

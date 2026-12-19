import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import { Suspense } from "react";
import TicketPage from "@/legacy/pages/TicketPage";

export const metadata: Metadata = pageMeta("Your Ticket", "Your ALPHA QR entry pass.", "/my-events", { noindex: true });

async function Ticket({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TicketPage token={token} />;
}

export default function Route({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={null}>
      <Ticket params={params} />
    </Suspense>
  );
}

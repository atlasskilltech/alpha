import type { Metadata } from "next";
import { Suspense } from "react";
import TicketPage from "@/legacy/pages/TicketPage";

export const metadata: Metadata = { title: "Your ticket · ALPHA" };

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

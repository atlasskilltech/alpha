import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@/components/site/PageShell";
import { Spinner } from "@/components/ui/Card";
import { TicketView } from "@/components/ticket/TicketView";

export const metadata: Metadata = { title: "Entry Pass" };

async function Ticket({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TicketView token={token} />;
}

export default function TicketPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <PageShell className="print:p-0">
      <Suspense fallback={<div className="grid place-items-center py-24"><Spinner /></div>}>
        <Ticket params={params} />
      </Suspense>
    </PageShell>
  );
}

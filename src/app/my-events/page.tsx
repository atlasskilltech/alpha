import type { Metadata } from "next";
import { PageShell } from "@/components/site/PageShell";
import { MyEvents } from "@/components/ticket/MyEvents";

export const metadata: Metadata = { title: "My Events" };

export default function MyEventsPage() {
  return (
    <PageShell>
      <MyEvents />
    </PageShell>
  );
}

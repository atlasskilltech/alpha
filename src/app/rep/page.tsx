import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@/components/site/PageShell";
import { Spinner } from "@/components/ui/Card";
import { RepPortal } from "@/components/rep/RepPortal";

export const metadata: Metadata = { title: "CL / ACL Portal" };

export default function RepPage() {
  return (
    <PageShell wide>
      <Suspense fallback={<div className="grid place-items-center py-24"><Spinner /></div>}>
        <RepPortal />
      </Suspense>
    </PageShell>
  );
}

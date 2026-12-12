import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@/components/site/PageShell";
import { Spinner } from "@/components/ui/Card";
import { RegisterInfo } from "@/components/rep/RegisterInfo";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage() {
  return (
    <PageShell>
      <Suspense fallback={<div className="grid place-items-center py-24"><Spinner /></div>}>
        <RegisterInfo />
      </Suspense>
    </PageShell>
  );
}

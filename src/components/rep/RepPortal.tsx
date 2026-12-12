"use client";
import { useSearchParams } from "next/navigation";
import { PageTitle } from "@/components/site/PageShell";
import { useRep } from "@/components/site/useRep";
import { Spinner } from "@/components/ui/Card";
import { RepAuth } from "./RepAuth";
import { RepDashboard } from "./RepDashboard";

export function RepPortal() {
  const { me, loading } = useRep();
  const slug = useSearchParams().get("event") || undefined;
  if (loading) return <div className="grid place-items-center py-24"><Spinner /></div>;
  if (me) return <RepDashboard me={me} initialSlug={slug} />;
  return (
    <>
      <PageTitle eyebrow="College representatives" title={<>CL / ACL <span className="text-sky">Portal</span></>}>
        Each college&apos;s CL (Captain Lead) and ACL (Assistant Captain Lead) register their participants here.
        {slug === "cl-meet" && " Log in to register your college for the CL Meet."}
      </PageTitle>
      <RepAuth />
    </>
  );
}

import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import Page from "@/legacy/pages/RegisterPage";

export const metadata: Metadata = pageMeta("How to Register", "How to register for ALPHA: your college's CL, ACL or PRNC registers players and teams for each event, and every participant gets a QR entry pass by email.", "/register");

export default function Route() {
  return <Page />;
}

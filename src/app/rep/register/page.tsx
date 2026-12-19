import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import Page from "@/legacy/pages/RepPage";

export const metadata: Metadata = pageMeta("Register a Team", "Register players and teams for an ALPHA event from the CL / ACL portal.", "/rep/register", { noindex: true });

/** /rep/register?e=<card>: the registration form on a page of its own (same portal, register mode). */
export default function Route() {
  return <Page />;
}

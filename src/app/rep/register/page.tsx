import type { Metadata } from "next";
import Page from "@/legacy/pages/RepPage";

export const metadata: Metadata = { title: "Register · ALPHA" };

/** /rep/register?e=<card>: the registration form on a page of its own (same portal, register mode). */
export default function Route() {
  return <Page />;
}

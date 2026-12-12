import type { Metadata } from "next";
import Page from "@/legacy/pages/RepPage";

export const metadata: Metadata = { title: "CL / ACL portal · ALPHA" };

export default function Route() {
  return <Page />;
}

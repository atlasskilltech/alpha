import type { Metadata } from "next";
import Page from "@/legacy/pages/RegisterPage";

export const metadata: Metadata = { title: "Register · ALPHA" };

export default function Route() {
  return <Page />;
}

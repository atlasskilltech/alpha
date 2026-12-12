import type { Metadata } from "next";
import { AdminPage } from "@/legacy/pages/AdminPage";

export const metadata: Metadata = {
  title: { absolute: "Admin · ALPHA" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <AdminPage />;
}

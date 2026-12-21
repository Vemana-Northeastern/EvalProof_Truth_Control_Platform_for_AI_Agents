import type { Metadata } from "next";

import { Verifier } from "@/components/Verifier";
import { SiteFooter } from "@/components/site/Footer";
import { SiteHeader } from "@/components/site/Header";

export const metadata: Metadata = {
  title: "Verify receipts",
  description:
    "Recompute every hash in your session's receipt chain in your own browser, and watch an edit break it.",
};

export default function VerifyPage() {
  return (
    <>
      <SiteHeader />
      <Verifier />
      <SiteFooter />
    </>
  );
}

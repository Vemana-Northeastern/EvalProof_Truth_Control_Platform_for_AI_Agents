import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/site/Footer";
import { SiteHeader } from "@/components/site/Header";
import { TourPlayer } from "@/components/tour/TourPlayer";

export const metadata: Metadata = {
  title: "Guided tour",
  description:
    "A scripted, ten-step tour of how EvalProof checks a chatbot reply and guards an action.",
};

export default function TourPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative">
        <div
          aria-hidden="true"
          className="glow pointer-events-none absolute inset-x-0 top-0 h-80"
        />
        <div className="relative mx-auto max-w-6xl px-5 py-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-missing/50 bg-missing/10 px-3 py-1 text-xs font-semibold text-missing-strong dark:text-missing">
            <span aria-hidden="true">◆</span> Scripted tour, not the live app.{" "}
            <Link href="/#try" className="underline underline-offset-2">
              Start the live demo
            </Link>{" "}
            to use the real thing.
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">
            One reply, one refund, <span className="text-gradient">ten steps.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-slate-600 dark:text-slate-300">
            Follow a chatbot&apos;s reply from draft to customer, and a refund from request to
            receipt. Every step shows what EvalProof really does; the screens are drawn for the
            tour.
          </p>
          <div className="mt-12">
            <TourPlayer />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

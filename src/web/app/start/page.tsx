import type { Metadata } from "next";

import { SiteFooter } from "@/components/site/Footer";
import { SiteHeader } from "@/components/site/Header";
import { StartForm } from "@/components/StartForm";

export const metadata: Metadata = { title: "Start the live demo" };

const STEPS = [
  {
    n: "1",
    t: "Choose a role",
    d: "A customer of the sample shop, or a member of its support team.",
    c: "bg-lilac-100 text-lilac-700",
  },
  {
    n: "2",
    t: "Use it for real",
    d: "Messages go to Claude Haiku; every reply is reviewed by EvalProof's agents first.",
    c: "bg-peach-100 text-peach-700",
  },
  {
    n: "3",
    t: "Open the other side",
    d: "Open the other role in a new tab: both share the same sample company and conversation.",
    c: "bg-mint-100 text-mint-700",
  },
];

export default function StartPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative overflow-hidden">
        <div aria-hidden="true" className="pastel-mesh absolute inset-0" />
        <div aria-hidden="true" className="dot-bg absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="absolute -left-24 top-24 h-72 w-72 animate-blob rounded-full bg-lilac-200/60 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 bottom-24 h-72 w-72 animate-blob rounded-full bg-peach-100 blur-3xl [animation-delay:-6s]"
        />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-5 py-16 lg:grid-cols-[1fr_1.2fr] lg:py-24">
          <div className="animate-fade-up">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-lilac-700 dark:text-primary">
              Live demo
            </p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-ink sm:text-5xl dark:text-white">
              Two sides of one conversation.
            </h1>
            <p className="mt-5 text-lg text-muted dark:text-slate-300">
              Northwind Outfitters is an invented outdoor-clothing shop. Its chatbot runs on a real
              model, and EvalProof checks every reply and action against the shop&apos;s records
              before the customer sees it.
            </p>
            <ol className="mt-10 space-y-4">
              {STEPS.map((s, i) => (
                <li
                  key={s.n}
                  className="flex animate-fade-up gap-4 rounded-3xl border border-white bg-white/70 p-4 shadow-soft backdrop-blur dark:border-ink-700 dark:bg-ink-850/70"
                  style={{ animationDelay: `${150 + i * 120}ms` }}
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl font-mono text-sm font-bold ${s.c}`}
                  >
                    {s.n}
                  </span>
                  <span>
                    <span className="block font-semibold">{s.t}</span>
                    <span className="block text-sm text-muted dark:text-slate-400">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-xs text-muted dark:text-slate-400">
              Sessions live in server memory and end when you leave or the server restarts. A review
              takes several seconds because real models run for every reply.
            </p>
          </div>
          <div className="animate-fade-up [animation-delay:200ms]">
            <StartForm />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

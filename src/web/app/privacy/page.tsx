import type { Metadata } from "next";

import { SiteFooter } from "@/components/site/Footer";
import { SiteHeader } from "@/components/site/Header";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What EvalProof's demo site stores, what it sends to a model provider, and what it never asks for.",
};

const POINTS: { title: string; body: string }[] = [
  {
    title: "No real customer data",
    body: "The company (Northwind Outfitters), its orders and its customers are invented sample data. Nothing on this site comes from a real business.",
  },
  {
    title: "A display name, nothing else",
    body: "You choose a made-up display name to start. No email, phone number, password or real name is asked for, and names that look like an email address or a phone number are refused.",
  },
  {
    title: "Sessions live in memory and then disappear",
    body: "Your conversation, its records, traces and receipts are kept in the server's memory for your session only. They are gone when you end the session or the server restarts. Nothing is written to a database.",
  },
  {
    title: "What is sent to a model provider",
    body: "On the live site, the messages you type and the chatbot's drafts are sent to Anthropic's API so the chatbot (Claude Haiku) and the review agents can run. This uses an API key paid for by the author and held only in the hosting settings; this is disclosed in the repository. When the project runs locally, the same models are reached through the Claude command-line tool with no API key.",
  },
  {
    title: "One cookie, no tracking",
    body: "The site sets one session cookie so it can find your session. There are no analytics, advertising or tracking scripts. Your theme choice is kept in your browser's local storage.",
  },
  {
    title: "Please don't type personal details",
    body: "This is a demo. If you type something personal anyway, EvalProof's privacy check masks it in findings, but it still passes through the model provider on the live site.",
  },
];

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-5 py-16">
        <p className="font-mono text-xs uppercase tracking-widest text-primary-strong dark:text-primary">
          Privacy
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">
          What this site keeps, and what it never asks for
        </h1>
        <p className="mt-4 text-muted dark:text-slate-300">
          Short version: invented data, a made-up name, memory only, gone when you leave.
        </p>
        <ul className="mt-10 space-y-4">
          {POINTS.map((p, i) => (
            <li
              key={p.title}
              className="flex gap-4 rounded-2xl border border-lilac-100 p-5 dark:border-ink-700"
            >
              <span
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 font-mono text-sm text-primary-strong dark:text-primary"
              >
                {i + 1}
              </span>
              <div>
                <h2 className="font-semibold">{p.title}</h2>
                <p className="mt-1 text-sm text-muted dark:text-slate-400">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-xs text-muted dark:text-slate-400">Last updated 2026-12-20.</p>
      </main>
      <SiteFooter />
    </>
  );
}

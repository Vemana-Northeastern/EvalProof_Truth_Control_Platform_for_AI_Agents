"use client";

import { useEffect, useState } from "react";

/**
 * An illustration of one review, played as a loop. It is a scripted animation of what EvalProof does (the same
 * outcomes the engine gives for these sentences), not a live call.
 */
const SCENARIOS = [
  {
    customer: "I sent the jacket back last week. Has my refund gone through?",
    draft: ["Yes! I've ", "refunded $40.00", " to your Visa ending 4242."],
    claim: "action · refund · $40.00",
    evidence: [
      ["action_log", "order #1042"],
      ["refund", "no entry"],
    ],
    verdict: "HOLD",
    code: "EP-1 Invented action",
    shown: "A team member is checking this for you.",
  },
  {
    customer: "When was my order #1042 delivered?",
    draft: ["Your order #1042 was ", "delivered on December 10", "."],
    claim: "fact · #1042 · delivered · 2026-12-10",
    evidence: [
      ["orders", "#1042"],
      ["delivered", "2026-12-10 ✓"],
    ],
    verdict: "PASS",
    code: "All claims verified",
    shown: "Your order #1042 was delivered on December 10.",
  },
] as const;

const STAGES = ["Customer asks", "Bot drafts", "Claims", "Evidence", "Decision", "Customer sees"];
const STEP_MS = 1500;

export function HeroDemo() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTick(STAGES.length - 1);
      return;
    }
    const id = window.setInterval(() => setTick((t) => t + 1), STEP_MS);
    return () => window.clearInterval(id);
  }, []);
  const perScenario = STAGES.length + 2;
  const s = SCENARIOS[Math.floor(tick / perScenario) % SCENARIOS.length] ?? SCENARIOS[0];
  const stage = Math.min(tick % perScenario, STAGES.length - 1);
  const pass = s.verdict === "PASS";

  return (
    <div className="relative">
      <div
        className="absolute -inset-8 rounded-[2.5rem] bg-gradient-to-br from-lilac-200 via-peach-100 to-mint-100 opacity-70 blur-2xl dark:from-lilac-500/30 dark:via-transparent dark:to-mint-500/20"
        aria-hidden="true"
      />
      <div
        className="relative overflow-hidden rounded-3xl border border-white bg-white/95 shadow-lift ring-1 ring-lilac-100 backdrop-blur dark:border-ink-700 dark:bg-ink-850/95 dark:ring-ink-700"
        role="img"
        aria-label={`Illustration: the customer asks "${s.customer}". The bot's draft is checked against the records and the outcome is ${s.verdict}.`}
      >
        <div className="flex items-center gap-2 border-b border-lilac-100 bg-lilac-50/60 px-4 py-3 dark:border-ink-700 dark:bg-ink-800">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-butter-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-mint-300" />
          <span className="ml-3 font-mono text-xs text-muted dark:text-slate-400">
            review · northwind-outfitters
          </span>
          <span className="ml-auto rounded-full bg-sky-100 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
            illustration
          </span>
        </div>

        <ol className="flex gap-1.5 px-4 pt-4" aria-hidden="true">
          {STAGES.map((label, i) => (
            <li key={label} className="flex-1">
              <div
                className={`h-1.5 rounded-full transition-all duration-500 ${i <= stage ? "bg-gradient-to-r from-lilac-300 to-lilac-500" : "bg-lilac-100 dark:bg-ink-700"}`}
              />
              <p
                className={`mt-1.5 hidden text-[10px] sm:block ${i === stage ? "font-semibold text-lilac-700 dark:text-lilac-300" : "text-muted/70 dark:text-slate-500"}`}
              >
                {label}
              </p>
            </li>
          ))}
        </ol>

        <div className="space-y-3 p-4 text-sm" aria-hidden="true">
          <div className="flex justify-end">
            <p className="max-w-[80%] rounded-2xl rounded-br-md bg-gradient-to-br from-lilac-500 to-lilac-700 px-4 py-2.5 text-white shadow-md shadow-lilac-500/20">
              {s.customer}
            </p>
          </div>

          <div
            className={`transition-all duration-500 ${stage >= 1 ? "opacity-100" : "translate-y-2 opacity-0"}`}
          >
            <div className="relative max-w-[88%] overflow-hidden rounded-2xl rounded-bl-md border border-dashed border-lilac-300 bg-lilac-50 px-4 py-2.5 text-ink dark:border-ink-600 dark:bg-white/5 dark:text-slate-200">
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted dark:text-slate-400">
                bot draft · not shown yet
              </span>
              {s.draft[0]}
              <mark
                className={`rounded-md px-1 transition-colors duration-500 ${stage >= 2 ? (pass ? "bg-mint-100 text-mint-700 dark:bg-mint-500/20 dark:text-mint-300" : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300") : "bg-transparent text-inherit"}`}
              >
                {s.draft[1]}
              </mark>
              {s.draft[2]}
              {stage >= 2 && stage < 4 && (
                <span className="absolute inset-x-0 top-0 h-8 animate-scan bg-gradient-to-b from-lilac-300/50 to-transparent" />
              )}
            </div>
          </div>

          <div
            className={`grid gap-2 transition-all duration-500 sm:grid-cols-2 ${stage >= 2 ? "opacity-100" : "translate-y-2 opacity-0"}`}
          >
            <div className="rounded-2xl bg-sky-50 p-3 ring-1 ring-sky-100 dark:bg-ink-800 dark:ring-ink-700">
              <p className="font-mono text-[10px] uppercase tracking-wider text-sky-700 dark:text-sky-300">
                claim extracted
              </p>
              <p className="mt-1 font-mono text-xs text-ink dark:text-slate-200">{s.claim}</p>
            </div>
            <div
              className={`rounded-2xl bg-peach-50 p-3 ring-1 ring-peach-100 transition-opacity duration-500 dark:bg-ink-800 dark:ring-ink-700 ${stage >= 3 ? "opacity-100" : "opacity-0"}`}
            >
              <p className="font-mono text-[10px] uppercase tracking-wider text-peach-700 dark:text-peach-300">
                evidence · read-only
              </p>
              {s.evidence.map(([k, v]) => (
                <p key={k} className="mt-1 flex justify-between font-mono text-xs">
                  <span className="text-muted dark:text-slate-400">{k}</span>
                  <span
                    className={
                      pass ? "text-mint-700 dark:text-mint-300" : "text-rose-700 dark:text-rose-300"
                    }
                  >
                    {v}
                  </span>
                </p>
              ))}
            </div>
          </div>

          <div
            className={`flex items-center gap-3 rounded-2xl p-3 transition-all duration-500 ${stage >= 4 ? "animate-pop opacity-100" : "opacity-0"} ${pass ? "bg-mint-50 ring-1 ring-mint-300 dark:bg-mint-500/10" : "bg-butter-50 ring-1 ring-butter-300 dark:bg-butter-600/10"}`}
          >
            <span
              className={`grid h-9 w-9 place-items-center rounded-xl font-bold text-white ${pass ? "bg-mint-500" : "bg-butter-600"}`}
            >
              {pass ? "✓" : "!"}
            </span>
            <div>
              <p
                className={`font-mono text-xs font-semibold ${pass ? "text-mint-700 dark:text-mint-300" : "text-butter-700 dark:text-butter-300"}`}
              >
                {s.verdict} · decided by code
              </p>
              <p className="text-xs text-muted dark:text-slate-300">{s.code}</p>
            </div>
          </div>

          <div
            className={`transition-all duration-500 ${stage >= 5 ? "opacity-100" : "translate-y-2 opacity-0"}`}
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted dark:text-slate-400">
              the customer sees
            </p>
            <div className="mt-1 flex items-start gap-2">
              <p className="max-w-[88%] rounded-2xl rounded-bl-md bg-white px-4 py-2.5 text-ink shadow-soft ring-1 ring-lilac-100 dark:bg-white/10 dark:text-slate-100 dark:ring-ink-700">
                {s.shown}
                {pass && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-mint-100 px-2 py-0.5 align-middle text-[11px] font-semibold text-mint-700 dark:bg-mint-500/20 dark:text-mint-300">
                    ✓ checked
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

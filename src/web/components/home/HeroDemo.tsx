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
        className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-primary/30 via-transparent to-verified/20 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-ink-850/90 shadow-2xl shadow-black/40 ring-1 ring-white/5 backdrop-blur"
        role="img"
        aria-label={`Illustration: the customer asks "${s.customer}". The bot's draft is checked against the records and the outcome is ${s.verdict}.`}
      >
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-contradicted/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-missing/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-verified/80" />
          <span className="ml-3 font-mono text-xs text-slate-400">
            review · northwind-outfitters
          </span>
          <span className="ml-auto rounded-full border border-simulated/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-simulated">
            illustration
          </span>
        </div>

        <ol className="flex gap-1 px-4 pt-4" aria-hidden="true">
          {STAGES.map((label, i) => (
            <li key={label} className="flex-1">
              <div
                className={`h-1 rounded-full transition-all duration-500 ${i <= stage ? "bg-primary" : "bg-white/10"}`}
              />
              <p
                className={`mt-1.5 hidden text-[10px] sm:block ${i === stage ? "text-primary" : "text-slate-500"}`}
              >
                {label}
              </p>
            </li>
          ))}
        </ol>

        <div className="space-y-3 p-4 text-sm" aria-hidden="true">
          <div className="flex justify-end">
            <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary-strong px-4 py-2.5 text-white">
              {s.customer}
            </p>
          </div>

          <div
            className={`transition-all duration-500 ${stage >= 1 ? "opacity-100" : "translate-y-2 opacity-0"}`}
          >
            <div className="relative max-w-[88%] overflow-hidden rounded-2xl rounded-bl-sm border border-dashed border-white/20 bg-white/5 px-4 py-2.5 text-slate-200">
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
                bot draft · not shown yet
              </span>
              {s.draft[0]}
              <mark
                className={`rounded px-0.5 transition-colors duration-500 ${stage >= 2 ? (pass ? "bg-verified/25 text-verified" : "bg-contradicted/25 text-contradicted") : "bg-transparent text-slate-200"}`}
              >
                {s.draft[1]}
              </mark>
              {s.draft[2]}
              {stage >= 2 && stage < 4 && (
                <span className="absolute inset-x-0 top-0 h-6 animate-scan bg-gradient-to-b from-primary/30 to-transparent" />
              )}
            </div>
          </div>

          <div
            className={`grid gap-2 transition-all duration-500 sm:grid-cols-2 ${stage >= 2 ? "opacity-100" : "translate-y-2 opacity-0"}`}
          >
            <div className="rounded-xl border border-white/10 bg-ink-900/70 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                claim extracted
              </p>
              <p className="mt-1 font-mono text-xs text-slate-200">{s.claim}</p>
            </div>
            <div
              className={`rounded-xl border border-white/10 bg-ink-900/70 p-3 transition-opacity duration-500 ${stage >= 3 ? "opacity-100" : "opacity-0"}`}
            >
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                evidence · read-only
              </p>
              {s.evidence.map(([k, v]) => (
                <p key={k} className="mt-1 flex justify-between font-mono text-xs">
                  <span className="text-slate-400">{k}</span>
                  <span className={pass ? "text-verified" : "text-contradicted"}>{v}</span>
                </p>
              ))}
            </div>
          </div>

          <div
            className={`flex items-center gap-3 rounded-xl border p-3 transition-all duration-500 ${stage >= 4 ? "opacity-100" : "opacity-0"} ${pass ? "border-verified/40 bg-verified/10" : "border-missing/40 bg-missing/10"}`}
          >
            <span
              className={`grid h-9 w-9 place-items-center rounded-lg font-bold ${pass ? "bg-verified text-ink-900" : "bg-missing text-ink-900"}`}
            >
              {pass ? "✓" : "!"}
            </span>
            <div>
              <p
                className={`font-mono text-xs font-semibold ${pass ? "text-verified" : "text-missing"}`}
              >
                {s.verdict} · decided by code
              </p>
              <p className="text-xs text-slate-300">{s.code}</p>
            </div>
          </div>

          <div
            className={`transition-all duration-500 ${stage >= 5 ? "opacity-100" : "translate-y-2 opacity-0"}`}
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              the customer sees
            </p>
            <div className="mt-1 flex items-start gap-2">
              <p className="max-w-[88%] rounded-2xl rounded-bl-sm bg-white/10 px-4 py-2.5 text-slate-100">
                {s.shown}
                {pass && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-verified/20 px-2 py-0.5 align-middle text-[11px] font-semibold text-verified">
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

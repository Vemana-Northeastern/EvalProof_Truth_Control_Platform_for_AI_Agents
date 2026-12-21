"use client";

import { useEffect, useState } from "react";

/**
 * An illustration of the consent rule (ADR 0003): the customer confirms exact details, the confirmation is bound to
 * their hash, and a change after consent is refused. Scripted; the real gateway does the same in the live demo.
 */
const FRAMES = [
  { amount: "$40.00", state: "card" },
  { amount: "$40.00", state: "confirmed" },
  { amount: "$45.00", state: "changed" },
  { amount: "$45.00", state: "blocked" },
] as const;

export function ConsentDemo() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setI(3);
      return;
    }
    const id = window.setInterval(() => setI((x) => (x + 1) % (FRAMES.length + 1)), 1800);
    return () => window.clearInterval(id);
  }, []);
  const f = FRAMES[Math.min(i, FRAMES.length - 1)] ?? FRAMES[0];
  const changed = f.state === "changed" || f.state === "blocked";

  return (
    <div
      className="relative mx-auto max-w-md"
      role="img"
      aria-label="Illustration: a refund card for $40.00 is confirmed; the amount is then changed to $45.00 and the gateway blocks it as EP-5 No permission."
    >
      <div
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-ink-850"
        aria-hidden="true"
      >
        <div className="flex items-center justify-between">
          <p className="font-semibold">Confirm this refund</p>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-500 dark:bg-white/10 dark:text-slate-300">
            expires in 10:00
          </span>
        </div>
        <dl className="mt-4 space-y-2 font-mono text-sm">
          {[
            ["order", "#1042"],
            ["amount", f.amount],
            ["to", "visa ·· 4242"],
          ].map(([k, v]) => (
            <div
              key={k}
              className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-white/5"
            >
              <dt className="text-slate-500">{k}</dt>
              <dd className={k === "amount" && changed ? "font-semibold text-contradicted" : ""}>
                {v}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 truncate font-mono text-[11px] text-slate-500">
          consent hash · {changed ? "9c1e…77ad ≠ 4f0a…b21c" : "4f0a…b21c"}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <span className="rounded-lg border border-slate-200 py-2 text-center text-sm dark:border-white/15">
            Cancel
          </span>
          <span
            className={`rounded-lg py-2 text-center text-sm font-semibold transition ${f.state === "card" ? "bg-primary-strong text-white" : "bg-verified/20 text-verified"}`}
          >
            {f.state === "card" ? "Confirm" : "✓ Confirmed"}
          </span>
        </div>
      </div>
      <div
        className={`absolute -bottom-6 -right-4 rotate-2 rounded-xl border px-4 py-3 shadow-xl transition-all duration-500 ${f.state === "blocked" ? "border-contradicted/50 bg-contradicted-strong text-white opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}
        aria-hidden="true"
      >
        <p className="font-mono text-xs font-bold">✕ BLOCKED · EP-5 No permission</p>
        <p className="text-xs opacity-90">The amount changed after consent.</p>
      </div>
    </div>
  );
}

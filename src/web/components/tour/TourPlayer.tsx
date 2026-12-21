"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { buttonGhost, buttonPrimary, cx } from "../app/ui";
import { SCREENS } from "./screens";

export function TourPlayer() {
  const [i, setI] = useState(0);
  const n = SCREENS.length;
  const go = useCallback((d: number) => setI((x) => Math.min(n - 1, Math.max(0, x + d))), [n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const step = SCREENS[i] ?? SCREENS[0];
  if (step === undefined) return null;
  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      <ol aria-label="Tour steps" className="space-y-1">
        {SCREENS.map((s, k) => (
          <li key={s.title}>
            <button
              onClick={() => setI(k)}
              aria-current={k === i ? "step" : undefined}
              className={cx(
                "flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left text-sm transition",
                k === i
                  ? "bg-primary/10 text-ink dark:text-white"
                  : "text-muted dark:text-slate-400 hover:bg-lilac-50 dark:hover:bg-ink-800",
              )}
            >
              <span
                aria-hidden="true"
                className={cx(
                  "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[10px]",
                  k < i && "bg-verified text-ink-900",
                  k === i && "bg-primary-strong text-white",
                  k > i && "border border-lilac-200 dark:border-ink-600",
                )}
              >
                {k < i ? "✓" : k + 1}
              </span>
              {s.title}
            </button>
          </li>
        ))}
      </ol>
      <section aria-live="polite" aria-label={`Step ${i + 1} of ${n}`}>
        <div className="flex items-center justify-between">
          <p className="font-mono text-xs uppercase tracking-widest text-primary-strong dark:text-primary">
            Step {i + 1} of {n}
          </p>
          <div
            className="h-1.5 w-40 overflow-hidden rounded-full bg-lilac-100 dark:bg-ink-700"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-verified transition-all duration-500"
              style={{ width: `${((i + 1) / n) * 100}%` }}
            />
          </div>
        </div>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{step.title}</h2>
        <p className="mt-3 max-w-2xl text-muted dark:text-slate-300">{step.body}</p>
        <div key={i} className="mt-6 animate-fade-up">
          {step.screen}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={() => go(-1)} disabled={i === 0} className={buttonGhost}>
            ← Back
          </button>
          {i < n - 1 ? (
            <button onClick={() => go(1)} className={buttonPrimary}>
              Next →
            </button>
          ) : (
            <Link href="/#try" className={buttonPrimary}>
              Try the real thing →
            </Link>
          )}
          <span className="text-xs text-muted dark:text-slate-400">Tip: use the ← and → keys.</span>
        </div>
      </section>
    </div>
  );
}

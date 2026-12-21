import type { ReactNode } from "react";

import { Reveal } from "@/components/site/Reveal";

/** A moving connector: dots travel along it to show the direction of flow. Decorative. */
function Flow({
  vertical = false,
  tone = "lilac",
}: {
  vertical?: boolean;
  tone?: "lilac" | "mint" | "peach" | "rose" | "butter";
}) {
  const c = {
    lilac: "#a24c1d",
    mint: "#24623c",
    peach: "#c2410c",
    rose: "#b42335",
    butter: "#8a5a12",
  }[tone];
  return (
    <span
      aria-hidden="true"
      className={`flow-line block shrink-0 rounded-full ${vertical ? "mx-auto h-8 w-[3px]" : "h-[3px] w-full min-w-6"}`}
      style={{
        backgroundImage: `linear-gradient(${vertical ? "180deg" : "90deg"}, ${c} 0 40%, transparent 40% 100%)`,
        backgroundSize: vertical ? "3px 14px" : "14px 3px",
        opacity: 0.7,
        animationName: vertical ? "flow-y" : "flow-x",
      }}
    />
  );
}

function Node({
  title,
  sub,
  tone,
  children,
}: {
  title: string;
  sub?: string;
  tone: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl px-4 py-3 shadow-soft ring-1 transition hover:-translate-y-0.5 hover:shadow-lift ${tone}`}
    >
      <p className="text-sm font-semibold">{title}</p>
      {sub && <p className="mt-0.5 text-xs opacity-75">{sub}</p>}
      {children}
    </div>
  );
}

const T = {
  lilac:
    "bg-lilac-50 ring-lilac-200 text-lilac-700 dark:bg-lilac-500/10 dark:ring-lilac-500/30 dark:text-lilac-300",
  sky: "bg-sky-50 ring-sky-100 text-sky-700 dark:bg-sky-500/10 dark:ring-sky-500/30 dark:text-sky-300",
  peach:
    "bg-peach-50 ring-peach-100 text-peach-700 dark:bg-peach-500/10 dark:ring-peach-500/30 dark:text-peach-300",
  mint: "bg-mint-50 ring-mint-100 text-mint-700 dark:bg-mint-500/10 dark:ring-mint-500/30 dark:text-mint-300",
  butter:
    "bg-butter-50 ring-butter-100 text-butter-700 dark:bg-butter-600/10 dark:ring-butter-600/30 dark:text-butter-300",
  rose: "bg-rose-50 ring-rose-100 text-rose-700 dark:bg-rose-500/10 dark:ring-rose-500/30 dark:text-rose-300",
  white: "bg-white ring-lilac-100 text-ink dark:bg-ink-800 dark:ring-ink-700 dark:text-slate-100",
};

export function Architecture() {
  return (
    <Reveal>
      <div className="dot-bg relative overflow-hidden rounded-[2rem] bg-white/70 p-5 shadow-soft ring-1 ring-lilac-100 sm:p-8 dark:bg-ink-850 dark:ring-ink-700">
        <div className="grid items-center gap-4 lg:grid-cols-[150px_40px_170px_40px_1fr]">
          <div className="space-y-3">
            <Node title="Customer" sub="asks in the chat" tone={T.white} />
            <Node title="Staff" sub="tickets · traces · rules" tone={T.white} />
          </div>
          <div className="hidden lg:block">
            <Flow />
          </div>
          <div className="lg:hidden">
            <Flow vertical />
          </div>
          <Node
            title="Chatbot"
            sub="separate service · Claude Haiku · can only request actions"
            tone={T.sky}
          />
          <div className="hidden lg:block">
            <Flow tone="peach" />
          </div>
          <div className="lg:hidden">
            <Flow vertical tone="peach" />
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-lilac-50 via-white to-peach-50 p-4 ring-1 ring-lilac-200 dark:from-ink-800 dark:via-ink-850 dark:to-ink-800 dark:ring-ink-600">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lilac-700 dark:text-lilac-300">
              EvalProof review graph · LangGraph.js
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Node title="Coordinator" tone={T.lilac} />
              <Node title="Claim Extractor" tone={T.lilac} />
              <Node title="Privacy Scan" tone={T.lilac} />
            </div>
            <p className="mt-1 text-center font-mono text-[10px] text-muted dark:text-slate-500">
              run in parallel · join at a gate
            </p>
            <Flow vertical />
            <Node
              title="Evidence Finder"
              sub="read-only: records, action log, approved rules"
              tone={T.peach}
            />
            <Flow vertical tone="peach" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {["Fact", "Calculator", "Policy", "Action", "Privacy"].map((s) => (
                <Node key={s} title={s} tone={T.sky} />
              ))}
            </div>
            <Flow vertical tone="mint" />
            <Node title="Judge · plain code" sub="EP-1 … EP-10 · no model votes" tone={T.mint} />
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Node title="✓ PASS" sub="sent with a badge" tone={T.mint} />
              <Node title="↻ FIX" sub="back to the bot" tone={T.lilac} />
              <Node title="! HOLD" sub="ticket for staff" tone={T.butter} />
            </div>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Node
            title="Action gateway"
            sub="consent bound to a hash of the exact details · used once · expires"
            tone={T.rose}
          />
          <Node
            title="Receipt ledger"
            sub="every decision hash-chained · verifiable in the browser"
            tone={T.butter}
          />
          <Node
            title="Trace store"
            sub="every agent step and model call, with timings"
            tone={T.sky}
          />
        </div>
      </div>
    </Reveal>
  );
}

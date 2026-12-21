import type { ReactNode } from "react";

import { Reveal } from "@/components/site/Reveal";

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-primary-strong dark:text-primary">
      <span className="h-px w-6 bg-current" aria-hidden="true" />
      {children}
    </p>
  );
}

export function SectionHead({
  eyebrow,
  title,
  accent,
  lead,
  center = false,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  lead?: ReactNode;
  center?: boolean;
}) {
  return (
    <Reveal className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
        {title} {accent && <span className="text-gradient">{accent}</span>}
      </h2>
      {lead && <p className="mt-5 text-lg text-slate-600 dark:text-slate-300">{lead}</p>}
    </Reveal>
  );
}

export function Section({
  id,
  children,
  tone = "plain",
}: {
  id?: string;
  children: ReactNode;
  tone?: "plain" | "soft" | "dark";
}) {
  const bg =
    tone === "dark"
      ? "dark bg-ink-950 text-slate-100"
      : tone === "soft"
        ? "bg-slate-50 dark:bg-ink-850"
        : "";
  return (
    <section id={id} className={`scroll-mt-20 ${bg}`}>
      <div className="mx-auto max-w-6xl px-5 py-24 sm:py-28">{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10 dark:border-ink-700 dark:bg-ink-800 ${className}`}
    >
      {children}
    </div>
  );
}

export function Bar({
  label,
  value,
  low,
  high,
  text,
  tone,
}: {
  label: string;
  value: number;
  low?: number;
  high?: number;
  text: string;
  tone: "verified" | "primary" | "muted" | "contradicted" | "missing";
}) {
  const fill = {
    verified: "bg-verified",
    primary: "bg-primary",
    muted: "bg-slate-400 dark:bg-slate-600",
    contradicted: "bg-contradicted",
    missing: "bg-missing",
  }[tone];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-slate-600 dark:text-slate-300">{text}</span>
      </div>
      <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-ink-700">
        <div
          className={`h-full rounded-full ${fill}`}
          style={{ width: `${Math.max(value * 100, 0.6)}%` }}
        />
        {low !== undefined && high !== undefined && (
          <div
            className="absolute top-1/2 h-1 -translate-y-1/2 rounded bg-ink-900/60 dark:bg-white/70"
            style={{ left: `${low * 100}%`, width: `${Math.max((high - low) * 100, 0.4)}%` }}
            title="95% Wilson interval"
          />
        )}
      </div>
    </div>
  );
}

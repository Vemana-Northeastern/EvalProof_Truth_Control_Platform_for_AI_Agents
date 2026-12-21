import type { ReactNode } from "react";

import { Reveal } from "@/components/site/Reveal";

export function Eyebrow({
  children,
  tone = "lilac",
}: {
  children: ReactNode;
  tone?: "lilac" | "mint" | "peach" | "sky";
}) {
  const c = {
    lilac: "bg-lilac-100 text-lilac-700 dark:bg-lilac-500/15 dark:text-lilac-300",
    mint: "bg-mint-100 text-mint-700 dark:bg-mint-500/15 dark:text-mint-300",
    peach: "bg-peach-100 text-peach-700 dark:bg-peach-500/15 dark:text-peach-300",
    sky: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  }[tone];
  return (
    <p
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] ${c}`}
    >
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
  tone,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  lead?: ReactNode;
  center?: boolean;
  tone?: "lilac" | "mint" | "peach" | "sky";
}) {
  return (
    <Reveal className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <Eyebrow tone={tone ?? "lilac"}>{eyebrow}</Eyebrow>
      <h2 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl dark:text-white">
        {title} {accent && <span className="text-gradient">{accent}</span>}
      </h2>
      {lead && (
        <p className="mt-5 text-lg leading-relaxed text-muted dark:text-slate-300">{lead}</p>
      )}
    </Reveal>
  );
}

export function Section({
  id,
  children,
  tone = "plain",
  className = "",
}: {
  id?: string;
  children: ReactNode;
  tone?: "plain" | "white" | "lilac" | "mint" | "peach" | "dark";
  className?: string;
}) {
  const bg = {
    plain: "",
    white: "bg-white dark:bg-ink-850",
    lilac: "bg-lilac-50 dark:bg-ink-850",
    mint: "bg-mint-50 dark:bg-ink-850",
    peach: "bg-peach-50 dark:bg-ink-850",
    dark: "dark bg-ink-950 text-slate-100",
  }[tone];
  return (
    <section id={id} className={`relative scroll-mt-20 ${bg} ${className}`}>
      <div className="relative mx-auto max-w-6xl px-5 py-24 sm:py-32">{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-3xl border border-white bg-white/90 p-6 shadow-soft ring-1 ring-lilac-100 transition duration-300 hover:-translate-y-1 hover:shadow-lift dark:border-ink-700 dark:bg-ink-800 dark:ring-ink-700 ${className}`}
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
  tone: "mint" | "lilac" | "muted" | "rose" | "butter";
}) {
  const fill = {
    mint: "bg-gradient-to-r from-mint-300 to-mint-500",
    lilac: "bg-gradient-to-r from-lilac-300 to-lilac-500",
    muted: "bg-slate-300 dark:bg-slate-600",
    rose: "bg-gradient-to-r from-rose-300 to-rose-500",
    butter: "bg-gradient-to-r from-butter-300 to-butter-600",
  }[tone];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-muted dark:text-slate-300">{text}</span>
      </div>
      <div className="relative mt-2 h-3.5 overflow-hidden rounded-full bg-lilac-50 ring-1 ring-lilac-100 dark:bg-ink-700 dark:ring-ink-600">
        <div
          className={`grow-bar h-full rounded-full ${fill}`}
          style={{ width: `${Math.max(value * 100, 0.8)}%` }}
        />
        {low !== undefined && high !== undefined && (
          <div
            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded bg-ink/50 dark:bg-white/70"
            style={{ left: `${low * 100}%`, width: `${Math.max((high - low) * 100, 0.4)}%` }}
            title="95% Wilson interval"
          />
        )}
      </div>
    </div>
  );
}

/** Soft animated pastel shapes behind a section. Decorative only. */
export function Blobs({ className = "" }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <div className="absolute -left-24 top-10 h-80 w-80 animate-blob rounded-full bg-lilac-200/70 blur-3xl dark:bg-lilac-500/20" />
      <div className="absolute right-0 top-0 h-72 w-72 animate-blob rounded-full bg-peach-100 blur-3xl [animation-delay:-6s] dark:bg-peach-500/10" />
      <div className="absolute bottom-0 left-1/3 h-80 w-80 animate-blob rounded-full bg-mint-100 blur-3xl [animation-delay:-12s] dark:bg-mint-500/10" />
      <div className="absolute bottom-10 right-10 h-56 w-56 animate-blob rounded-full bg-sky-100 blur-3xl [animation-delay:-3s] dark:bg-sky-500/10" />
    </div>
  );
}

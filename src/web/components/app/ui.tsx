import type { ReactNode } from "react";

/** Shared pieces for the app screens. Status is always icon + word + colour, never colour alone. */

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export const money = (cents: unknown): string | null =>
  typeof cents === "number" ? `$${(cents / 100).toFixed(2)}` : null;

const OUTCOME = {
  PASS: {
    icon: "✓",
    word: "Pass",
    cls: "border-mint-300 bg-mint-100 text-mint-700 dark:border-verified/40 dark:bg-verified/10 dark:text-verified",
  },
  FIX: {
    icon: "↻",
    word: "Fix",
    cls: "border-lilac-300 bg-lilac-100 text-lilac-700 dark:border-primary/40 dark:bg-primary/10 dark:text-primary",
  },
  HOLD: {
    icon: "⏸",
    word: "Hold",
    cls: "border-butter-300 bg-butter-100 text-butter-700 dark:border-missing/40 dark:bg-missing/10 dark:text-missing",
  },
} as const;

export function OutcomeBadge({ outcome }: { outcome: "PASS" | "FIX" | "HOLD" }) {
  const o = OUTCOME[outcome];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide",
        o.cls,
      )}
    >
      <span aria-hidden="true">{o.icon}</span>
      {o.word}
    </span>
  );
}

const UNVERIFIABLE = { icon: "?", cls: "text-slate-500 dark:text-slate-400" };

const LABEL: Record<string, { icon: string; cls: string }> = {
  verified: { icon: "✓", cls: "text-mint-700 dark:text-verified" },
  contradicted: { icon: "✕", cls: "text-rose-700 dark:text-contradicted" },
  missing_data: { icon: "!", cls: "text-butter-700 dark:text-missing" },
  incomplete: { icon: "!", cls: "text-butter-700 dark:text-missing" },
  unverifiable: { icon: "?", cls: "text-slate-500 dark:text-slate-400" },
};

export function ClaimLabel({ label }: { label: string | null }) {
  const key = label ?? "unverifiable";
  const l = LABEL[key] ?? UNVERIFIABLE;
  return (
    <span
      className={cx("inline-flex items-center gap-1 font-mono text-[11px] font-semibold", l.cls)}
    >
      <span
        aria-hidden="true"
        className="grid h-4 w-4 place-items-center rounded-full border border-current text-[9px]"
      >
        {l.icon}
      </span>
      {key.replace("_", " ")}
    </span>
  );
}

const SEVERITY: Record<string, string> = {
  CRITICAL:
    "bg-rose-100 text-rose-700 ring-rose-300 dark:bg-contradicted/15 dark:text-contradicted dark:ring-contradicted/40",
  HIGH: "bg-peach-100 text-peach-700 ring-peach-300 dark:bg-missing/15 dark:text-missing dark:ring-missing/40",
  MEDIUM:
    "bg-butter-100 text-butter-700 ring-butter-300 dark:bg-primary/15 dark:text-primary dark:ring-primary/40",
  INFO: "bg-slate-500/10 text-slate-600 dark:text-slate-300 ring-slate-500/30",
};

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className={cx(
        "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider ring-1",
        SEVERITY[severity] ?? SEVERITY.INFO,
      )}
    >
      {severity}
    </span>
  );
}

export function SimulatedBadge() {
  return (
    <span
      title="Simulated conversation with invented sample data"
      className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:border-simulated/40 dark:bg-simulated/10 dark:text-simulated"
    >
      <span aria-hidden="true">◇</span> Simulated
    </span>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "rounded-3xl border border-white/80 bg-white/90 shadow-soft backdrop-blur dark:border-ink-700 dark:bg-ink-850",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Empty, loading and error states: an icon, what is going on, and the next thing to do. */
export function StateView({
  kind,
  title,
  children,
  action,
}: {
  kind: "empty" | "loading" | "error";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const icon = kind === "error" ? "!" : kind === "loading" ? "" : "✦";
  return (
    <div
      role={kind === "error" ? "alert" : undefined}
      aria-busy={kind === "loading" || undefined}
      className={cx(
        "flex flex-col items-center rounded-3xl border border-dashed px-6 py-12 text-center",
        kind === "error"
          ? "border-rose-300 bg-rose-50 dark:border-contradicted/50 dark:bg-contradicted/5"
          : "border-lilac-200 bg-gradient-to-b from-white to-lilac-50 dark:border-ink-600 dark:from-ink-850 dark:to-ink-850",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "grid h-14 w-14 animate-float place-items-center rounded-2xl text-2xl shadow-soft",
          kind === "error"
            ? "bg-rose-100 text-rose-700"
            : "bg-gradient-to-br from-lilac-100 via-peach-100 to-mint-100 text-lilac-700 dark:from-ink-700 dark:to-ink-800 dark:text-primary",
          kind === "loading" &&
            "animate-spin border-2 border-lilac-200 border-t-lilac-500 bg-transparent",
        )}
      >
        {icon}
      </span>
      <p className="mt-4 text-lg font-semibold">{title}</p>
      {children && (
        <div className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">{children}</div>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        "animate-shimmer rounded-2xl bg-[linear-gradient(90deg,#ebe6ff_0%,#f8f7fd_50%,#ebe6ff_100%)] bg-[length:200%_100%] dark:bg-[linear-gradient(90deg,#1d1c33_0%,#2a2847_50%,#1d1c33_100%)]",
        className,
      )}
    />
  );
}

export const buttonPrimary =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-lilac-500 to-[#9b6cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-lift transition duration-200 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lilac-300 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50";

export const buttonGhost =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-lilac-200 bg-white/80 px-4 py-2 text-sm font-medium text-ink shadow-soft transition duration-200 hover:-translate-y-0.5 hover:border-lilac-300 hover:text-lilac-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lilac-200 disabled:opacity-50 dark:border-ink-600 dark:bg-ink-800 dark:text-slate-200";

/** A small uppercase label above a panel's content. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cx(
        "font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-lilac-700/80 dark:text-primary/80",
        className,
      )}
    >
      {children}
    </p>
  );
}

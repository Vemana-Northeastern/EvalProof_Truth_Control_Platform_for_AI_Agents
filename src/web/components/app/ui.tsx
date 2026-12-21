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
    cls: "border-verified/40 bg-verified/10 text-verified-strong dark:text-verified",
  },
  FIX: {
    icon: "↻",
    word: "Fix",
    cls: "border-missing/40 bg-missing/10 text-missing-strong dark:text-missing",
  },
  HOLD: {
    icon: "⏸",
    word: "Hold",
    cls: "border-contradicted/40 bg-contradicted/10 text-contradicted-strong dark:text-contradicted",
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
  verified: { icon: "✓", cls: "text-verified-strong dark:text-verified" },
  contradicted: { icon: "✕", cls: "text-contradicted-strong dark:text-contradicted" },
  missing_data: { icon: "!", cls: "text-missing-strong dark:text-missing" },
  incomplete: { icon: "!", cls: "text-missing-strong dark:text-missing" },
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
    "bg-contradicted/15 text-contradicted-strong dark:text-contradicted ring-contradicted/40",
  HIGH: "bg-missing/15 text-missing-strong dark:text-missing ring-missing/40",
  MEDIUM: "bg-primary/15 text-primary-strong dark:text-primary ring-primary/40",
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
      className="inline-flex items-center gap-1 rounded-full border border-simulated/40 bg-simulated/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6b3fa0] dark:text-simulated"
    >
      <span aria-hidden="true">◇</span> Simulated
    </span>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-ink-700 dark:bg-ink-850",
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
  const icon = kind === "error" ? "!" : kind === "loading" ? "" : "◌";
  return (
    <div
      role={kind === "error" ? "alert" : undefined}
      aria-busy={kind === "loading" || undefined}
      className={cx(
        "flex flex-col items-center rounded-2xl border border-dashed px-6 py-12 text-center",
        kind === "error"
          ? "border-contradicted/50 bg-contradicted/5"
          : "border-slate-300 bg-slate-50/60 dark:border-ink-600 dark:bg-ink-850/50",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "grid h-12 w-12 place-items-center rounded-2xl text-xl",
          kind === "error" ? "bg-contradicted/15 text-contradicted" : "bg-primary/10 text-primary",
          kind === "loading" &&
            "animate-spin border-2 border-primary/30 border-t-primary bg-transparent",
        )}
      >
        {icon}
      </span>
      <p className="mt-4 font-semibold">{title}</p>
      {children && (
        <div className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">{children}</div>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-slate-200 dark:bg-ink-700", className)} />;
}

export const buttonPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary-strong px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary-strong/25 transition hover:bg-primary hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-ink-900";

export const buttonGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 dark:border-ink-600 dark:text-slate-200";

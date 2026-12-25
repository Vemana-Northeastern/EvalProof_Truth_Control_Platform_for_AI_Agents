"use client";

import { LiveChatNotice } from "@/components/site/LiveChatNotice";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type { SessionView } from "@/lib/types";

import { buttonGhost, cx, SimulatedBadge, Skeleton, StateView } from "./app/ui";
import { CustomerChat } from "./CustomerChat";
import { Logo } from "./site/Logo";
import { ThemeToggle } from "./site/ThemeToggle";
import { StaffPanel } from "./StaffPanel";

const ROLE = {
  customer: {
    label: "Customer view",
    icon: "💬",
    cls: "border-lilac-200 bg-lilac-100 text-lilac-700 dark:border-primary/40 dark:bg-primary/10 dark:text-primary",
  },
  staff: {
    label: "Staff console",
    icon: "🛡",
    cls: "border-peach-300 bg-peach-100 text-peach-700 dark:border-missing/40 dark:bg-missing/10 dark:text-missing",
  },
} as const;

/** The workspace in the role the visitor chose on the start page. Both roles share the session's sample company. */
export function Workspace() {
  const router = useRouter();
  const params = useSearchParams();
  const role = params.get("role") === "staff" ? "staff" : "customer";
  const [session, setSession] = useState<SessionView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; detail: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/session", { cache: "no-store" });
      if (response.status === 401) {
        router.push(`/start?role=${role}`);
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setSession((await response.json()) as SessionView);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "unknown error");
    }
  }, [router, role]);

  useEffect(() => {
    void refresh();
    void fetch("/api/health")
      .then((r) => r.json() as Promise<{ ok: boolean; detail: string }>)
      .then(setHealth)
      .catch(() => setHealth(null));
  }, [refresh]);

  async function end() {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/");
  }

  const r = ROLE[role];

  return (
    <div className="relative flex min-h-screen flex-col bg-canvas dark:bg-ink-950">
      <div
        aria-hidden="true"
        className="pastel-mesh pointer-events-none fixed inset-0 opacity-70"
      />
      <header className="sticky top-0 z-20 border-b border-white/70 bg-white/70 backdrop-blur-xl dark:border-ink-700 dark:bg-ink-900/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <Logo className="h-7 w-7" />
            <span className="hidden sm:inline">EvalProof</span>
          </Link>
          <span
            className="hidden h-6 w-px bg-lilac-200 sm:block dark:bg-ink-700"
            aria-hidden="true"
          />
          <span
            className={cx(
              "inline-flex animate-pop items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
              r.cls,
            )}
          >
            <span aria-hidden="true">{r.icon}</span>
            {r.label}
          </span>
          <span className="hidden items-center gap-2 rounded-full border border-white bg-white/80 px-3 py-1 text-xs text-muted shadow-soft lg:inline-flex dark:border-ink-700 dark:bg-ink-850 dark:text-slate-300">
            <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-mint-500" />
            {session?.company.name ?? "Northwind Outfitters"} ·{" "}
            {session?.company.custom ? "your data" : "sample data"}
          </span>
          <SimulatedBadge />
          {session && (
            <span className="hidden text-xs text-muted xl:inline dark:text-slate-400">
              as <strong className="text-ink dark:text-slate-200">{session.displayName}</strong>
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            <Link
              href={`/start?role=${role === "staff" ? "customer" : "staff"}`}
              className={cx(buttonGhost, "px-3 py-1.5")}
            >
              <span aria-hidden="true">⇄</span> Change role
            </Link>
            <Link href="/verify" className={cx(buttonGhost, "hidden px-3 py-1.5 md:inline-flex")}>
              Verify receipts
            </Link>
            <ThemeToggle />
            <button
              onClick={() => void end()}
              className="rounded-xl px-3 py-1.5 text-sm text-rose-700 transition hover:bg-rose-100 dark:text-contradicted dark:hover:bg-contradicted/10"
            >
              End session
            </button>
          </div>
        </div>
      </header>
      {health !== null && !health.ok && (
        <div role="alert" className="relative mx-auto mt-4 w-full max-w-7xl px-4">
          <p className="rounded-2xl border border-butter-300 bg-butter-100 p-3 text-sm text-butter-700 dark:border-missing/40 dark:bg-missing/10 dark:text-missing">
            <strong>The chatbot&apos;s model is not available right now.</strong> {health.detail}
          </p>
        </div>
      )}
      <main id="main" className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <LiveChatNotice className="mb-5" />
        {loadError !== null ? (
          <StateView
            kind="error"
            title="Your session could not be loaded"
            action={
              <button className={buttonGhost} onClick={() => void refresh()}>
                Try again
              </button>
            }
          >
            The server answered with {loadError}. If it keeps happening, start again from the start
            page.
          </StateView>
        ) : session === null ? (
          <div
            className="grid gap-4 lg:grid-cols-[1fr_320px]"
            aria-busy="true"
            aria-label="Loading your session"
          >
            <Skeleton className="h-[60vh]" />
            <Skeleton className="h-64" />
          </div>
        ) : role === "customer" ? (
          <CustomerChat session={session} onChange={refresh} />
        ) : (
          <StaffPanel session={session} onChange={refresh} />
        )}
      </main>
    </div>
  );
}

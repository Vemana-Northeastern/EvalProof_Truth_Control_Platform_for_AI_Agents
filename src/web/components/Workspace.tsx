"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type { SessionView } from "@/lib/types";

import { buttonGhost, cx, SimulatedBadge, Skeleton, StateView } from "./app/ui";
import { CustomerChat } from "./CustomerChat";
import { Logo } from "./site/Logo";
import { ThemeToggle } from "./site/ThemeToggle";
import { StaffPanel } from "./StaffPanel";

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
        router.push("/#try");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setSession((await response.json()) as SessionView);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "unknown error");
    }
  }, [router]);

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

  const roleLink = (name: "customer" | "staff", label: string, icon: string) => (
    <Link
      href={`/workspace?role=${name}`}
      aria-current={role === name ? "page" : undefined}
      className={cx(
        "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition",
        role === name
          ? "bg-white text-slate-900 shadow dark:bg-primary-strong dark:text-white"
          : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white",
      )}
    >
      <span aria-hidden="true">{icon}</span>
      {label}
    </Link>
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-ink-950">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur-md dark:border-ink-700 dark:bg-ink-900/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <Logo className="h-7 w-7" />
            <span className="hidden sm:inline">EvalProof</span>
          </Link>
          <span
            className="hidden h-6 w-px bg-slate-200 sm:block dark:bg-ink-700"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 dark:border-ink-700 dark:bg-ink-850 dark:text-slate-300">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-verified" />
            Northwind Outfitters · sample data
          </span>
          <SimulatedBadge />
          {session && (
            <span className="hidden text-xs text-slate-500 md:inline">
              Signed in as{" "}
              <strong className="text-slate-700 dark:text-slate-200">{session.displayName}</strong>
            </span>
          )}
          <nav
            aria-label="Role"
            className="ml-auto flex items-center rounded-xl bg-slate-100 p-1 dark:bg-ink-800"
          >
            {roleLink("customer", "Customer", "💬")}
            {roleLink("staff", "Staff", "🛡")}
          </nav>
          <Link href="/verify" className={cx(buttonGhost, "hidden px-3 py-1.5 md:inline-flex")}>
            Verify receipts
          </Link>
          <ThemeToggle />
          <button
            onClick={() => void end()}
            className="rounded-lg px-3 py-1.5 text-sm text-contradicted-strong transition hover:bg-contradicted/10 dark:text-contradicted"
          >
            End session
          </button>
        </div>
      </header>
      {health !== null && !health.ok && (
        <div role="alert" className="mx-auto mt-4 w-full max-w-7xl px-4">
          <p className="rounded-xl border border-missing/40 bg-missing/10 p-3 text-sm text-missing-strong dark:text-missing">
            <strong>The chatbot&apos;s model is not available right now.</strong> {health.detail}
          </p>
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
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
            The server answered with {loadError}. If it keeps happening, start a new session from
            the home page.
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

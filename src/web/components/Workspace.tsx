"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type { SessionView } from "@/lib/types";

import { CustomerChat } from "./CustomerChat";
import { StaffPanel } from "./StaffPanel";

export function Workspace() {
  const router = useRouter();
  const params = useSearchParams();
  const role = params.get("role") === "staff" ? "staff" : "customer";
  const [session, setSession] = useState<SessionView | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; detail: string } | null>(null);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/session", { cache: "no-store" });
    if (response.status === 401) {
      router.push("/");
      return;
    }
    setSession((await response.json()) as SessionView);
  }, [router]);

  useEffect(() => {
    void refresh();
    void fetch("/api/health")
      .then((r) => r.json() as Promise<{ ok: boolean; detail: string }>)
      .then(setHealth);
  }, [refresh]);

  async function end() {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/");
  }

  if (session === null) return <p className="p-6">Loading your session…</p>;

  const tab = (name: "customer" | "staff", label: string) => (
    <Link
      href={`/workspace?role=${name}`}
      aria-current={role === name ? "page" : undefined}
      className={`rounded-md px-3 py-1.5 text-sm font-medium ${
        role === name
          ? "bg-indigo-600 text-white"
          : "text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-4">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <Link href="/" className="font-semibold">
          EvalProof
        </Link>
        <span className="text-sm text-slate-500">
          Northwind Outfitters (sample company) · {session.displayName}
        </span>
        <nav className="ml-auto flex items-center gap-1" aria-label="Role">
          {tab("customer", "Customer")}
          {tab("staff", "Staff")}
          <Link
            href="/verify"
            className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Verify receipts
          </Link>
          <button
            onClick={() => void end()}
            className="rounded-md px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
          >
            End session
          </button>
        </nav>
      </header>
      {health !== null && !health.ok && (
        <p
          role="alert"
          className="mt-3 rounded-md bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          The chatbot&apos;s model is not available: {health.detail}
        </p>
      )}
      <main className="flex-1 py-4">
        {role === "customer" ? (
          <CustomerChat session={session} onChange={refresh} />
        ) : (
          <StaffPanel session={session} onChange={refresh} />
        )}
      </main>
    </div>
  );
}

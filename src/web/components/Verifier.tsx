"use client";

import { type Receipt, verifyChain, type VerifyResult } from "@evalproof/ledger";
import Link from "next/link";
import { useEffect, useState } from "react";

/** Verifies this session's receipt chain in the browser, with the same verifier the server uses. */
export function Verifier() {
  const [chain, setChain] = useState<Receipt[] | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [tampered, setTampered] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/receipts", { cache: "no-store" }).then(async (r) => {
      if (!r.ok) {
        setError("Start a session first.");
        return;
      }
      const body = (await r.json()) as { receipts: Receipt[] };
      setChain(body.receipts);
      setResult(await verifyChain(body.receipts));
    });
  }, []);

  async function tamper() {
    if (chain === null || chain.length === 0) return;
    const edited = chain.map((r, i) =>
      i === 0 ? { ...r, payload: { ...(r.payload as object), outcome: "PASS", edited: true } } : r,
    );
    setChain(edited);
    setTampered(true);
    setResult(await verifyChain(edited));
  }

  const broken = result?.firstBroken?.index ?? Number.POSITIVE_INFINITY;

  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <Link href="/workspace?role=staff" className="text-sm text-indigo-600 hover:underline">
        ← Back to the workspace
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">Verify receipts in your browser</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Every decision in this session was written as a receipt that includes the previous
        receipt&apos;s hash. This page recomputes every hash here, in your browser. The chain is
        tamper-evident: an edit is detectable, though deleting the whole chain is not prevented.
      </p>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {chain !== null && chain.length === 0 && (
        <p className="mt-4 text-sm text-slate-500">
          No receipts yet. Send a message as a customer first.
        </p>
      )}
      {result && chain && chain.length > 0 && (
        <>
          <p
            className={`mt-4 text-sm font-semibold ${result.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}`}
          >
            {result.ok
              ? `All ${chain.length} receipts verify.`
              : `Broken at receipt ${String(result.firstBroken?.seq)}: ${result.firstBroken?.reason ?? ""}`}
          </p>
          <ol className="mt-3 space-y-1 text-sm">
            {chain.map((r, i) => (
              <li key={r.seq} className="flex flex-wrap gap-2">
                <span
                  className={i < broken ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}
                >
                  {i < broken ? "✓" : "✕"}
                </span>
                <span>
                  #{r.seq} {r.kind} {r.subjectId}
                </span>
                <span className="break-all text-xs text-slate-500">{r.hash.slice(0, 20)}…</span>
              </li>
            ))}
          </ol>
          {!tampered && (
            <button
              onClick={() => void tamper()}
              className="mt-4 rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 dark:border-red-800 dark:text-red-300"
            >
              Try editing the first receipt (in this page only)
            </button>
          )}
        </>
      )}
    </main>
  );
}

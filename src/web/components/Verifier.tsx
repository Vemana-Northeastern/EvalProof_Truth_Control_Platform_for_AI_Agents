"use client";

import { type Receipt, verifyChain, type VerifyResult } from "@evalproof/ledger";
import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonGhost, buttonPrimary, cx, Panel, StateView } from "./app/ui";

/** Verifies this session's receipt chain in the browser, with the same verifier the server uses. */
export function Verifier() {
  const [chain, setChain] = useState<Receipt[] | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [tampered, setTampered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    void fetch("/api/receipts", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          setError("no-session");
          return;
        }
        const body = (await r.json()) as { receipts: Receipt[] };
        setChain(body.receipts);
        setResult(await verifyChain(body.receipts));
      })
      .catch(() => setError("network"));
  }, []);

  // Walk the chain one block at a time so the check is visible.
  useEffect(() => {
    if (chain === null) return;
    setShown(0);
    const t = setInterval(() => setShown((n) => (n >= chain.length ? n : n + 1)), 220);
    return () => clearInterval(t);
  }, [chain, result]);

  async function tamper() {
    if (chain === null || chain.length === 0) return;
    const edited = chain.map((r, i) =>
      i === 0 ? { ...r, payload: { ...(r.payload as object), outcome: "PASS", edited: true } } : r,
    );
    setChain(edited);
    setTampered(true);
    setResult(await verifyChain(edited));
  }

  async function restore() {
    const r = await fetch("/api/receipts", { cache: "no-store" });
    const body = (await r.json()) as { receipts: Receipt[] };
    setChain(body.receipts);
    setTampered(false);
    setResult(await verifyChain(body.receipts));
  }

  const broken = result?.firstBroken?.index ?? Number.POSITIVE_INFINITY;
  const done = chain !== null && shown >= chain.length;

  return (
    <main id="main" className="relative mx-auto max-w-5xl px-5 py-14">
      <div aria-hidden="true" className="glow pointer-events-none absolute inset-x-0 top-0 h-72" />
      <div className="relative">
        <p className="font-mono text-xs uppercase tracking-widest text-primary-strong dark:text-primary">
          Receipt verifier
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
          Check every decision, <span className="text-gradient">in your own browser.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-muted dark:text-slate-300">
          Each decision in your session was written as a receipt that carries the previous
          receipt&apos;s hash. This page downloads the chain and recomputes every hash here, with
          the same code the server uses. An edit anywhere breaks the chain from that point. Deleting
          the whole chain is not prevented; it is tamper-evident, not tamper-proof.
        </p>

        <div className="mt-10">
          {error === "no-session" ? (
            <StateView
              kind="empty"
              title="Start a session first"
              action={
                <Link href="/#try" className={buttonPrimary}>
                  Start the live demo
                </Link>
              }
            >
              Receipts belong to a session. Start one, send a message as the customer, and come
              back.
            </StateView>
          ) : error === "network" ? (
            <StateView kind="error" title="The receipts could not be downloaded">
              Check your connection and reload the page.
            </StateView>
          ) : chain === null || result === null ? (
            <StateView kind="loading" title="Downloading and checking the chain…" />
          ) : chain.length === 0 ? (
            <StateView
              kind="empty"
              title="No receipts yet"
              action={
                <Link href="/workspace?role=customer" className={buttonPrimary}>
                  Open the customer chat
                </Link>
              }
            >
              A receipt is written for every review and every action. Send a message as the customer
              first.
            </StateView>
          ) : (
            <>
              <Panel
                className={cx(
                  "flex flex-wrap items-center gap-4 p-5 transition",
                  done && (result.ok ? "border-verified/50" : "border-contradicted/60"),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "grid h-12 w-12 place-items-center rounded-2xl text-xl font-bold",
                    !done && "animate-pulse bg-primary/15 text-primary",
                    done && result.ok && "bg-verified/15 text-verified",
                    done && !result.ok && "bg-contradicted/15 text-contradicted",
                  )}
                >
                  {!done ? "…" : result.ok ? "✓" : "✕"}
                </span>
                <div role="status" className="min-w-0 flex-1">
                  <p className="text-lg font-semibold">
                    {!done
                      ? `Checking ${Math.min(shown + 1, chain.length)} of ${chain.length}…`
                      : result.ok
                        ? `All ${chain.length} receipts verify`
                        : `Broken at receipt #${String(result.firstBroken?.seq)}`}
                  </p>
                  <p className="text-sm text-muted dark:text-slate-400">
                    {done && !result.ok
                      ? result.firstBroken?.reason
                      : `Head ${result.head?.hash.slice(0, 16) ?? ""}… · recomputed locally with SHA-256`}
                  </p>
                </div>
                {!tampered ? (
                  <button
                    onClick={() => void tamper()}
                    className={cx(
                      buttonGhost,
                      "border-contradicted/50 text-contradicted-strong dark:text-contradicted",
                    )}
                  >
                    Try editing receipt #{chain[0]?.seq} (this page only)
                  </button>
                ) : (
                  <button onClick={() => void restore()} className={buttonGhost}>
                    Restore the real chain
                  </button>
                )}
              </Panel>

              <ol
                className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                aria-label="Receipt chain"
              >
                {chain.map((r, i) => {
                  const visible = i < shown;
                  const ok = i < broken;
                  return (
                    <li
                      key={`${r.seq}-${tampered ? "t" : "r"}`}
                      className={cx(
                        "relative rounded-2xl border p-4 font-mono text-[11px] transition-all duration-300",
                        !visible && "translate-y-2 opacity-30",
                        visible && ok && "border-verified/40 bg-verified/5",
                        visible && !ok && "border-contradicted/60 bg-contradicted/10",
                        !visible && "border-lilac-100 dark:border-ink-700",
                      )}
                    >
                      <div className="flex items-center justify-between font-sans text-sm">
                        <span className="font-semibold">
                          #{r.seq} · {r.kind}
                        </span>
                        <span
                          aria-label={visible ? (ok ? "verified" : "broken") : "not checked yet"}
                          className={cx(
                            visible && ok && "text-verified",
                            visible && !ok && "text-contradicted",
                          )}
                        >
                          {visible ? (ok ? "✓" : "✕") : "·"}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-sans text-xs text-muted dark:text-slate-400">
                        {r.subjectId}
                      </p>
                      <p className="mt-3 text-muted dark:text-slate-400">prev</p>
                      <p className="truncate">{r.prevHash.slice(0, 28)}…</p>
                      <p className="mt-1 text-muted dark:text-slate-400">hash</p>
                      <p className="truncate">{r.hash.slice(0, 28)}…</p>
                      {tampered && i === 0 && (
                        <p className="mt-2 rounded bg-contradicted/15 px-2 py-1 font-sans text-[11px] text-contradicted-strong dark:text-contradicted">
                          Edited here: outcome changed to PASS
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
              <p className="mt-6 text-xs text-muted dark:text-slate-400">
                Each block&apos;s <em>prev</em> must equal the hash of the block before it, and its
                own hash must match its contents. The first block points at a fixed genesis value.
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

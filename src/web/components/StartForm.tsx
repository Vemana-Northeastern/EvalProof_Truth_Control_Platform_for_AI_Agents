"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { buttonPrimary } from "./app/ui";

const SUGGESTED = ["Blue Heron", "Quiet Fox", "Night Owl", "Red Kite"];

export function StartForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ displayName: name }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setError(body.error ?? "Could not start a session. Please try again.");
        setBusy(false);
        return;
      }
      router.push("/workspace?role=customer");
    } catch {
      setError("The server did not answer. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={start}
      className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-white via-white to-primary/5 p-6 shadow-2xl shadow-primary-strong/10 sm:p-8 dark:from-ink-850 dark:via-ink-850 dark:to-primary-strong/15"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-verified/10 blur-3xl"
      />
      <div className="relative">
        <p className="font-mono text-xs uppercase tracking-widest text-primary-strong dark:text-primary">
          Live demo · real models
        </p>
        <label htmlFor="name" className="mt-2 block text-2xl font-semibold tracking-tight">
          Pick a display name and start
        </label>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Use a made-up name. No email, password or real name is asked for, and names with an @ or
          long numbers are refused.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="off"
            placeholder="e.g. Blue Heron"
            aria-describedby="name-hint"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/20 dark:border-ink-600 dark:bg-ink-900"
          />
          <button
            type="submit"
            disabled={busy || name.trim().length === 0}
            className={`${buttonPrimary} px-6 py-3 text-base`}
          >
            {busy ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
                Starting…
              </>
            ) : (
              <>Start with Northwind Outfitters →</>
            )}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Need one?</span>
          {SUGGESTED.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setName(s)}
              className="rounded-full border border-slate-300 px-2.5 py-1 text-slate-600 transition hover:border-primary hover:text-primary dark:border-ink-600 dark:text-slate-300"
            >
              {s}
            </button>
          ))}
        </div>
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-contradicted/10 px-3 py-2 text-sm text-contradicted-strong dark:text-contradicted"
          >
            {error}
          </p>
        )}
        <ul
          id="name-hint"
          className="mt-6 grid gap-3 border-t border-slate-200 pt-5 text-sm sm:grid-cols-3 dark:border-ink-700"
        >
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-primary">
              ①
            </span>
            <span>
              You start as the <strong>customer</strong>; switch to <strong>Staff</strong> any time.
            </span>
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-primary">
              ②
            </span>
            <span>Each reply is checked by the agents before you see it (about 10–40 s).</span>
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-primary">
              ③
            </span>
            <span>
              Your session has its own copy of the sample company and ends when you leave.
            </span>
          </li>
        </ul>
      </div>
    </form>
  );
}

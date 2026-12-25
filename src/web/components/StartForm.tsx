"use client";

import { LiveChatNotice } from "@/components/site/LiveChatNotice";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";

import { CompanyEditor } from "@/components/company/CompanyEditor";
import type { CompanyInput } from "@/lib/company";
import { SAMPLE_INPUT } from "@/lib/company-sample";

import { cx } from "./app/ui";

type Role = "customer" | "staff";

const EXAMPLES = ["Blue Heron", "Quiet Fox", "Night Owl", "Red Kite"];

const ROLES: {
  id: Role;
  title: string;
  who: string;
  what: string;
  points: string[];
  tone: string;
  ring: string;
  icon: string;
}[] = [
  {
    id: "customer",
    title: "Customer",
    who: "Shop at Northwind Outfitters",
    what: "Chat with the store's support bot. Every reply is checked against the records before you see it.",
    points: [
      "Ask about orders, refunds, cancellations",
      "See ✓ Checked and the proof behind it",
      "Confirm actions on an exact-details card",
    ],
    tone: "from-lilac-100 via-white to-sky-50 dark:from-ink-800 dark:via-ink-850 dark:to-ink-850",
    ring: "ring-lilac-500",
    icon: "💬",
  },
  {
    id: "staff",
    title: "Staff",
    who: "Work on the support team",
    what: "The team's console: held-reply tickets, findings with evidence, agent traces and the bot's fault switches.",
    points: [
      "Tickets for replies EvalProof held",
      "Every claim, finding and model call",
      "Make the bot misbehave on purpose",
    ],
    tone: "from-peach-100 via-white to-mint-50 dark:from-ink-800 dark:via-ink-850 dark:to-ink-850",
    ring: "ring-peach-500",
    icon: "🛡",
  },
];

function RoleCard({
  r,
  selected,
  onSelect,
}: {
  r: (typeof ROLES)[number];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cx(
        "group relative flex h-full flex-col rounded-3xl border bg-gradient-to-br p-5 text-left transition duration-300 hover:-translate-y-1 hover:shadow-lift focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lilac-200",
        r.tone,
        selected
          ? cx("border-transparent shadow-lift ring-2", r.ring)
          : "border-white shadow-soft dark:border-ink-700",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "absolute right-4 top-4 grid h-6 w-6 place-items-center rounded-full border-2 text-xs font-bold transition",
          selected
            ? "border-lilac-500 bg-lilac-500 text-white"
            : "border-slate-300 bg-white dark:border-ink-600 dark:bg-ink-800",
        )}
      >
        {selected ? "✓" : ""}
      </span>
      <span
        aria-hidden="true"
        className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl shadow-soft transition duration-300 group-hover:-rotate-6 group-hover:scale-110 dark:bg-ink-700"
      >
        {r.icon}
      </span>
      <span className="mt-4 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted dark:text-slate-400">
        {r.who}
      </span>
      <span className="mt-1 text-xl font-bold tracking-tight">{r.title}</span>
      <span className="mt-2 text-sm text-muted dark:text-slate-300">{r.what}</span>
      <ul className="mt-4 space-y-1.5 text-xs text-ink/80 dark:text-slate-300">
        {r.points.map((p) => (
          <li key={p} className="flex gap-2">
            <span aria-hidden="true" className="text-mint-700 dark:text-verified">
              ✓
            </span>
            {p}
          </li>
        ))}
      </ul>
    </button>
  );
}

/** Pick a made-up display name and a role (Customer or Staff), then enter the workspace in that role. */
export function StartForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState<string | null>(null);
  const [ownData, setOwnData] = useState(false);
  const [company, setCompany] = useState<CompanyInput>(SAMPLE_INPUT);

  useEffect(() => {
    // /start?role=staff (from the home page's role buttons) preselects that role.
    const wanted = new URLSearchParams(window.location.search).get("role");
    if (wanted === "staff" || wanted === "customer") setRole(wanted);
    void fetch("/api/session", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ displayName: string }>) : null))
      .then((s) => setExisting(s?.displayName ?? null))
      .catch(() => setExisting(null));
  }, []);

  const go = (r: Role) => router.push(`/workspace?role=${r}`);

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
        setError(body.error ?? "Could not start a session.");
        setBusy(false);
        return;
      }
      if (ownData) {
        const saved = await fetch("/api/company", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ company }),
        });
        if (!saved.ok) {
          const body = (await saved.json()) as { error?: string };
          setError(`Company data: ${body.error ?? "not valid."}`);
          setBusy(false);
          return;
        }
      }
      go(role);
    } catch {
      setError("The server could not be reached. Check your connection and try again.");
      setBusy(false);
    }
  }

  async function startOver() {
    await fetch("/api/session", { method: "DELETE" });
    setExisting(null);
  }

  const shell =
    "relative overflow-hidden rounded-[2rem] border border-white bg-white/85 p-6 text-left text-ink shadow-lift backdrop-blur sm:p-8 dark:border-ink-700 dark:bg-ink-850/90 dark:text-slate-100";

  if (existing !== null) {
    return (
      <div className={shell}>
        <div aria-hidden="true" className="pastel-mesh absolute inset-0 opacity-60" />
        <div className="relative">
          <LiveChatNotice className="mb-5" />
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-lilac-700 dark:text-primary">
            Welcome back
          </p>
          <h3 className="mt-2 text-2xl font-bold tracking-tight">Continue as {existing}</h3>
          <p className="mt-2 text-sm text-muted dark:text-slate-300">
            Your session is still open. Both roles share its sample company, so what a customer does
            shows up in the staff console.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => go(r.id)}
                className={cx(
                  "flex items-center gap-3 rounded-2xl border border-white bg-gradient-to-br p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift dark:border-ink-700",
                  r.tone,
                )}
              >
                <span aria-hidden="true" className="text-2xl">
                  {r.icon}
                </span>
                <span>
                  <span className="block font-semibold">Enter as {r.title}</span>
                  <span className="block text-xs text-muted dark:text-slate-400">{r.who}</span>
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startOver()}
            className="mt-4 text-sm text-muted underline-offset-4 hover:text-rose-700 hover:underline dark:text-slate-400"
          >
            Start over with a new name
          </button>
        </div>
      </div>
    );
  }

  const chosen = ROLES.find((r) => r.id === role) ?? ROLES[0];

  return (
    <form onSubmit={start} className={shell}>
      <div aria-hidden="true" className="pastel-mesh absolute inset-0 opacity-60" />
      <div className="relative">
        <LiveChatNotice className="mb-5" />
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-lilac-700 dark:text-primary">
          Live demo · real models
        </p>
        <h3 className="mt-2 text-2xl font-bold tracking-tight">1. Pick a display name</h3>
        <p className="mt-1 text-sm text-muted dark:text-slate-300">
          Make one up. No email, password or real name is asked for; names with an @ or long numbers
          are refused.
        </p>
        <label htmlFor="name" className="sr-only">
          Display name
        </label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          required
          placeholder="e.g. Blue Heron"
          autoComplete="off"
          className="mt-4 w-full rounded-2xl border border-lilac-200 bg-white px-4 py-3.5 text-base outline-none transition placeholder:text-slate-400 focus:border-lilac-500 focus:ring-4 focus:ring-lilac-200 dark:border-ink-600 dark:bg-ink-900 dark:focus:ring-primary/20"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted dark:text-slate-400">
          <span>Need one?</span>
          {EXAMPLES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setName(n)}
              className="rounded-full border border-lilac-200 bg-white px-3 py-1 text-ink transition hover:-translate-y-0.5 hover:border-lilac-500 hover:bg-lilac-50 dark:border-ink-600 dark:bg-ink-800 dark:text-slate-200"
            >
              {n}
            </button>
          ))}
        </div>

        <h3 className="mt-8 text-2xl font-bold tracking-tight">2. Choose the company</h3>
        <div role="radiogroup" aria-label="Company data" className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            {
              own: false,
              title: "Use the sample company",
              what: "Northwind Outfitters: two invented orders and a ready-made policy.",
            },
            {
              own: true,
              title: "Use my own company data",
              what: "Your own made-up shop: name, orders and policy. Invented data only.",
            },
          ].map((c) => (
            <button
              key={c.title}
              type="button"
              role="radio"
              aria-checked={ownData === c.own}
              onClick={() => setOwnData(c.own)}
              className={cx(
                "rounded-2xl border-2 p-4 text-left transition hover:-translate-y-0.5",
                ownData === c.own
                  ? "border-lilac-500 bg-lilac-50 shadow-soft dark:bg-lilac-500/10"
                  : "border-white bg-white shadow-soft dark:border-ink-700 dark:bg-ink-800",
              )}
            >
              <span className="block font-semibold">{c.title}</span>
              <span className="mt-1 block text-xs text-muted dark:text-slate-400">{c.what}</span>
            </button>
          ))}
        </div>
        {ownData && (
          <div className="mt-4 animate-fade-up">
            <CompanyEditor value={company} onChange={setCompany} />
          </div>
        )}

        <h3 className="mt-8 text-2xl font-bold tracking-tight">3. Choose your role</h3>
        <div role="radiogroup" aria-label="Role" className="mt-4 grid gap-4 sm:grid-cols-2">
          {ROLES.map((r) => (
            <RoleCard key={r.id} r={r} selected={role === r.id} onSelect={() => setRole(r.id)} />
          ))}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-lilac-500 via-peach-500 to-lilac-700 px-6 py-4 text-base font-semibold text-white shadow-lift transition duration-200 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lilac-300 disabled:opacity-60"
        >
          {busy ? (
            <>
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
              />
              Opening your workspace…
            </>
          ) : (
            <>
              Enter as {chosen?.title ?? "Customer"} <span aria-hidden="true">→</span>
            </>
          )}
        </button>
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-2xl bg-rose-100 px-4 py-2.5 text-sm text-rose-700 dark:bg-contradicted/10 dark:text-contradicted"
          >
            {error}
          </p>
        )}
        <p className="mt-4 text-center text-xs text-muted dark:text-slate-400">
          Both roles share one invented company per session. You can change role later without
          losing anything; staff can edit the company data in Bot settings.
        </p>
      </div>
    </form>
  );
}

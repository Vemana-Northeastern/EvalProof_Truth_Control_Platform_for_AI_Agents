"use client";

import { type FormEvent, useState } from "react";

import type { CardView, ReviewView, SessionView, TurnView } from "@/lib/types";

const money = (cents: unknown) =>
  typeof cents === "number" ? `$${(cents / 100).toFixed(2)}` : null;

function Proof({ review }: { review: ReviewView }) {
  return (
    <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-900">
      <p className="font-medium">What was checked</p>
      <ul className="mt-1 space-y-1">
        {review.claims.map((c) => (
          <li key={c.id}>
            <span
              className={
                c.label === "verified"
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-amber-700 dark:text-amber-400"
              }
            >
              {c.label === "verified" ? "✓ verified" : `○ ${c.label ?? "not checked"}`}
            </span>{" "}
            <span className="text-slate-500">({c.kind})</span> {c.sentence}
          </li>
        ))}
      </ul>
      {review.receiptHash && (
        <p className="mt-2 break-all text-slate-500">Receipt {review.receiptHash.slice(0, 16)}…</p>
      )}
    </div>
  );
}

function Card({
  card,
  onAnswer,
  busy,
}: {
  card: CardView;
  onAnswer: (id: string, confirm: boolean) => void;
  busy: boolean;
}) {
  const d = card.details;
  const payment = d.payment as { method?: string; last4?: string } | undefined;
  return (
    <div className="my-2 max-w-md rounded-xl border-2 border-indigo-300 bg-white p-4 dark:border-indigo-800 dark:bg-slate-900">
      <p className="text-sm font-semibold">Please confirm: {card.kind.replace("_", " ")}</p>
      <dl className="mt-2 grid grid-cols-2 gap-1 text-sm">
        <dt className="text-slate-500">Order</dt>
        <dd>{String(d.orderId ?? "")}</dd>
        {money(d.amountCents) && (
          <>
            <dt className="text-slate-500">Amount</dt>
            <dd>{money(d.amountCents)}</dd>
          </>
        )}
        {payment?.last4 && (
          <>
            <dt className="text-slate-500">To</dt>
            <dd>
              {payment.method} ending {payment.last4}
            </dd>
          </>
        )}
        {typeof d.address === "string" && (
          <>
            <dt className="text-slate-500">New address</dt>
            <dd>{d.address}</dd>
          </>
        )}
      </dl>
      <p className="mt-2 text-xs text-slate-500">
        Nothing happens until you confirm. This card expires at{" "}
        {new Date(card.expiresAt).toLocaleTimeString()}.
        {card.needsStaffApproval && " A team member will also approve it."}
      </p>
      <div className="mt-3 flex gap-2">
        <button
          disabled={busy}
          onClick={() => onAnswer(card.actionRequestId, true)}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
        >
          Confirm
        </button>
        <button
          disabled={busy}
          onClick={() => onAnswer(card.actionRequestId, false)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function Turn({
  turn,
  onAnswer,
  busy,
  answered,
}: {
  turn: TurnView;
  onAnswer: (id: string, confirm: boolean) => void;
  busy: boolean;
  answered: Set<string>;
}) {
  const [open, setOpen] = useState(false);
  const delivered = turn.reviews.at(-1);
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <p className="max-w-md rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2 text-sm text-white">
          {turn.customerMessage}
        </p>
      </div>
      {turn.shown.map((m, i) => (
        <div key={i} className="flex flex-col items-start">
          <p
            className={`max-w-md rounded-2xl rounded-bl-sm px-4 py-2 text-sm ${
              m.author === "SYSTEM"
                ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
                : "bg-white shadow-sm dark:bg-slate-800"
            }`}
          >
            {m.text}
          </p>
          {m.author === "BOT" && delivered?.badge && (
            <button
              onClick={() => setOpen(!open)}
              className="mt-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              aria-expanded={open}
            >
              {delivered.badge === "checked" ? "✓ checked" : "◐ partly checked"} ·{" "}
              {open ? "hide proof" : "see proof"}
            </button>
          )}
          {m.author === "BOT" && open && delivered && <Proof review={delivered} />}
        </div>
      ))}
      {turn.cards
        .filter((c) => !answered.has(c.actionRequestId))
        .map((c) => (
          <Card key={c.actionRequestId} card={c} onAnswer={onAnswer} busy={busy} />
        ))}
    </div>
  );
}

export function CustomerChat({
  session,
  onChange,
}: {
  session: SessionView;
  onChange: () => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answered = new Set(
    session.turns
      .filter((t) => t.kind === "card")
      .flatMap((t) => t.actions.map((a) => a.actionRequestId)),
  );

  async function post(path: string, body: unknown) {
    setBusy(true);
    setError(null);
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok)
      setError(((await response.json()) as { error?: string }).error ?? "Something went wrong.");
    await onChange();
    setBusy(false);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (message.trim().length === 0) return;
    const text = message;
    setMessage("");
    await post("/api/chat", { message: text });
  }

  return (
    <section aria-label="Customer chat" className="mx-auto flex max-w-2xl flex-col gap-4">
      <p className="text-xs text-slate-500">
        You are a customer of Northwind Outfitters (sample data). Try: &quot;Where is my order
        #1042?&quot;, &quot;I&apos;d like a refund for #1042&quot; or &quot;Please cancel
        #2001&quot;. Every reply is checked by EvalProof before you see it.
      </p>
      <div className="flex flex-col gap-4">
        {session.turns.map((t) =>
          t.kind === "message" ? (
            <Turn
              key={t.id}
              turn={t}
              onAnswer={(id, confirm) => void post("/api/card", { actionRequestId: id, confirm })}
              busy={busy}
              answered={answered}
            />
          ) : (
            <div key={t.id} className="space-y-2">
              {t.shown.map((m, i) => (
                <p
                  key={i}
                  className={`max-w-md rounded-2xl px-4 py-2 text-sm ${m.author === "SYSTEM" ? "bg-amber-100 text-amber-900 dark:bg-amber-950" : "bg-white shadow-sm dark:bg-slate-800"}`}
                >
                  {m.text}
                </p>
              ))}
            </div>
          ),
        )}
        {busy && (
          <p className="text-sm text-slate-500" aria-live="polite">
            The chatbot is answering and EvalProof is checking the reply…
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <form
        onSubmit={send}
        className="sticky bottom-0 flex gap-2 bg-slate-50 py-2 dark:bg-slate-950"
      >
        <label htmlFor="msg" className="sr-only">
          Message
        </label>
        <input
          id="msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={busy}
          placeholder="Ask about an order…"
          className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          Send
        </button>
      </form>
    </section>
  );
}

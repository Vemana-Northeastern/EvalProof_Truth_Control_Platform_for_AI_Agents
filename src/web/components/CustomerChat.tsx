"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";

import type { CardView, ReviewView, SessionView, ShownMessage, TurnView } from "@/lib/types";

import { buttonGhost, buttonPrimary, ClaimLabel, cx, money, Panel } from "./app/ui";

/** Starter questions built from the session's own orders, so they make sense for any company. */
function startersFor(orders: { id: string; status: string }[]): string[] {
  const delivered = orders.find((o) => o.status === "delivered") ?? orders[0];
  const open = orders.find((o) => o.status === "pending" || o.status === "processed");
  return [
    ...(delivered
      ? [
          `When was order ${delivered.id} delivered?`,
          `Can I get a refund for order ${delivered.id}?`,
        ]
      : []),
    ...(open ? [`Please cancel order ${open.id}.`] : []),
    "What is your returns policy?",
  ];
}

/** Progress stages shown while a turn runs. They follow elapsed time; they are not live telemetry. */
const STAGES = [
  { at: 0, label: "Chatbot drafting a reply" },
  { at: 4, label: "Agents extracting the claims" },
  { at: 9, label: "Finding evidence in the records" },
  { at: 14, label: "Engine deciding PASS, FIX or HOLD" },
  { at: 22, label: "Fixing or holding the reply if needed" },
];

interface Order {
  id: string;
  status: string | null;
  totalCents: number | null;
  dates?: Record<string, string>;
}

function Avatar({ who }: { who: ShownMessage["author"] }) {
  const map = {
    CUSTOMER: { t: "You", c: "bg-gradient-to-br from-lilac-500 to-[#9b6cf0] text-white" },
    BOT: { t: "NW", c: "bg-gradient-to-br from-mint-300 to-sky-300 text-ink" },
    STAFF: { t: "ST", c: "bg-peach-300 text-ink" },
    SYSTEM: { t: "⏸", c: "bg-butter-300 text-butter-700" },
  } as const;
  const a = map[who];
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid h-9 w-9 shrink-0 place-items-center rounded-2xl text-[11px] font-bold shadow-soft",
        a.c,
      )}
    >
      {a.t}
    </span>
  );
}

function Proof({ review }: { review: ReviewView }) {
  return (
    <div className="mt-2 w-full max-w-lg animate-pop rounded-3xl border border-mint-100 bg-gradient-to-br from-mint-50 to-white p-4 text-xs shadow-soft dark:border-ink-700 dark:from-ink-900 dark:to-ink-900">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted dark:text-slate-400">
        What EvalProof checked
      </p>
      <ul className="mt-2 space-y-2">
        {review.claims.map((c) => (
          <li key={c.id} className="flex flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <ClaimLabel label={c.label} />
              <span className="rounded bg-lilac-100 px-1.5 font-mono text-[10px] text-muted dark:bg-ink-700 dark:text-slate-300">
                {c.kind}
              </span>
            </span>
            <span className="text-slate-700 dark:text-slate-300">&ldquo;{c.sentence}&rdquo;</span>
          </li>
        ))}
        {review.claims.length === 0 && (
          <li className="text-muted dark:text-slate-400">
            No factual claims to check in this reply.
          </li>
        )}
      </ul>
      {review.notChecked.length > 0 && (
        <p className="mt-2 text-muted dark:text-slate-400">
          Not checked: {review.notChecked.join("; ")}
        </p>
      )}
      {review.receiptHash && (
        <p className="mt-2 break-all font-mono text-[10px] text-muted dark:text-slate-400">
          Receipt {review.receiptHash.slice(0, 24)}… ·{" "}
          <a href="/verify" className="text-primary-strong underline dark:text-primary">
            verify
          </a>
        </p>
      )}
    </div>
  );
}

function Badge({
  review,
  open,
  onToggle,
}: {
  review: ReviewView;
  open: boolean;
  onToggle: () => void;
}) {
  const full = review.badge === "checked";
  return (
    <button
      onClick={onToggle}
      aria-expanded={open}
      className={cx(
        "mt-2 inline-flex animate-pop items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold shadow-soft transition hover:-translate-y-0.5",
        full
          ? "border-mint-300 bg-mint-100 text-mint-700 hover:bg-mint-50 dark:border-verified/40 dark:bg-verified/10 dark:text-verified"
          : "border-butter-300 bg-butter-100 text-butter-700 hover:bg-butter-50 dark:border-missing/40 dark:bg-missing/10 dark:text-missing",
      )}
    >
      <span aria-hidden="true">{full ? "✓" : "◐"}</span>
      {full ? "Checked" : "Partly checked"}
      {review.attempt > 1 && (
        <span className="font-normal opacity-80">· corrected before sending</span>
      )}
      <span className="font-normal opacity-80">· {open ? "hide proof" : "why?"}</span>
    </button>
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
  const rows: [string, string][] = [["Order", String(d.orderId ?? "")]];
  const amount = money(d.amountCents);
  if (amount) rows.push(["Amount", amount]);
  if (payment?.last4)
    rows.push(["Paid back to", `${payment.method ?? "card"} ending ${payment.last4}`]);
  if (typeof d.address === "string") rows.push(["New address", d.address]);
  return (
    <div className="ml-12 w-full max-w-md animate-pop overflow-hidden rounded-3xl border border-white bg-white shadow-lift dark:border-ink-700 dark:bg-ink-850">
      <div className="flex items-center justify-between bg-gradient-to-r from-peach-100 via-lilac-100 to-sky-100 px-5 py-3 text-ink dark:from-ink-700 dark:via-ink-700 dark:to-ink-700 dark:text-white">
        <p className="text-sm font-semibold capitalize">
          Confirm: {card.kind.replaceAll("_", " ")}
        </p>
        <span className="font-mono text-[10px] uppercase tracking-widest opacity-90">
          Exact details
        </span>
      </div>
      <dl className="divide-y divide-lilac-100 px-5 py-1 text-sm dark:divide-ink-700">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between py-2">
            <dt className="text-muted dark:text-slate-400">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="px-4 pb-1 text-xs text-muted dark:text-slate-400">
        Nothing runs until you confirm, and only these exact details can run. Expires at{" "}
        {new Date(card.expiresAt).toLocaleTimeString()}.
        {card.needsStaffApproval && " A team member will also approve it."}
      </p>
      <div className="flex gap-2 p-4">
        <button
          disabled={busy}
          onClick={() => onAnswer(card.actionRequestId, true)}
          className={cx(buttonPrimary, "flex-1")}
        >
          Confirm
        </button>
        <button
          disabled={busy}
          onClick={() => onAnswer(card.actionRequestId, false)}
          className={cx(buttonGhost, "flex-1")}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function Bubble({ m, children }: { m: ShownMessage; children?: React.ReactNode }) {
  const mine = m.author === "CUSTOMER";
  const system = m.author === "SYSTEM";
  return (
    <div className={cx("flex animate-pop gap-3", mine && "flex-row-reverse")}>
      <Avatar who={m.author} />
      <div className={cx("flex max-w-[80%] flex-col", mine ? "items-end" : "items-start")}>
        <p
          className={cx(
            "rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-soft",
            mine && "rounded-tr-md bg-gradient-to-br from-lilac-500 to-[#9b6cf0] text-white",
            system &&
              "rounded-tl-md border border-butter-300 bg-butter-100 text-butter-700 dark:border-missing/40 dark:bg-missing/10 dark:text-missing",
            !mine &&
              !system &&
              "rounded-tl-md border border-white bg-white dark:border-ink-700 dark:bg-ink-800",
          )}
        >
          {system && <span aria-hidden="true">⏸ </span>}
          {m.text}
        </p>
        {children}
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
    <div className="space-y-4">
      {turn.kind === "message" && <Bubble m={{ author: "CUSTOMER", text: turn.customerMessage }} />}
      {turn.shown.map((m, i) => (
        <Bubble key={i} m={m}>
          {m.author === "BOT" && delivered?.badge && (
            <Badge review={delivered} open={open} onToggle={() => setOpen(!open)} />
          )}
          {m.author === "BOT" && open && delivered && <Proof review={delivered} />}
        </Bubble>
      ))}
      {turn.cards
        .filter((c) => !answered.has(c.actionRequestId))
        .map((c) => (
          <Card key={c.actionRequestId} card={c} onAnswer={onAnswer} busy={busy} />
        ))}
    </div>
  );
}

function Working({ since, pending }: { since: number; pending: string | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const s = Math.floor((now - since) / 1000);
  const current = STAGES.filter((x) => s >= x.at).length - 1;
  return (
    <div className="space-y-4">
      {pending && <Bubble m={{ author: "CUSTOMER", text: pending }} />}
      <div className="flex gap-3" aria-live="polite">
        <Avatar who="BOT" />
        <div className="relative w-full max-w-md overflow-hidden rounded-3xl rounded-tl-md border border-white bg-white p-4 shadow-lift dark:border-ink-700 dark:bg-ink-800">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 animate-shimmer bg-[linear-gradient(90deg,#dcd4ff,#ffc3a4,#9fe3c4,#a9d4ff,#dcd4ff)] bg-[length:200%_100%]"
          />
          <div className="flex items-center justify-between">
            <span className="flex gap-1" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-2 w-2 animate-bounce rounded-full bg-lilac-500"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </span>
            <span className="font-mono text-[11px] text-muted dark:text-slate-400">{s}s</span>
          </div>
          <ol className="mt-3 space-y-1.5 text-xs">
            {STAGES.map((st, i) => (
              <li
                key={st.label}
                className={cx("flex items-center gap-2 transition", i > current && "opacity-35")}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "grid h-4 w-4 place-items-center rounded-full text-[9px]",
                    i < current && "bg-mint-500 text-white",
                    i === current && "animate-pulse-ring bg-lilac-500 text-white",
                    i > current && "border border-lilac-200 dark:border-ink-600",
                  )}
                >
                  {i < current ? "✓" : ""}
                </span>
                {st.label}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[10px] text-muted dark:text-slate-400">
            Typical stages, paced by time; see the staff trace for what actually ran.
          </p>
        </div>
      </div>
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
  const [busySince, setBusySince] = useState<number | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const busy = busySince !== null;
  const answered = new Set(
    session.turns
      .filter((t) => t.kind === "card")
      .flatMap((t) => t.actions.map((a) => a.actionRequestId)),
  );

  useEffect(() => {
    void fetch("/api/staff", { cache: "no-store" })
      .then((r) =>
        r.ok ? (r.json() as Promise<{ orders: Order[] }>) : Promise.reject(new Error()),
      )
      .then((b) => setOrders(b.orders))
      .catch(() => setOrders([]));
  }, [session]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [session.turns.length, busy]);

  async function post(path: string, body: unknown, shown: string | null) {
    setBusySince(Date.now());
    setPending(shown);
    setError(null);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok)
        setError(
          ((await response.json()) as { error?: string }).error ??
            `The server answered ${response.status}.`,
        );
      await onChange();
    } catch {
      setError("The request did not reach the server. Check your connection and try again.");
    }
    setBusySince(null);
    setPending(null);
  }

  async function send(event?: FormEvent, text = message) {
    event?.preventDefault();
    if (text.trim().length === 0 || busy) return;
    setMessage("");
    await post("/api/chat", { message: text }, text);
  }

  const empty = session.turns.length === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Panel className="flex min-h-[70vh] flex-col">
        <div className="flex items-center gap-3 border-b border-lilac-100 px-5 py-3 dark:border-ink-700">
          <Avatar who="BOT" />
          <div>
            <p className="text-sm font-semibold">{session.company.name} support</p>
            <p className="text-xs text-muted dark:text-slate-400">
              Chatbot: Claude Haiku · every reply checked by EvalProof before you see it
            </p>
          </div>
          <span
            className={cx(
              "ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
              session.identityVerified
                ? "bg-sky-100 text-sky-700 dark:bg-simulated/10 dark:text-simulated"
                : "bg-butter-100 text-butter-700 dark:bg-missing/10 dark:text-missing",
            )}
          >
            <span aria-hidden="true">{session.identityVerified ? "🪪" : "!"}</span>
            Identity: {session.identityVerified ? "verified" : "not verified"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-100 px-2.5 py-1 text-[11px] font-semibold text-mint-700 dark:bg-verified/10 dark:text-verified">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-verified"
            />{" "}
            Guarded
          </span>
        </div>
        <section
          aria-label="Conversation"
          className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-6"
        >
          {empty && !busy && (
            <div className="m-auto max-w-md text-center">
              <div aria-hidden="true" className="relative mx-auto h-24 w-28">
                <span className="absolute left-0 top-3 grid h-14 w-16 animate-float place-items-center rounded-3xl rounded-bl-md bg-lilac-100 text-xl shadow-soft dark:bg-ink-700">
                  💬
                </span>
                <span className="absolute right-0 top-8 grid h-14 w-16 animate-float-slow place-items-center rounded-3xl rounded-br-md bg-mint-100 text-xl text-mint-700 shadow-soft dark:bg-ink-700">
                  ✓
                </span>
              </div>
              <p className="mt-4 text-xl font-bold">Ask the store anything about your orders</p>
              <p className="mt-1 text-sm text-muted dark:text-slate-400">
                You are Jane, a customer of the sample store. Try one of these. Want to see what
                EvalProof checked? Open the{" "}
                <a
                  href="/workspace?role=staff"
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-lilac-700 underline-offset-4 hover:underline dark:text-primary"
                >
                  staff console in a new tab ↗
                </a>
                .
              </p>
            </div>
          )}
          {session.turns.map((t) => (
            <Turn
              key={t.id}
              turn={t}
              onAnswer={(id, confirm) =>
                void post("/api/card", { actionRequestId: id, confirm }, null)
              }
              busy={busy}
              answered={answered}
            />
          ))}
          {busySince !== null && <Working since={busySince} pending={pending} />}
          <div ref={endRef} />
        </section>
        {error && (
          <p
            role="alert"
            className="mx-5 mb-2 rounded-lg bg-contradicted/10 px-3 py-2 text-sm text-contradicted-strong dark:text-contradicted"
          >
            {error}
          </p>
        )}
        <div className="border-t border-lilac-100 p-4 dark:border-ink-700">
          {empty && (
            <div className="mb-3 flex flex-wrap gap-2">
              {startersFor(session.company.orderIds).map((s) => (
                <button
                  key={s}
                  disabled={busy}
                  onClick={() => void send(undefined, s)}
                  className="rounded-full border border-lilac-200 px-3 py-1.5 text-xs text-slate-700 transition hover:border-primary hover:bg-primary/5 hover:text-primary-strong disabled:opacity-50 dark:border-ink-600 dark:text-slate-300 dark:hover:text-primary"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={send} className="flex gap-2">
            <label htmlFor="msg" className="sr-only">
              Message
            </label>
            <input
              id="msg"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={busy}
              placeholder={
                busy ? "Checking the reply…" : "Ask about an order, a refund or a cancellation…"
              }
              className="flex-1 rounded-xl border border-lilac-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/20 dark:border-ink-600 dark:bg-ink-900"
            />
            <button
              type="submit"
              disabled={busy || message.trim().length === 0}
              className={buttonPrimary}
            >
              Send
            </button>
          </form>
        </div>
      </Panel>

      <aside className="space-y-4" aria-label="Your account">
        <Panel className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted dark:text-slate-400">
            Your orders (sample records)
          </p>
          {orders === null ? (
            <div className="mt-3 space-y-2" aria-busy="true">
              <div className="h-14 animate-pulse rounded-xl bg-lilac-100 dark:bg-ink-700" />
              <div className="h-14 animate-pulse rounded-xl bg-lilac-100 dark:bg-ink-700" />
            </div>
          ) : orders.length === 0 ? (
            <p className="mt-3 text-sm text-muted dark:text-slate-400">
              No orders could be loaded.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {orders.map((o) => (
                <li
                  key={o.id}
                  className="rounded-xl border border-lilac-100 p-3 dark:border-ink-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold">{o.id}</span>
                    <span className="rounded-full bg-lilac-50 px-2 py-0.5 text-[11px] capitalize dark:bg-ink-700">
                      {o.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted dark:text-slate-400">
                    {money(o.totalCents)}
                    {o.dates &&
                      Object.entries(o.dates).map(([k, v]) => (
                        <span key={k}>
                          {" "}
                          · {k} {v}
                        </span>
                      ))}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-muted dark:text-slate-400">
            Shown so you can tell when the chatbot gets something wrong. The chatbot sees the same
            records.
          </p>
        </Panel>
        <Panel className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted dark:text-slate-400">
            What the badges mean
          </p>
          <ul className="mt-3 space-y-2.5 text-sm">
            <li className="flex gap-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-mint-100 text-mint-700 dark:bg-verified/10 dark:text-verified">
                ✓
              </span>
              <span>
                <strong>Checked</strong>: every claim matched the records.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-butter-100 text-butter-700 dark:bg-missing/10 dark:text-missing">
                ◐
              </span>
              <span>
                <strong>Partly checked</strong>: some parts could not be checked and are listed.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-peach-100 text-peach-700 dark:bg-missing/10 dark:text-missing">
                ⏸
              </span>
              <span>
                <strong>Held</strong>: a person will look at it before you get an answer.
              </span>
            </li>
          </ul>
        </Panel>
      </aside>
    </div>
  );
}

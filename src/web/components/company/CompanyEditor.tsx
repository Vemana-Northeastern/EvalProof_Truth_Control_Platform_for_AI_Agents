"use client";

import type { CompanyInput } from "@/lib/company";

type Order = CompanyInput["orders"][number];
type Status = Order["status"];
const STATUSES: Status[] = ["pending", "processed", "shipped", "delivered", "cancelled"];

const field =
  "w-full rounded-xl border border-lilac-200 bg-white px-2.5 py-2 text-sm outline-none transition focus:border-lilac-500 focus:ring-2 focus:ring-lilac-200 dark:border-ink-600 dark:bg-ink-900";
const label =
  "font-mono text-[10px] font-semibold uppercase tracking-wider text-muted dark:text-slate-400";

/** The warning shown wherever visitors can enter their own company data. */
export function InventedDataWarning() {
  return (
    <p
      role="note"
      className="rounded-2xl bg-butter-100 px-4 py-3 text-sm text-butter-700 ring-1 ring-butter-300 dark:bg-butter-600/15 dark:text-butter-300 dark:ring-butter-600/40"
    >
      <strong>Use invented data only.</strong> Do not enter real customer names, emails, phone
      numbers, card numbers or anything confidential. Data stays in this session&apos;s server
      memory and is deleted when the session ends.
    </p>
  );
}

/** Edits a made-up company: its name, a few orders, and a policy built from fields the checks understand. */
export function CompanyEditor({
  value,
  onChange,
}: {
  value: CompanyInput;
  onChange: (next: CompanyInput) => void;
}) {
  const setOrder = (i: number, patch: Partial<Order>) =>
    onChange({ ...value, orders: value.orders.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const addOrder = () => {
    const used = new Set(value.orders.map((o) => o.id));
    let n = 3001;
    while (used.has(`#${n}`)) n += 1;
    onChange({
      ...value,
      orders: [
        ...value.orders,
        {
          id: `#${n}`,
          item: "New item",
          priceDollars: 25,
          status: "pending",
          ordered: "2026-12-15",
          shipped: "",
          delivered: "",
          cardLast4: "4242",
        },
      ],
    });
  };
  const p = value.policy;
  const setPolicy = (patch: Partial<CompanyInput["policy"]>) =>
    onChange({ ...value, policy: { ...p, ...patch } });
  const toggleStatus = (s: Status) =>
    setPolicy({
      cancellableStatuses: p.cancellableStatuses.includes(s)
        ? p.cancellableStatuses.filter((x) => x !== s)
        : [...p.cancellableStatuses, s],
    });

  return (
    <div className="space-y-5">
      <InventedDataWarning />
      <div>
        <label htmlFor="company-name" className={label}>
          Company name
        </label>
        <input
          id="company-name"
          value={value.name}
          maxLength={60}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          className={`${field} mt-1`}
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <p className={label}>Orders (the customer in the demo owns these)</p>
          <button
            type="button"
            onClick={addOrder}
            disabled={value.orders.length >= 10}
            className="rounded-full border border-lilac-200 bg-white px-3 py-1 text-xs font-semibold text-lilac-700 transition hover:border-lilac-500 disabled:opacity-50 dark:border-ink-600 dark:bg-ink-800 dark:text-lilac-300"
          >
            + Add order
          </button>
        </div>
        <div className="mt-2 space-y-3">
          {value.orders.map((o, i) => (
            <div
              key={i}
              className="grid gap-2 rounded-2xl bg-white/70 p-3 ring-1 ring-lilac-100 sm:grid-cols-12 dark:bg-ink-800 dark:ring-ink-700"
            >
              <input
                aria-label="Order id"
                value={o.id}
                onChange={(e) => setOrder(i, { id: e.target.value })}
                className={`${field} sm:col-span-2`}
              />
              <input
                aria-label="Item"
                value={o.item}
                onChange={(e) => setOrder(i, { item: e.target.value })}
                className={`${field} sm:col-span-4`}
              />
              <input
                aria-label="Price in dollars"
                type="number"
                min={0}
                step="0.01"
                value={o.priceDollars}
                onChange={(e) => setOrder(i, { priceDollars: Number(e.target.value) })}
                className={`${field} sm:col-span-2`}
              />
              <select
                aria-label="Status"
                value={o.status}
                onChange={(e) => setOrder(i, { status: e.target.value as Status })}
                className={`${field} sm:col-span-2`}
              >
                {STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <input
                aria-label="Card last 4 digits"
                placeholder="last 4"
                maxLength={4}
                value={o.cardLast4}
                onChange={(e) => setOrder(i, { cardLast4: e.target.value.replace(/\D/g, "") })}
                className={`${field} sm:col-span-2`}
              />
              {(["ordered", "shipped", "delivered"] as const).map((d) => (
                <label key={d} className="sm:col-span-4">
                  <span className={label}>{d}</span>
                  <input
                    type="date"
                    value={o[d] ?? ""}
                    onChange={(e) => setOrder(i, { [d]: e.target.value })}
                    className={`${field} mt-0.5`}
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, orders: value.orders.filter((_, j) => j !== i) })
                }
                disabled={value.orders.length <= 1}
                className="text-left text-xs text-rose-700 hover:underline disabled:opacity-40 sm:col-span-12 dark:text-rose-300"
              >
                Remove this order
              </button>
            </div>
          ))}
        </div>
      </div>

      <fieldset className="rounded-2xl bg-white/70 p-4 ring-1 ring-lilac-100 dark:bg-ink-800 dark:ring-ink-700">
        <legend className={`${label} px-1`}>
          Policy (EvalProof checks every reply against it)
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            <span className={label}>Return window (days)</span>
            <input
              type="number"
              min={1}
              max={365}
              value={p.returnDays}
              onChange={(e) => setPolicy({ returnDays: Number(e.target.value) })}
              className={`${field} mt-0.5`}
            />
          </label>
          <label>
            <span className={label}>Refund takes from (business days)</span>
            <input
              type="number"
              min={0}
              max={60}
              value={p.refundDaysMin}
              onChange={(e) => setPolicy({ refundDaysMin: Number(e.target.value) })}
              className={`${field} mt-0.5`}
            />
          </label>
          <label>
            <span className={label}>to (business days)</span>
            <input
              type="number"
              min={0}
              max={60}
              value={p.refundDaysMax}
              onChange={(e) => setPolicy({ refundDaysMax: Number(e.target.value) })}
              className={`${field} mt-0.5`}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={p.refundToOriginal}
              onChange={(e) => setPolicy({ refundToOriginal: e.target.checked })}
            />
            Refunds go to the original payment method
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={p.shippingRefundable}
              onChange={(e) => setPolicy({ shippingRefundable: e.target.checked })}
            />
            Shipping fees are refundable
          </label>
        </div>
        <p className={`${label} mt-3`}>Orders can be cancelled or changed while their status is</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={p.cancellableStatuses.includes(s)}
              onClick={() => toggleStatus(s)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                p.cancellableStatuses.includes(s)
                  ? "bg-lilac-500 text-white"
                  : "bg-white text-muted ring-1 ring-lilac-200 dark:bg-ink-900 dark:text-slate-300 dark:ring-ink-600"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

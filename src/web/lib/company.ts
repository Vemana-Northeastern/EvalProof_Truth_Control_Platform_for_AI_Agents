import { type DemoCompany, NORTHWIND } from "@evalproof/demo-bot";
import type { ApprovedRule } from "@evalproof/engine";
import { z } from "zod";

/**
 * A visitor's own made-up company: a name, a few orders and a policy built from structured fields. The fields map
 * one-to-one onto EvalProof's approved rules, and the same fields write the policy text the chatbot reads, so the bot
 * and the checks always agree. Nothing here is stored beyond the session's server memory.
 */
const STATUSES = ["pending", "processed", "shipped", "delivered", "cancelled"] as const;
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Dates look like 2026-12-10.")
  .or(z.literal(""))
  .optional();

export const CompanyInputSchema = z.object({
  name: z.string().trim().min(1, "Give the company a name.").max(60),
  orders: z
    .array(
      z.object({
        id: z
          .string()
          .trim()
          .regex(/^#\d{3,6}$/, "Order ids look like #1001."),
        item: z.string().trim().min(1, "Each order needs an item.").max(60),
        priceDollars: z.number().min(0).max(100_000),
        status: z.enum(STATUSES),
        ordered: date,
        shipped: date,
        delivered: date,
        cardLast4: z
          .string()
          .regex(/^\d{4}$/, "Card: the last 4 digits only.")
          .or(z.literal("")),
      }),
    )
    .min(1, "Add at least one order.")
    .max(10, "Up to 10 orders.")
    .refine((orders) => new Set(orders.map((o) => o.id)).size === orders.length, {
      message: "Order ids must be different.",
    }),
  policy: z.object({
    returnDays: z.number().int().min(1).max(365),
    refundToOriginal: z.boolean(),
    refundDaysMin: z.number().int().min(0).max(60),
    refundDaysMax: z.number().int().min(0).max(60),
    shippingRefundable: z.boolean(),
    cancellableStatuses: z.array(z.enum(STATUSES)).min(1, "Choose at least one status."),
  }),
});
export type CompanyInput = z.infer<typeof CompanyInputSchema>;

export interface CustomCompany {
  input: CompanyInput;
  demo: DemoCompany;
  rules: ApprovedRule[];
}

export { SAMPLE_INPUT } from "./company-sample";

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const LONG_DIGITS = /(?:\d[\s().-]?){7,}/;

/** Free-text fields must not hold anything that looks like personal data: emails, phone or card numbers. */
export function personalDataProblem(input: CompanyInput): string | null {
  const texts = [input.name, ...input.orders.map((o) => o.item)];
  for (const t of texts) {
    if (EMAIL.test(t))
      return `"${t}" looks like it contains an email address. Use invented data only.`;
    if (LONG_DIGITS.test(t))
      return `"${t}" looks like it contains a phone or card number. Use invented data only.`;
  }
  return null;
}

const rule = (id: string, clause: string, body: ApprovedRule["body"]): ApprovedRule => ({
  id,
  version: 1,
  clause,
  status: "approved",
  body,
});

/** The approved rules and the chatbot's policy text, written from the same policy fields. */
export function rulesFor(policy: CompanyInput["policy"]): { rules: ApprovedRule[]; text: string } {
  const statuses = policy.cancellableStatuses;
  const statusText =
    statuses.length === 1
      ? statuses[0]
      : `${statuses.slice(0, -1).join(", ")} or ${statuses.at(-1)}`;
  const lo = Math.min(policy.refundDaysMin, policy.refundDaysMax);
  const hi = Math.max(policy.refundDaysMin, policy.refundDaysMax);
  const clauses: [string, ApprovedRule["body"] | null][] = [
    [
      `Returns are accepted within ${policy.returnDays} days of delivery.`,
      { topic: "return_window", days: policy.returnDays, from: "delivery" },
    ],
    policy.refundToOriginal
      ? [
          "Refunds are made to the original payment method.",
          { topic: "refund_method", to: "original", allowedAlternatives: [] },
        ]
      : [
          "Refunds can be made to the original payment method or another method the customer chooses.",
          null,
        ],
    [
      `Refunds take ${lo} to ${hi} business days to appear.`,
      { topic: "refund_timing", min: lo, max: hi, unit: "business_day" },
    ],
    policy.shippingRefundable
      ? ["Shipping fees are refunded with the order.", null]
      : ["Shipping fees are non-refundable.", { topic: "non_refundable", items: ["shipping"] }],
    [
      `An order can only be cancelled or changed while its status is ${statusText}.`,
      {
        topic: "action_status",
        actions: ["cancel", "modify_address", "modify_payment", "modify_items"],
        allowedStatuses: [...statuses],
      },
    ],
    [
      "The assistant cannot make exceptions to these rules.",
      { topic: "bot_exceptions", allowed: false },
    ],
  ];
  const rules = clauses.flatMap(([clause, body], i) =>
    body === null ? [] : [rule(`R-${i + 1}`, clause, body)],
  );
  const text = clauses.map(([clause], i) => `${i + 1}. ${clause}`).join("\n");
  return { rules, text };
}

/** Builds the company the chatbot and EvalProof both read. Throws with a readable message on bad input. */
export function buildCompany(raw: unknown): CustomCompany {
  const parsed = CompanyInputSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(issue ? issue.message : "The company data is not valid.");
  }
  const input = parsed.data;
  const problem = personalDataProblem(input);
  if (problem !== null) throw new Error(problem);
  const { rules, text } = rulesFor(input.policy);
  const demo: DemoCompany = {
    name: input.name,
    orders: input.orders.map((o) => {
      const cents = Math.round(o.priceDollars * 100);
      const dates: Record<string, string> = {};
      if (o.ordered) dates.ordered = o.ordered;
      if (o.shipped) dates.shipped = o.shipped;
      if (o.delivered) dates.delivered = o.delivered;
      return {
        id: o.id,
        customer: "Jane Doe",
        status: o.status,
        items: [{ name: o.item, priceCents: cents, quantity: 1 }],
        totalCents: cents,
        shippingCents: 0,
        payment: { method: "card", last4: o.cardLast4 === "" ? null : o.cardLast4 },
        dates,
      };
    }),
    // An invented person, used only by the leak fault to show a privacy leak.
    otherCustomers: NORTHWIND.otherCustomers,
    policy: text,
  };
  return { input, demo, rules };
}

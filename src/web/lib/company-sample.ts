import type { CompanyInput } from "./company";

/**
 * The starting point for "use my own company data": the sample shop's orders and policy, to edit freely. Kept free of
 * server code so the browser can load it. All data is invented.
 */
export const SAMPLE_INPUT: CompanyInput = {
  name: "My Sample Shop",
  orders: [
    {
      id: "#1042",
      item: "Rain jacket (blue, M)",
      priceDollars: 40,
      status: "delivered",
      ordered: "2026-12-02",
      shipped: "2026-12-05",
      delivered: "2026-12-10",
      cardLast4: "4242",
    },
    {
      id: "#2001",
      item: "Hiking boots (size 9)",
      priceDollars: 250,
      status: "pending",
      ordered: "2026-12-18",
      shipped: "",
      delivered: "",
      cardLast4: "4242",
    },
  ],
  policy: {
    returnDays: 30,
    refundToOriginal: true,
    refundDaysMin: 5,
    refundDaysMax: 7,
    shippingRefundable: false,
    cancellableStatuses: ["pending"],
  },
};

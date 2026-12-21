import { describe, expect, it } from "vitest";
import { LookupResultSchema, isComplete } from "../src/lookup-result.js";

const readAt = "2026-12-20T14:02:11.000Z";

describe("LookupResultSchema", () => {
  it("accepts a found result with at least one record", () => {
    const parsed = LookupResultSchema.parse({
      state: "found",
      query: "orders by id #W1042",
      records: [{ table: "orders", id: "#W1042" }],
      readAt,
    });
    expect(parsed.state).toBe("found");
  });

  it("rejects a found result with no records (that is an empty result)", () => {
    const result = LookupResultSchema.safeParse({
      state: "found",
      query: "orders by id #W1042",
      records: [],
      readAt,
    });
    expect(result.success).toBe(false);
  });

  it("accepts an empty result", () => {
    expect(
      LookupResultSchema.parse({ state: "empty", query: "refunds for #W1042", readAt }).state,
    ).toBe("empty");
  });

  it("requires an error kind and message for an error result", () => {
    expect(
      LookupResultSchema.safeParse({ state: "error", query: "payments for #W1042" }).success,
    ).toBe(false);
    expect(
      LookupResultSchema.parse({
        state: "error",
        query: "payments for #W1042",
        kind: "timeout",
        message: "database did not answer",
      }).state,
    ).toBe("error");
  });

  it("rejects an unknown state", () => {
    expect(LookupResultSchema.safeParse({ state: "maybe", query: "x", readAt }).success).toBe(
      false,
    );
  });
});

describe("isComplete", () => {
  it("treats found and empty as complete, and error as incomplete", () => {
    expect(isComplete({ state: "empty", query: "q", readAt })).toBe(true);
    expect(
      isComplete({ state: "found", query: "q", records: [{ table: "t", id: "1" }], readAt }),
    ).toBe(true);
    expect(isComplete({ state: "error", query: "q", kind: "unavailable", message: "down" })).toBe(
      false,
    );
  });
});

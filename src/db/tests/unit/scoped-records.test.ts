import { describe, expect, it } from "vitest";
import { findRecord, type RecordReader } from "../../src/scoped-records.js";

const fixedNow = () => new Date("2026-12-20T14:02:11.000Z");
const query = { workspaceId: "ws-1", scope: "session-a", tableName: "orders", recordKey: "#W1042" };

function readerReturning(
  rows: { tableName: string; recordKey: string }[],
): RecordReader & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    record: {
      findMany: async (args) => {
        calls.push(args);
        return rows;
      },
    },
  };
}

function readerThrowing(error: Error): RecordReader {
  return { record: { findMany: async () => Promise.reject(error) } };
}

describe("findRecord", () => {
  it("always filters by workspace and scope", async () => {
    const reader = readerReturning([]);
    await findRecord(reader, query, fixedNow);
    expect(reader.calls[0]).toMatchObject({
      where: { workspaceId: "ws-1", scope: "session-a", tableName: "orders", recordKey: "#W1042" },
    });
  });

  it("returns found with record references", async () => {
    const result = await findRecord(
      readerReturning([{ tableName: "orders", recordKey: "#W1042" }]),
      query,
      fixedNow,
    );
    expect(result).toEqual({
      state: "found",
      query: "orders by key #W1042 in scope session-a",
      readAt: "2026-12-20T14:02:11.000Z",
      records: [{ table: "orders", id: "#W1042" }],
    });
  });

  it("returns empty when nothing matches", async () => {
    const result = await findRecord(readerReturning([]), query, fixedNow);
    expect(result.state).toBe("empty");
  });

  it("returns error, never empty, when the database fails", async () => {
    const result = await findRecord(
      readerThrowing(new Error("connect ECONNREFUSED")),
      query,
      fixedNow,
    );
    expect(result).toMatchObject({ state: "error", kind: "unavailable" });
  });

  it("classifies a timeout", async () => {
    const result = await findRecord(readerThrowing(new Error("query timed out")), query, fixedNow);
    expect(result).toMatchObject({ state: "error", kind: "timeout" });
  });

  it("rejects a query with a missing scope as malformed input without touching the database", async () => {
    const reader = readerReturning([{ tableName: "orders", recordKey: "#W1042" }]);
    const result = await findRecord(reader, { ...query, scope: "" }, fixedNow);
    expect(result).toMatchObject({ state: "error", kind: "malformed_input" });
    expect(reader.calls).toHaveLength(0);
  });
});

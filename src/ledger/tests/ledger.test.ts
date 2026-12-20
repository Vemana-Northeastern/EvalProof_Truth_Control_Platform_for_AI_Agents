import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  appendReceipt,
  canonicalJson,
  GENESIS_HASH,
  type JsonValue,
  type Receipt,
  receiptHash,
  verifyChain,
} from "../src/index.js";

const WS = "ws-demo";

/** The element at an index, failing the test instead of returning undefined. */
function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`no element at index ${index}`);
  return item;
}

async function chainOf(
  bodies: { kind: string; subjectId: string; payload: JsonValue }[],
  workspaceId = WS,
): Promise<Receipt[]> {
  const chain: Receipt[] = [];
  for (const [i, b] of bodies.entries()) {
    const createdAt = new Date(Date.UTC(2026, 11, 20, 10, i)).toISOString();
    chain.push(await appendReceipt(chain.at(-1) ?? null, { workspaceId, createdAt, ...b }));
  }
  return chain;
}

const SAMPLE = [
  { kind: "review", subjectId: "review-1", payload: { findings: ["EP-4"], outcome: "HOLD" } },
  { kind: "action", subjectId: "req-1", payload: { allowed: false, code: "EP-5", note: "café €" } },
  { kind: "review", subjectId: "review-2", payload: { findings: [], outcome: "PASS" } },
];

describe("canonical JSON", () => {
  it("sorts keys at every level and keeps array order", () => {
    expect(canonicalJson({ b: 1, a: { d: [3, 1], c: null } })).toBe(
      '{"a":{"c":null,"d":[3,1]},"b":1}',
    );
  });

  it("keeps strings exactly, with no trimming or case change", () => {
    expect(canonicalJson({ s: " Visa " })).toBe('{"s":" Visa "}');
  });

  it("refuses values that have no single canonical form", () => {
    for (const bad of [1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 60]) {
      expect(() => canonicalJson({ n: bad })).toThrow(/whole number/);
    }
    expect(() => canonicalJson({ u: undefined } as unknown as JsonValue)).toThrow(/undefined/);
    expect(() => canonicalJson({ d: new Date(0) } as unknown as JsonValue)).toThrow(/plain/);
  });

  const json: fc.Arbitrary<JsonValue> = fc.letrec<{ v: JsonValue }>((tie) => ({
    v: fc.oneof(
      { depthSize: "small" },
      fc.constant(null),
      fc.boolean(),
      fc.maxSafeInteger(),
      fc.string({ unit: "grapheme" }),
      fc.array(tie("v"), { maxLength: 4 }),
      fc.dictionary(fc.string(), tie("v"), { maxKeys: 4 }),
    ),
  })).v;

  it("is stable: parsing and re-serialising gives the same text (1,000 random values)", () => {
    fc.assert(
      fc.property(json, (v) => {
        const text = canonicalJson(v);
        expect(canonicalJson(JSON.parse(text) as JsonValue)).toBe(text);
      }),
      { numRuns: 1000 },
    );
  });

  it("gives equal text only for equal values (1,000 random pairs)", () => {
    fc.assert(
      fc.property(json, json, (a, b) => {
        if (canonicalJson(a) === canonicalJson(b)) expect(a).toEqual(b);
      }),
      { numRuns: 1000 },
    );
  });
});

describe("receipt hashes", () => {
  // Reference values computed outside this code, with the system's `shasum -a 256`, over
  // "evalproof.receipt.v1\n" followed by the canonical JSON of the receipt's fields.
  it("matches independently computed reference hashes, including non-ASCII text", async () => {
    const chain = await chainOf(SAMPLE.slice(0, 2));
    expect(chain[0]?.prevHash).toBe(GENESIS_HASH);
    expect(chain[0]?.hash).toBe("9c10853a32dd1bd7d2aec5174d41b592cb8fc75433def824504478dc720c8139");
    expect(chain[1]?.prevHash).toBe(chain[0]?.hash);
    expect(chain[1]?.hash).toBe("82e2a8fcfa67b5d2e8cfe6150025fe3cf38c11529b49a34a3598439cb7c9a39e");
  });

  it("numbers receipts from 1 and links each to the one before", async () => {
    const chain = await chainOf(SAMPLE);
    expect(chain.map((r) => r.seq)).toEqual([1, 2, 3]);
    expect(await receiptHash(chain[2] as Receipt)).toBe(chain[2]?.hash);
  });

  it("refuses to append to another workspace's chain", async () => {
    const [head] = await chainOf(SAMPLE.slice(0, 1));
    await expect(
      appendReceipt(head ?? null, {
        workspaceId: "ws-other",
        createdAt: "2026-12-20T11:00:00.000Z",
        kind: "review",
        subjectId: "x",
        payload: {},
      }),
    ).rejects.toThrow(/workspace/);
  });
});

describe("verifying a chain", () => {
  it("accepts an untouched chain and an empty one", async () => {
    const chain = await chainOf(SAMPLE);
    const result = await verifyChain(chain);
    expect(result).toMatchObject({ ok: true, checked: 3, firstBroken: null, head: { seq: 3 } });
    expect(result.head?.hash).toBe(chain[2]?.hash);
    expect(await verifyChain([])).toMatchObject({ ok: true, checked: 0, head: null });
  });

  it("names the edited receipt and the reason when a payload changes", async () => {
    const chain = await chainOf(SAMPLE);
    const edited = chain.map((r) => ({ ...r }));
    edited[1] = { ...at(chain, 1), payload: { allowed: true, code: "EP-5", note: "café €" } };
    const result = await verifyChain(edited);
    expect(result.ok).toBe(false);
    expect(result.firstBroken).toMatchObject({ index: 1, seq: 2, reason: "hash_mismatch" });
  });

  it("catches an edit whose own hash was recomputed, at the next link", async () => {
    const chain = await chainOf(SAMPLE);
    const forged = { ...at(chain, 0), payload: { findings: [], outcome: "PASS" } };
    forged.hash = await receiptHash(forged);
    const result = await verifyChain([forged, ...chain.slice(1)]);
    expect(result.firstBroken).toMatchObject({ index: 1, reason: "prev_hash_mismatch" });
  });

  it("catches a removed, reordered or duplicated receipt", async () => {
    const chain = await chainOf(SAMPLE);
    const [a, b, c] = [at(chain, 0), at(chain, 1), at(chain, 2)];
    for (const broken of [
      [a, c],
      [b, a, c],
      [a, b, b, c],
    ]) {
      expect((await verifyChain(broken)).ok).toBe(false);
    }
  });

  it("catches a chain that does not start at the beginning", async () => {
    const chain = await chainOf(SAMPLE);
    expect((await verifyChain(chain.slice(1))).firstBroken).toMatchObject({
      index: 0,
      reason: "bad_start",
    });
  });

  it("catches receipts from two workspaces mixed in one chain", async () => {
    const mine = await chainOf(SAMPLE.slice(0, 1));
    const theirs = await chainOf(SAMPLE, "ws-other");
    const result = await verifyChain([at(mine, 0), at(theirs, 1)]);
    expect(result.firstBroken).toMatchObject({ index: 1, reason: "workspace_mismatch" });
  });

  it("detects receipts dropped from the end only against a recorded head", async () => {
    const chain = await chainOf(SAMPLE);
    const truncated = chain.slice(0, 2);
    expect((await verifyChain(truncated)).ok).toBe(true);
    const head = { seq: 3, hash: at(chain, 2).hash };
    expect((await verifyChain(truncated, { expectedHead: head })).firstBroken).toMatchObject({
      reason: "head_mismatch",
    });
    expect((await verifyChain(chain, { expectedHead: head })).ok).toBe(true);
  });

  it("reports a malformed export instead of throwing", async () => {
    const result = await verifyChain([{ seq: "one" }] as unknown as Receipt[]);
    expect(result.ok).toBe(false);
    expect(result.firstBroken).toMatchObject({ index: 0, reason: "malformed" });
  });
});

describe("property: any single change to any receipt breaks verification", () => {
  const body = fc.record({
    kind: fc.constantFrom("review", "action", "rule_approval"),
    subjectId: fc.string({ minLength: 1, maxLength: 12 }),
    payload: fc.dictionary(
      fc.string({ maxLength: 6 }),
      fc.oneof(fc.integer(), fc.string(), fc.boolean()),
      {
        maxKeys: 4,
      },
    ),
  });
  const FIELDS = [
    "workspaceId",
    "seq",
    "prevHash",
    "hash",
    "kind",
    "subjectId",
    "payload",
    "createdAt",
  ] as const;

  function change(r: Receipt, field: (typeof FIELDS)[number]): Receipt {
    switch (field) {
      case "seq":
        return { ...r, seq: r.seq + 1 };
      case "payload":
        return { ...r, payload: { ...(r.payload as object), tampered: true } };
      case "createdAt":
        return { ...r, createdAt: new Date(Date.parse(r.createdAt) + 1).toISOString() };
      case "prevHash":
      case "hash":
        return { ...r, [field]: r[field].replace(/^./, (ch) => (ch === "0" ? "1" : "0")) };
      default:
        return { ...r, [field]: `${r[field]}x` };
    }
  }

  it("names the changed receipt for every field (1,000 random chains and edits)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(body, { minLength: 1, maxLength: 6 }),
        fc.nat(),
        fc.constantFrom(...FIELDS),
        async (bodies, pick, field) => {
          const chain = await chainOf(bodies);
          const i = pick % chain.length;
          const edited = chain.map((r, j) => (j === i ? change(r, field) : r));
          const result = await verifyChain(edited);
          expect(result.ok).toBe(false);
          expect(result.firstBroken?.index).toBe(i);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it("catches any removal or swap inside the chain (1,000 random chains)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(body, { minLength: 2, maxLength: 6 }),
        fc.nat(),
        fc.boolean(),
        async (bodies, pick, swap) => {
          const chain = await chainOf(bodies);
          const i = pick % (chain.length - 1);
          const broken = swap
            ? [...chain.slice(0, i), at(chain, i + 1), at(chain, i), ...chain.slice(i + 2)]
            : [...chain.slice(0, i), ...chain.slice(i + 1)];
          expect((await verifyChain(broken)).ok).toBe(false);
        },
      ),
      { numRuns: 1000 },
    );
  });
});

describe("weak spots", () => {
  it("rejects a field the hash does not cover, so an export cannot carry an unsigned verdict", async () => {
    const chain = await chainOf(SAMPLE);
    const smuggled = [at(chain, 0), { ...at(chain, 1), outcome: "PASS" }, at(chain, 2)];
    expect((await verifyChain(smuggled)).firstBroken).toMatchObject({
      index: 1,
      reason: "malformed",
    });
  });

  it("accepts the database row id, which is not part of the decision", async () => {
    const chain = await chainOf(SAMPLE);
    const rows = chain.map((r, i) => ({ ...r, id: `00000000-0000-4000-8000-00000000000${i}` }));
    expect((await verifyChain(rows)).ok).toBe(true);
  });

  it("verifies a payload with a __proto__ key read back from JSON, and catches an edit to it", async () => {
    const payload = JSON.parse('{"__proto__":{"outcome":"HOLD"},"x":1}') as JsonValue;
    const chain = await chainOf([{ kind: "review", subjectId: "r", payload }]);
    const exported = JSON.parse(JSON.stringify(chain)) as unknown[];
    expect((await verifyChain(exported)).ok).toBe(true);
    const edited = JSON.parse(JSON.stringify(chain).replace('"HOLD"', '"PASS"')) as unknown[];
    expect((await verifyChain(edited)).firstBroken).toMatchObject({
      index: 0,
      reason: "hash_mismatch",
    });
  });

  it("survives a round trip through a JSON export", async () => {
    const chain = await chainOf(SAMPLE);
    expect((await verifyChain(JSON.parse(JSON.stringify(chain)) as unknown[])).ok).toBe(true);
  });
});

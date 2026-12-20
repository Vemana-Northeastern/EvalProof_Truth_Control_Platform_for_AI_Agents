import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  MODEL_ASSIGNMENTS,
  OllamaClient,
  RecordedModelClient,
  RecordingModelClient,
  requestKey,
} from "../src/index.js";

const Schema = z.object({ statements: z.array(z.string()).min(1) });
const ask = {
  task: "claim_rewrite" as const,
  system: "sys",
  prompt: "Order #1042 arrived.",
  schema: Schema,
};

function fakeFetch(reply: () => Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = ((url: string, init: RequestInit) => {
    calls.push({ url, init });
    return reply();
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const chat = (content: string): Promise<Response> =>
  Promise.resolve(
    new Response(JSON.stringify({ message: { role: "assistant", content } }), { status: 200 }),
  );

describe("the local Ollama client", () => {
  it("asks for schema-shaped output at temperature 0 with a fixed seed, and sends no credentials", async () => {
    const { impl, calls } = fakeFetch(() =>
      chat(JSON.stringify({ statements: ["Order #1042 arrived."] })),
    );
    const client = new OllamaClient({ fetchImpl: impl });
    const r = await client.complete(ask);
    expect(r).toMatchObject({
      ok: true,
      value: { statements: ["Order #1042 arrived."] },
      model: "ollama:qwen3:4b",
    });
    const call = calls[0];
    expect(call?.url).toBe("http://127.0.0.1:11434/api/chat");
    const body = JSON.parse(String(call?.init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: MODEL_ASSIGNMENTS.claim_rewrite.model,
      stream: false,
      options: { temperature: 0, seed: 7 },
    });
    expect(body.format).toMatchObject({ type: "object" });
    const headers = new Headers(call?.init.headers);
    expect(headers.has("authorization")).toBe(false);
    expect(JSON.stringify(call?.init)).not.toMatch(/api[_-]?key/i);
  });

  it("lets a workspace choose another model per task", async () => {
    const { impl, calls } = fakeFetch(() => chat(JSON.stringify({ statements: ["x"] })));
    await new OllamaClient({ fetchImpl: impl, models: { claim_rewrite: "gemma3:4b" } }).complete(
      ask,
    );
    expect(JSON.parse(String(calls[0]?.init.body))).toMatchObject({ model: "gemma3:4b" });
  });

  it("reports each kind of failure instead of throwing", async () => {
    const cases: [() => Promise<Response>, string][] = [
      [() => Promise.resolve(new Response("busy", { status: 503 })), "unavailable"],
      [() => Promise.reject(new TypeError("fetch failed: connection refused")), "unavailable"],
      [() => chat("not json"), "invalid_output"],
      [() => chat(JSON.stringify({ statements: [] })), "invalid_output"],
      [
        () => Promise.resolve(new Response(JSON.stringify({ unexpected: true }), { status: 200 })),
        "invalid_output",
      ],
    ];
    for (const [reply, reason] of cases) {
      const r = await new OllamaClient({ fetchImpl: fakeFetch(reply).impl }).complete(ask);
      expect(r).toMatchObject({ ok: false, reason });
    }
  });

  it("times out a model that does not answer", async () => {
    const hang = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(new DOMException("timed out", "TimeoutError")),
        );
      })) as unknown as typeof fetch;
    const r = await new OllamaClient({ fetchImpl: hang, timeoutMs: 20 }).complete(ask);
    expect(r).toMatchObject({ ok: false, reason: "timeout" });
  });
});

describe("recorded replies", () => {
  it("replays a reply only for the exact same request, and validates it like a live one", async () => {
    const key = requestKey("claim_rewrite", "sys", "Order #1042 arrived.");
    const client = new RecordedModelClient([
      { key, task: "claim_rewrite", model: "qwen3:4b", raw: '{"statements":["ok"]}' },
    ]);
    expect(await client.complete(ask)).toMatchObject({ ok: true, value: { statements: ["ok"] } });
    expect(await client.complete({ ...ask, prompt: "changed" })).toMatchObject({
      ok: false,
      reason: "not_recorded",
    });
    const bad = new RecordedModelClient([
      { key, task: "claim_rewrite", model: "qwen3:4b", raw: '{"statements":[]}' },
    ]);
    expect(await bad.complete(ask)).toMatchObject({ ok: false, reason: "invalid_output" });
  });

  it("a recording client keeps what a live client said, ready to replay", async () => {
    const live = new OllamaClient({
      fetchImpl: fakeFetch(() => chat('{"statements":["saved"]}')).impl,
    });
    const recorder = new RecordingModelClient(live);
    await recorder.complete(ask);
    const replay = new RecordedModelClient(recorder.recorded);
    expect(await replay.complete(ask)).toMatchObject({
      ok: true,
      value: { statements: ["saved"] },
    });
  });
});

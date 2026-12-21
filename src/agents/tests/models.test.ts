import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  AnthropicApiClient,
  CLAUDE_MODEL_IDS,
  MODEL_ASSIGNMENTS,
  modelClientForEnvironment,
  RecordedModelClient,
  RecordingModelClient,
  type ModelResult,
  parseModelOutput,
  requestKey,
} from "../src/index.js";

const Schema = z.object({ statements: z.array(z.string()).min(1) });
const ask = {
  task: "map_policy" as const,
  system: "sys",
  prompt: "Order #1042 arrived.",
  schema: Schema,
};

describe("the Anthropic API client (the live deployed app only)", () => {
  type Sent = { url: string; headers: Headers; body: Record<string, unknown> };
  function fakeApi(reply: (body: Record<string, unknown>) => Response) {
    const sent: Sent[] = [];
    const impl = (async (url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      sent.push({ url: String(url), headers: new Headers(init?.headers), body });
      return reply(body);
    }) as unknown as typeof fetch;
    return { impl, sent };
  }
  const message = (text: string, model: string, stop = "end_turn") =>
    new Response(
      JSON.stringify({
        id: "msg_1",
        type: "message",
        role: "assistant",
        model,
        content: [{ type: "text", text }],
        stop_reason: stop,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 5 },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );

  it("asks the agent's model for schema-shaped output at its effort, with server-side fallbacks for Sonnet", async () => {
    const api = fakeApi((b) => message(JSON.stringify({ statements: ["ok"] }), String(b.model)));
    const client = new AnthropicApiClient({ apiKey: "test-key", fetchImpl: api.impl });
    const r = await client.complete(ask);
    expect(r).toMatchObject({
      ok: true,
      value: { statements: ["ok"] },
      model: "anthropic:claude-sonnet-5-5",
    });
    const sent = api.sent[0];
    expect(sent?.body).toMatchObject({
      model: "claude-sonnet-5-5",
      system: "sys",
      fallbacks: "default",
    });
    expect(sent?.body.output_config).toMatchObject({
      effort: "medium",
      format: { type: "json_schema" },
    });
    expect(sent?.headers.get("anthropic-beta")).toContain("server-side-fallback-2026-07-01");
  });

  it("sends Haiku tasks at low effort without fallbacks", async () => {
    const api = fakeApi((b) =>
      message(
        JSON.stringify({ subjectRecordId: null, intent: "x", specialists: [] }),
        String(b.model),
      ),
    );
    const r = await new AnthropicApiClient({ apiKey: "k", fetchImpl: api.impl }).complete({
      task: "coordinate",
      system: "s",
      prompt: "p",
      schema: z.object({
        subjectRecordId: z.string().nullable(),
        intent: z.string(),
        specialists: z.array(z.string()),
      }),
    });
    expect(r.ok).toBe(true);
    expect(api.sent[0]?.body).toMatchObject({ model: "claude-haiku-5-5" });
    expect(api.sent[0]?.body).not.toHaveProperty("fallbacks");
    expect(api.sent[0]?.body.output_config).toMatchObject({ effort: "low" });
  });

  it("reports a refusal, invalid output and an API error as failures instead of throwing", async () => {
    const cases: [(b: Record<string, unknown>) => Response, string][] = [
      [(b) => message("", String(b.model), "refusal"), "unavailable"],
      [(b) => message("not json", String(b.model)), "invalid_output"],
      [
        () =>
          new Response(
            JSON.stringify({
              type: "error",
              error: { type: "invalid_request_error", message: "bad" },
            }),
            { status: 400 },
          ),
        "unavailable",
      ],
    ];
    for (const [reply, reason] of cases) {
      const r = await new AnthropicApiClient({
        apiKey: "k",
        fetchImpl: fakeApi(reply).impl,
      }).complete(ask);
      expect(r).toMatchObject({ ok: false, reason });
    }
  });

  it("is used only when the deployment setting asks for it; otherwise the agents use claude -p", () => {
    expect(modelClientForEnvironment({}).name).toBe("claude-cli");
    expect(modelClientForEnvironment({ EVALPROOF_MODEL_ACCESS: "cli" }).name).toBe("claude-cli");
    expect(
      modelClientForEnvironment({ EVALPROOF_MODEL_ACCESS: "api", ANTHROPIC_API_KEY: "test-key" })
        .name,
    ).toBe("anthropic-api");
    expect(() => modelClientForEnvironment({ EVALPROOF_MODEL_ACCESS: "api" })).toThrow(
      /no Anthropic API key/,
    );
  });

  it("every agent task has a current Claude model id", () => {
    for (const a of Object.values(MODEL_ASSIGNMENTS))
      expect(CLAUDE_MODEL_IDS[a.claude]).toMatch(/^claude-(haiku|sonnet|opus)-5-5$/);
  });
});

describe("recorded replies", () => {
  it("replays a reply only for the exact same request, and validates it like a live one", async () => {
    const key = requestKey("map_policy", "sys", "Order #1042 arrived.");
    const client = new RecordedModelClient([
      {
        requestHash: key,
        task: "map_policy",
        model: "claude-sonnet-5-5",
        raw: '{"statements":["ok"]}',
      },
    ]);
    expect(await client.complete(ask)).toMatchObject({ ok: true, value: { statements: ["ok"] } });
    expect(await client.complete({ ...ask, prompt: "changed" })).toMatchObject({
      ok: false,
      reason: "not_recorded",
    });
    const bad = new RecordedModelClient([
      {
        requestHash: key,
        task: "map_policy",
        model: "claude-sonnet-5-5",
        raw: '{"statements":[]}',
      },
    ]);
    expect(await bad.complete(ask)).toMatchObject({ ok: false, reason: "invalid_output" });
  });

  it("a recording client keeps what a live client said, ready to replay", async () => {
    const live = {
      name: "live",
      complete: <T>(r: Parameters<RecordedModelClient["complete"]>[0]) =>
        Promise.resolve(
          parseModelOutput(r.schema, '{"statements":["saved"]}', "live", 1),
        ) as Promise<ModelResult<T>>,
    };
    const recorder = new RecordingModelClient(live);
    await recorder.complete(ask);
    const replay = new RecordedModelClient(recorder.recorded);
    expect(await replay.complete(ask)).toMatchObject({
      ok: true,
      value: { statements: ["saved"] },
    });
  });
});

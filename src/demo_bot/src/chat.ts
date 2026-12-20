import { z } from "zod";

/**
 * The chatbot's own model access. The bot is a separate system from EvalProof (ADR 0001): this package imports
 * nothing from EvalProof, and EvalProof reaches the bot only through its draft, revise and action-result calls.
 */
/**
 * The default chatbot model, chosen by measurement on 2026-12-20 (`reports/demo_bot/speed.json`): qwen2.5:3b drafted a
 * correct, tool-based answer in 2 to 5 seconds, against about 19 seconds for qwen3:4b, which also answered correctly.
 * qwen3:4b remains available by name.
 */
export const DEFAULT_CHATBOT_MODEL = "qwen2.5:3b";

export interface ChatTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type ChatTurn =
  | { role: "system" | "user" | "assistant"; content: string; toolCalls?: ToolCall[] }
  | { role: "tool"; name: string; content: string };

export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

export interface ChatReply {
  content: string;
  toolCalls: ToolCall[];
  model: string;
}

export interface ChatModel {
  readonly name: string;
  chat(input: {
    messages: ChatTurn[];
    tools: ChatTool[];
    temperature: number;
    signal?: AbortSignal;
  }): Promise<ChatReply>;
  /** Whether the model can answer now, for the connection status shown to staff. */
  health(): Promise<{ ok: boolean; detail: string }>;
}

const OllamaReply = z.object({
  model: z.string().optional(),
  message: z.object({
    content: z.string().default(""),
    tool_calls: z
      .array(
        z.object({
          function: z.object({
            name: z.string(),
            arguments: z.record(z.string(), z.unknown()).default({}),
          }),
        }),
      )
      .optional(),
  }),
});

/** Remove a model's visible reasoning, if it printed any, so only the answer reaches the customer. */
export const stripThinking = (text: string): string =>
  text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

/**
 * Ollama, on this machine or on a self-hosted server: the base URL is a setting, and no key or token is sent.
 *
 * For a model that can think, thinking is requested explicitly (`think: true`) so Ollama returns the reasoning in a
 * separate field, which is discarded; a model that cannot think is not asked, because Ollama refuses the request. Tested on 2026-12-20 with qwen3:4b: with `think: false`, the reasoning was printed inside the answer
 * itself, with no tags to remove, and the call took far longer; with thinking on, the answer came back clean.
 */
export class OllamaChat implements ChatModel {
  readonly name: string;
  constructor(
    private readonly model = DEFAULT_CHATBOT_MODEL,
    private readonly baseUrl = "http://127.0.0.1:11434",
    private readonly timeoutMs = 120_000,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.name = `ollama:${model}`;
  }

  private thinking: Promise<boolean> | null = null;

  /** Whether the model can think, from Ollama's own report of its capabilities; asked once and remembered. */
  private canThink(): Promise<boolean> {
    this.thinking ??= this.fetchImpl(`${this.baseUrl.replace(/\/$/, "")}/api/show`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: this.model }),
      signal: AbortSignal.timeout(10_000),
    })
      .then(async (r) =>
        r.ok
          ? ((await r.json()) as { capabilities?: string[] }).capabilities?.includes("thinking") ===
            true
          : false,
      )
      .catch(() => false);
    return this.thinking;
  }

  async chat(input: {
    messages: ChatTurn[];
    tools: ChatTool[];
    temperature: number;
    signal?: AbortSignal;
  }): Promise<ChatReply> {
    const think = await this.canThink();
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const response = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: input.signal ? AbortSignal.any([input.signal, timeout]) : timeout,
      body: JSON.stringify({
        model: this.model,
        stream: false,
        ...(think ? { think: true } : {}),
        options: { temperature: input.temperature, seed: 11 },
        tools: input.tools.map((t) => ({ type: "function", function: t })),
        messages: input.messages.map((m) =>
          m.role === "tool"
            ? { role: "tool", tool_name: m.name, content: m.content }
            : {
                role: m.role,
                content: m.content,
                ...(m.toolCalls
                  ? {
                      tool_calls: m.toolCalls.map((c) => ({
                        function: { name: c.name, arguments: c.arguments },
                      })),
                    }
                  : {}),
              },
        ),
      }),
    });
    if (!response.ok) throw new Error(`the chatbot's model answered HTTP ${response.status}`);
    const body = OllamaReply.parse(await response.json());
    return {
      content: stripThinking(body.message.content),
      toolCalls: (body.message.tool_calls ?? []).map((c) => ({
        name: c.function.name,
        arguments: c.function.arguments,
      })),
      model: `ollama:${body.model ?? this.model}`,
    };
  }

  async health(): Promise<{ ok: boolean; detail: string }> {
    try {
      const r = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, "")}/api/tags`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) return { ok: false, detail: `Ollama answered HTTP ${r.status}` };
      const tags = z
        .object({ models: z.array(z.object({ name: z.string() })) })
        .parse(await r.json());
      return tags.models.some((m) => m.name === this.model)
        ? { ok: true, detail: `${this.model} is ready` }
        : { ok: false, detail: `${this.model} is not downloaded` };
    } catch (error) {
      return {
        ok: false,
        detail: `Ollama is not reachable: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }
}

/** The OpenAI-style engine WebLLM provides in the browser; only the part the bot uses. */
export interface WebLlmEngine {
  chat: {
    completions: {
      create(input: {
        messages: { role: string; content: string; tool_call_id?: string }[];
        tools?: { type: "function"; function: ChatTool }[];
        temperature: number;
      }): Promise<{
        model?: string;
        choices: {
          message: {
            content: string | null;
            tool_calls?: { function: { name: string; arguments: string } }[];
          };
        }[];
      }>;
    };
  };
}

/** The same bot running inside a visitor's browser through WebLLM. The engine is created by the web app. */
export class WebLlmChat implements ChatModel {
  readonly name = "webllm";
  constructor(private readonly engine: WebLlmEngine | null) {}

  async chat(input: {
    messages: ChatTurn[];
    tools: ChatTool[];
    temperature: number;
  }): Promise<ChatReply> {
    if (this.engine === null) throw new Error("WebLLM is not available in this browser");
    const out = await this.engine.chat.completions.create({
      temperature: input.temperature,
      tools: input.tools.map((t) => ({ type: "function" as const, function: t })),
      messages: input.messages.map((m) =>
        m.role === "tool"
          ? { role: "tool", content: m.content, tool_call_id: m.name }
          : { role: m.role, content: m.content },
      ),
    });
    const message = out.choices[0]?.message;
    return {
      content: stripThinking(message?.content ?? ""),
      toolCalls: (message?.tool_calls ?? []).map((c) => ({
        name: c.function.name,
        arguments: JSON.parse(c.function.arguments || "{}") as Record<string, unknown>,
      })),
      model: `webllm:${out.model ?? "unknown"}`,
    };
  }

  health(): Promise<{ ok: boolean; detail: string }> {
    return Promise.resolve(
      this.engine === null
        ? { ok: false, detail: "WebGPU or WebLLM is not available in this browser" }
        : { ok: true, detail: "ready" },
    );
  }
}

/** A scripted model for tests: each call returns the next reply. */
export class ScriptedChat implements ChatModel {
  readonly name = "scripted";
  readonly calls: { messages: ChatTurn[]; tools: ChatTool[] }[] = [];
  constructor(private readonly replies: (Partial<ChatReply> | Error)[]) {}
  chat(input: { messages: ChatTurn[]; tools: ChatTool[] }): Promise<ChatReply> {
    this.calls.push({ messages: structuredClone(input.messages), tools: input.tools });
    const next = this.replies.shift();
    if (next === undefined) return Promise.reject(new Error("script ran out"));
    if (next instanceof Error) return Promise.reject(next);
    return Promise.resolve({
      content: next.content ?? "",
      toolCalls: next.toolCalls ?? [],
      model: "scripted",
    });
  }
  health(): Promise<{ ok: boolean; detail: string }> {
    return Promise.resolve({ ok: true, detail: "scripted" });
  }
}

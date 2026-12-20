import Anthropic from "@anthropic-ai/sdk";

import {
  CHATBOT_MODEL,
  type ChatModel,
  type ChatReply,
  type ChatTool,
  type ChatTurn,
  ClaudeCliChat,
} from "./chat.js";

/**
 * THE LIVE DEPLOYED APP ONLY (ADR 0006, amendment 2). The chatbot reaches Claude Haiku through the Anthropic API with
 * a student-paid key held in Vercel's settings, using the API's own tool calling. The submitted code and the
 * instructor's run use `claude -p` instead (`ClaudeCliChat`) and need no key. This file is the one place in the bot
 * package that reads the key, and the ethics gate lists it as a documented exception.
 */
export class AnthropicChat implements ChatModel {
  readonly name = `anthropic:${CHATBOT_MODEL.api}`;
  private readonly client: Anthropic;

  constructor(options: { apiKey: string; timeoutMs?: number; fetchImpl?: typeof fetch }) {
    this.client = new Anthropic({
      apiKey: options.apiKey,
      timeout: options.timeoutMs ?? 60_000,
      maxRetries: 2,
      ...(options.fetchImpl ? { fetch: options.fetchImpl } : {}),
    });
  }

  async chat(input: {
    messages: ChatTurn[];
    tools: ChatTool[];
    temperature: number;
    signal?: AbortSignal;
  }): Promise<ChatReply> {
    const system = input.messages.find((m) => m.role === "system")?.content ?? "";
    const response = await this.client.messages.create(
      {
        model: CHATBOT_MODEL.api,
        max_tokens: 1024,
        system,
        output_config: { effort: "low" },
        messages: toApiMessages(input.messages),
        ...(input.tools.length > 0
          ? {
              tools: input.tools.map((t) => ({
                name: t.name,
                description: t.description,
                input_schema: { type: "object" as const, ...t.parameters },
              })),
            }
          : {}),
      },
      input.signal ? { signal: input.signal } : {},
    );
    if (response.stop_reason === "refusal")
      throw new Error("the chatbot's model declined to answer");
    return {
      content: response.content
        .map((b) => (b.type === "text" ? b.text : ""))
        .join("")
        .trim(),
      toolCalls: response.content.flatMap((b) =>
        b.type === "tool_use"
          ? [{ id: b.id, name: b.name, arguments: b.input as Record<string, unknown> }]
          : [],
      ),
      model: `anthropic:${response.model}`,
    };
  }

  health(): Promise<{ ok: boolean; detail: string }> {
    return Promise.resolve({ ok: true, detail: `${CHATBOT_MODEL.api} through the Anthropic API` });
  }
}

/**
 * The bot's turns in the API's shape: tool calls become `tool_use` blocks, consecutive tool results go back together
 * in one user message as `tool_result` blocks, and consecutive customer messages are merged.
 */
export function toApiMessages(turns: readonly ChatTurn[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  let pendingResults: Anthropic.ToolResultBlockParam[] = [];
  let callIds: string[] = [];
  const flush = () => {
    if (pendingResults.length > 0) out.push({ role: "user", content: pendingResults });
    pendingResults = [];
  };
  for (const t of turns) {
    if (t.role === "system") continue;
    if (t.role === "tool") {
      const id = t.toolCallId ?? callIds.shift() ?? `call_${out.length}_${pendingResults.length}`;
      pendingResults.push({ type: "tool_result", tool_use_id: id, content: t.content });
      continue;
    }
    flush();
    if (t.role === "assistant") {
      const blocks: Anthropic.ContentBlockParam[] = [];
      if (t.content.trim().length > 0) blocks.push({ type: "text", text: t.content });
      callIds = [];
      for (const [i, c] of (t.toolCalls ?? []).entries()) {
        const id = c.id ?? `call_${out.length}_${i}`;
        callIds.push(id);
        blocks.push({ type: "tool_use", id, name: c.name, input: c.arguments });
      }
      if (blocks.length > 0) out.push({ role: "assistant", content: blocks });
      continue;
    }
    const last = out.at(-1);
    if (last?.role === "user" && typeof last.content === "string")
      last.content = `${last.content}\n\n${t.content}`;
    else out.push({ role: "user", content: t.content });
  }
  flush();
  return out;
}

/**
 * The chatbot's model for where the code is running. `EVALPROOF_MODEL_ACCESS=api` is set only in the live deployment's
 * settings, together with the key; everywhere else, including the instructor's run, the bot uses `claude -p`.
 */
export function chatForEnvironment(env: NodeJS.ProcessEnv = process.env): ChatModel {
  if (env.EVALPROOF_MODEL_ACCESS === "api") {
    const apiKey = env.ANTHROPIC_API_KEY;
    if (apiKey === undefined || apiKey.length === 0) {
      throw new Error(
        "EVALPROOF_MODEL_ACCESS=api is set, but the deployment has no Anthropic API key",
      );
    }
    return new AnthropicChat({ apiKey });
  }
  return new ClaudeCliChat();
}

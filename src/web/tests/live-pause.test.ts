import { afterEach, describe, expect, it } from "vitest";

import { POST as approve } from "../lib/api/approve";
import { POST as card } from "../lib/api/card";
import { POST as chat } from "../lib/api/chat";
import { GET as status } from "../lib/api/status";
import { LIVE_CHAT_PAUSED_MESSAGE, liveChatPaused } from "../lib/live";

const post = (body: unknown) =>
  new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify(body) });

describe("pausing the live chat on a deployed site", () => {
  afterEach(() => {
    delete process.env.EVALPROOF_LIVE_CHAT;
  });

  it("is off unless the host sets EVALPROOF_LIVE_CHAT=paused, so a local run is never paused", () => {
    expect(liveChatPaused({})).toBe(false);
    expect(liveChatPaused({ EVALPROOF_LIVE_CHAT: "on" })).toBe(false);
    expect(liveChatPaused({ EVALPROOF_LIVE_CHAT: "paused" })).toBe(true);
  });

  it("when paused, chat, card answers and approvals return a clear 503 before any model is called", async () => {
    process.env.EVALPROOF_LIVE_CHAT = "paused";
    for (const handler of [chat, card, approve]) {
      const r = await handler(post({ message: "When was order #1042 delivered?" }));
      expect(r.status).toBe(503);
      expect(((await r.json()) as { error: string }).error).toBe(LIVE_CHAT_PAUSED_MESSAGE);
    }
    expect(await (await status()).json()).toEqual({
      liveChatPaused: true,
      message: LIVE_CHAT_PAUSED_MESSAGE,
    });
  });

  it("when not paused, the status says so", async () => {
    expect(await (await status()).json()).toEqual({ liveChatPaused: false, message: null });
  });
});

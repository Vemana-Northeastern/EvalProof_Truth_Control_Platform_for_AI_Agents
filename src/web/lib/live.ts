import { json } from "@/lib/http";

/**
 * The deployed site can pause its live chat (no model calls, so no API spending) while every page stays up. It is
 * switched on only by EVALPROOF_LIVE_CHAT=paused in the host's settings; a local run is never paused and keeps using
 * `claude -p`.
 */
export const LIVE_CHAT_PAUSED_MESSAGE =
  "The live chat is paused on this site, so no model is called. Watch the explainer video on the home page, or run EvalProof locally with `claude -p` (see the README).";

export function liveChatPaused(env: Record<string, string | undefined> = process.env): boolean {
  return env.EVALPROOF_LIVE_CHAT === "paused";
}

export function pausedResponse(): Response {
  return json({ error: LIVE_CHAT_PAUSED_MESSAGE, paused: true }, 503);
}

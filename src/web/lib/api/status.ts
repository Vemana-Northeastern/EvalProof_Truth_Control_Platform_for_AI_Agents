import { json } from "@/lib/http";
import { LIVE_CHAT_PAUSED_MESSAGE, liveChatPaused } from "@/lib/live";

/** Whether this site's live chat is paused, so the pages can say so before anyone types. */
export async function GET(): Promise<Response> {
  const paused = liveChatPaused();
  return json({ liveChatPaused: paused, message: paused ? LIVE_CHAT_PAUSED_MESSAGE : null });
}

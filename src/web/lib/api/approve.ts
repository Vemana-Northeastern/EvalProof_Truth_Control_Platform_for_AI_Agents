import { liveChatPaused, pausedResponse } from "@/lib/live";
import { currentSession, json, noSession, readJson } from "@/lib/http";
import { staffApprove } from "@/lib/store";
import { turnView } from "@/lib/view";

/** Staff approve a confirmed action that needs staff approval. The gateway still checks the customer's consent. */
export async function POST(request: Request): Promise<Response> {
  if (liveChatPaused()) return pausedResponse();
  const session = await currentSession();
  if (!session) return noSession();
  const body = await readJson(request);
  if (typeof body.actionRequestId !== "string") {
    return json({ error: "actionRequestId is required." }, 400);
  }
  const turn = await staffApprove(session, body.actionRequestId);
  return json(turnView(turn));
}

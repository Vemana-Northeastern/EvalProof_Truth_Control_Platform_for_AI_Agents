import { liveChatPaused, pausedResponse } from "@/lib/live";
import { currentSession, json, noSession, readJson } from "@/lib/http";
import { answerCard } from "@/lib/store";
import { turnView } from "@/lib/view";

/** The customer confirms or cancels a confirmation card. The action runs only through the gateway, once. */
export async function POST(request: Request): Promise<Response> {
  if (liveChatPaused()) return pausedResponse();
  const session = await currentSession();
  if (!session) return noSession();
  const body = await readJson(request);
  if (typeof body.actionRequestId !== "string" || typeof body.confirm !== "boolean") {
    return json({ error: "actionRequestId and confirm are required." }, 400);
  }
  const turn = await answerCard(session, body.actionRequestId, body.confirm);
  return json(turnView(turn));
}

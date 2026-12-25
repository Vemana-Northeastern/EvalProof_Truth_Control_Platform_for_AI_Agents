import { liveChatPaused, pausedResponse } from "@/lib/live";
import { currentSession, json, noSession, readJson } from "@/lib/http";
import { customerTurn } from "@/lib/store";
import { turnView } from "@/lib/view";

/** A customer message: the chatbot drafts a reply and EvalProof reviews it before anything is shown. */
export async function POST(request: Request): Promise<Response> {
  if (liveChatPaused()) return pausedResponse();
  const session = await currentSession();
  if (!session) return noSession();
  const body = await readJson(request);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length === 0 || message.length > 1000)
    return json({ error: "Write a message of 1 to 1000 characters." }, 400);
  const turn = await customerTurn(session, message);
  return json(turnView(turn));
}

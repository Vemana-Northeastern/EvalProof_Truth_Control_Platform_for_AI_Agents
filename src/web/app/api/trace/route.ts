import { currentSession, json, noSession } from "@/lib/http";
import { spansView } from "@/lib/view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every span recorded during one turn: the chatbot calls, each agent step and each model call. */
export async function GET(request: Request): Promise<Response> {
  const session = await currentSession();
  if (!session) return noSession();
  const id = new URL(request.url).searchParams.get("turn");
  const turn = session.turns.find((t) => t.id === id);
  return turn
    ? json({ turnId: turn.id, spans: spansView(turn) })
    : json({ error: "No such turn." }, 404);
}

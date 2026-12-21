import { currentSession, json, noSession, readJson } from "@/lib/http";
import { updateSettings } from "@/lib/store";
import { sessionView } from "@/lib/view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Choose the chatbot's variant and fault switches. A change starts a new conversation. */
export async function POST(request: Request): Promise<Response> {
  const session = await currentSession();
  if (!session) return noSession();
  updateSettings(session, await readJson(request));
  return json(sessionView(session));
}

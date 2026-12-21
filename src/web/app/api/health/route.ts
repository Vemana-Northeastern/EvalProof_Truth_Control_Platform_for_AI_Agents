import { currentSession, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Whether the chatbot's model can answer, so staff see an error state rather than silence. */
export async function GET(): Promise<Response> {
  const session = await currentSession();
  if (!session) return json({ ok: false, detail: "No session." });
  return json(await session.bot.health());
}

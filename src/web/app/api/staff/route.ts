import { currentSession, json, noSession } from "@/lib/http";
import { receipts } from "@/lib/store";
import { turnView } from "@/lib/view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The staff view of this session: tickets for held replies, and every review with its findings. */
export async function GET(): Promise<Response> {
  const session = await currentSession();
  if (!session) return noSession();
  const turns = session.turns.map(turnView);
  return json({
    tickets: turns.flatMap((t) => (t.ticket ? [t.ticket] : [])),
    turns,
    receipts: receipts(session).length,
    actionLog: session.ports.evidence.actions,
    orders: [...session.ports.evidence.records.values()],
  });
}

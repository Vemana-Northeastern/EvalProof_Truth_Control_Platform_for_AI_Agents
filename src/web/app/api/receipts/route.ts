import { currentSession, json, noSession } from "@/lib/http";
import { receipts } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** This session's receipt chain, for the verifier page, which checks it in the browser. */
export async function GET(): Promise<Response> {
  const session = await currentSession();
  return session ? json({ receipts: receipts(session) }) : noSession();
}

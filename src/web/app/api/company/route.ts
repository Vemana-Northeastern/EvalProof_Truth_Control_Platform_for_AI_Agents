import { currentSession, json, noSession, readJson } from "@/lib/http";
import { setCompany } from "@/lib/store";
import { sessionView } from "@/lib/view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Use your own made-up company data ({ company: {...} }) or go back to the sample company ({ company: null }).
 * The input is validated, anything that looks like personal data is refused, and a new conversation starts.
 */
export async function POST(request: Request): Promise<Response> {
  const session = await currentSession();
  if (!session) return noSession();
  const body = (await readJson(request)) as { company?: unknown };
  if (!("company" in body)) return json({ error: "company is required (or null)." }, 400);
  const result = setCompany(session, body.company ?? null);
  if (!result.ok) return json({ error: result.reason }, 400);
  return json(sessionView(session));
}

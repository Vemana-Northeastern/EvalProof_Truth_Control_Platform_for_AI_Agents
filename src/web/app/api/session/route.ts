import { cookies } from "next/headers";

import { COOKIE, currentSession, json, noSession, readJson } from "@/lib/http";
import { checkDisplayName, createSession, endSession } from "@/lib/store";
import { sessionView } from "@/lib/view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Start a session with a display name only. The id goes in an HttpOnly cookie; nothing personal is stored. */
export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  const checked = checkDisplayName(body.displayName);
  if (!checked.ok) return json({ error: checked.reason }, 400);
  const session = createSession(checked.name);
  const jar = await cookies();
  jar.set(COOKIE, session.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 4,
  });
  return json(sessionView(session), 201);
}

export async function GET(): Promise<Response> {
  const session = await currentSession();
  return session ? json(sessionView(session)) : noSession();
}

/** End the session: its data is deleted and the cookie cleared. */
export async function DELETE(): Promise<Response> {
  const session = await currentSession();
  if (session) endSession(session.id);
  const jar = await cookies();
  jar.delete(COOKIE);
  return json({ ended: true });
}

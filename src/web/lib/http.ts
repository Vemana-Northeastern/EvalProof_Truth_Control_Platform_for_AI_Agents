import { cookies } from "next/headers";

import { getSession, type Session } from "./store";

export const COOKIE = "evalproof_session";

export async function currentSession(): Promise<Session | null> {
  const jar = await cookies();
  return getSession(jar.get(COOKIE)?.value);
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export const noSession = (): Response => json({ error: "Start a session first." }, 401);

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

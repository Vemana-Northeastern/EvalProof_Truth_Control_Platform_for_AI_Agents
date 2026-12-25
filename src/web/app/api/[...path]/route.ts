import * as approve from "@/lib/api/approve";
import * as card from "@/lib/api/card";
import * as chat from "@/lib/api/chat";
import * as company from "@/lib/api/company";
import * as health from "@/lib/api/health";
import * as receipts from "@/lib/api/receipts";
import * as session from "@/lib/api/session";
import * as settings from "@/lib/api/settings";
import * as staff from "@/lib/api/staff";
import * as status from "@/lib/api/status";
import * as trace from "@/lib/api/trace";

// Every API route is served by this one handler, so on a serverless host they all run in the same function and
// share its memory, where the sessions live. Separate route files became separate functions on Vercel, and a session
// created by one was not visible to the others (found by the first live deployment).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Method = "GET" | "POST" | "DELETE";
type Handler = (request: Request) => Promise<Response>;
const ROUTES: Record<string, Partial<Record<Method, Handler>>> = {
  approve,
  card,
  chat,
  company,
  health,
  receipts,
  session,
  settings,
  staff,
  status,
  trace,
};

async function dispatch(
  method: Method,
  request: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await context.params;
  const handler = ROUTES[path.join("/")]?.[method];
  if (handler === undefined) return Response.json({ error: "Not found." }, { status: 404 });
  return handler(request);
}

export const GET = (r: Request, c: { params: Promise<{ path: string[] }> }) =>
  dispatch("GET", r, c);
export const POST = (r: Request, c: { params: Promise<{ path: string[] }> }) =>
  dispatch("POST", r, c);
export const DELETE = (r: Request, c: { params: Promise<{ path: string[] }> }) =>
  dispatch("DELETE", r, c);

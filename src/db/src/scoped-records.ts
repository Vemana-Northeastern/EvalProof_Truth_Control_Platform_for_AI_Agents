/**
 * Scoped, read-only access to company records.
 *
 * Every lookup is filtered by workspace and scope ("base" or a demo session id), so one session can
 * never read another session's copy. Every lookup returns a LookupResult: found, empty or error.
 * Failures are reported as `error` with a kind; they are never turned into "nothing found".
 */
import { LookupResultSchema, type LookupResult } from "@evalproof/shared";

export interface RecordScope {
  workspaceId: string;
  /** "base" for the workspace's original data, or a demo session id for its private copy. */
  scope: string;
}

export interface RecordQuery extends RecordScope {
  tableName: string;
  recordKey: string;
}

/** The minimal slice of the database client this module needs (keeps it testable without a database). */
export interface RecordReader {
  record: {
    findMany(args: {
      where: { workspaceId: string; scope: string; tableName: string; recordKey: string };
      select: { tableName: true; recordKey: true };
    }): Promise<{ tableName: string; recordKey: string }[]>;
  };
}

export function describeQuery(q: RecordQuery): string {
  return `${q.tableName} by key ${q.recordKey} in scope ${q.scope}`;
}

function classifyError(
  error: unknown,
): "unavailable" | "timeout" | "malformed_input" | "permission_denied" {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/timeout|timed out/i.test(text)) return "timeout";
  if (/permission|denied|not authorized/i.test(text)) return "permission_denied";
  if (/invalid|malformed|uuid|validation/i.test(text)) return "malformed_input";
  return "unavailable";
}

export async function findRecord(
  db: RecordReader,
  q: RecordQuery,
  now: () => Date = () => new Date(),
): Promise<LookupResult> {
  const query = describeQuery(q);
  if (!q.workspaceId || !q.scope || !q.tableName || !q.recordKey) {
    return {
      state: "error",
      query,
      kind: "malformed_input",
      message: "workspace, scope, table and key are all required",
    };
  }
  try {
    const rows = await db.record.findMany({
      where: {
        workspaceId: q.workspaceId,
        scope: q.scope,
        tableName: q.tableName,
        recordKey: q.recordKey,
      },
      select: { tableName: true, recordKey: true },
    });
    const readAt = now().toISOString();
    if (rows.length === 0) {
      return LookupResultSchema.parse({ state: "empty", query, readAt });
    }
    return LookupResultSchema.parse({
      state: "found",
      query,
      readAt,
      records: rows.map((r) => ({ table: r.tableName, id: r.recordKey })),
    });
  } catch (error) {
    return {
      state: "error",
      query,
      kind: classifyError(error),
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

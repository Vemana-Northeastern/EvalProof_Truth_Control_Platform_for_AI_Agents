/**
 * Database integration tests. They need the local Postgres from docker-compose.yml and run with
 * `pnpm --filter @evalproof/db test:db` (which applies migrations first). They are not part of the
 * no-database unit run.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "../../src/client.js";
import { findRecord } from "../../src/scoped-records.js";

const db = createClient();
const workspaceId = randomUUID();

beforeAll(async () => {
  const ws = await db.workspace.create({
    data: { id: workspaceId, name: "Test company", slug: `test-${workspaceId}`, kind: "SAMPLE" },
  });
  const ds = await db.dataset.create({
    data: { workspaceId: ws.id, name: "orders", source: "test fixture", provenance: "SOURCE" },
  });
  await db.record.createMany({
    data: [
      {
        workspaceId,
        datasetId: ds.id,
        scope: "base",
        tableName: "orders",
        recordKey: "#W1042",
        data: { status: "delivered" },
        provenance: "SOURCE",
      },
      {
        workspaceId,
        datasetId: ds.id,
        scope: "session-a",
        tableName: "orders",
        recordKey: "#W1042",
        data: { status: "cancelled" },
        provenance: "SOURCE",
      },
    ],
  });
});

afterAll(async () => {
  await db.workspace.delete({ where: { id: workspaceId } });
  await db.$disconnect();
});

describe("scoped record access against Postgres", () => {
  it("finds a record in its own scope", async () => {
    const result = await findRecord(db, {
      workspaceId,
      scope: "session-a",
      tableName: "orders",
      recordKey: "#W1042",
    });
    expect(result.state).toBe("found");
  });

  it("does not see a record that exists only in another session's scope", async () => {
    const result = await findRecord(db, {
      workspaceId,
      scope: "session-b",
      tableName: "orders",
      recordKey: "#W1042",
    });
    expect(result.state).toBe("empty");
  });

  it("does not see records of another workspace", async () => {
    const result = await findRecord(db, {
      workspaceId: randomUUID(),
      scope: "base",
      tableName: "orders",
      recordKey: "#W1042",
    });
    expect(result.state).toBe("empty");
  });

  it("reports an unreachable database as error, not empty", async () => {
    const broken = createClient("postgresql://evalproof@127.0.0.1:1/evalproof");
    const result = await findRecord(broken, {
      workspaceId,
      scope: "base",
      tableName: "orders",
      recordKey: "#W1042",
    });
    expect(result.state).toBe("error");
    await broken.$disconnect();
  });

  it("rejects a second ticket update made with a stale version", async () => {
    // Optimistic concurrency: an update must match the version it read.
    const conv = await db.bot.create({
      data: {
        workspaceId,
        name: `bot-${randomUUID()}`,
        kind: "DEMO",
        versions: { create: { label: "v1", config: {} } },
      },
      include: { versions: true },
    });
    const version = conv.versions[0];
    if (!version) throw new Error("bot version was not created");
    const conversation = await db.conversation.create({
      data: { workspaceId, scope: "session-a", botVersionId: version.id },
    });
    const review = await db.review.create({
      data: { conversationId: conversation.id, draftText: "draft", outcome: "HOLD" },
    });
    const ticket = await db.ticket.create({
      data: {
        workspaceId,
        reviewId: review.id,
        priority: "HIGH",
        dueAt: new Date(Date.now() + 15 * 60_000),
      },
    });

    const first = await db.ticket.updateMany({
      where: { id: ticket.id, version: ticket.version },
      data: { status: "APPROVED", version: { increment: 1 } },
    });
    const second = await db.ticket.updateMany({
      where: { id: ticket.id, version: ticket.version },
      data: { status: "REJECTED", version: { increment: 1 } },
    });
    expect(first.count).toBe(1);
    expect(second.count).toBe(0);
    const final = await db.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(final.status).toBe("APPROVED");
  });
});

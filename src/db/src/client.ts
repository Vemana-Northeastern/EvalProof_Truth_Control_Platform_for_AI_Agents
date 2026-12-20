/**
 * Creates the Prisma client over the pg driver adapter.
 *
 * The connection string comes from DATABASE_URL, falling back to the local docker-compose database.
 * No credentials are embedded: the local database trusts connections from 127.0.0.1 only.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

export const LOCAL_DATABASE_URL = "postgresql://evalproof@127.0.0.1:5433/evalproof";

export function createClient(
  connectionString: string = process.env.DATABASE_URL ?? LOCAL_DATABASE_URL,
) {
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export type DbClient = ReturnType<typeof createClient>;

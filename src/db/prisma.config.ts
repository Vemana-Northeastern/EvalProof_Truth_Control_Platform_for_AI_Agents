// Prisma CLI configuration. The connection string comes from DATABASE_URL; the fallback is the local
// docker-compose database (no password, 127.0.0.1 only), so no secret ever lives in this file.
import { defineConfig } from "prisma/config";

export const LOCAL_DATABASE_URL = "postgresql://evalproof@127.0.0.1:5433/evalproof";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? LOCAL_DATABASE_URL },
});

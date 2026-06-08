import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

// Prisma 7 has no built-in query engine — it connects through a driver adapter.
// For local SQLite we use better-sqlite3. The URL is resolved relative to the
// process working directory (the project root), so `file:./prisma/dev.db`
// points at prisma/dev.db when running `next dev`, the worker, or tests.
const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";

function createPrismaClient() {
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

// Reuse a single client across hot reloads in development to avoid exhausting
// connections / re-opening the SQLite file on every change.
const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrismaClient>;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

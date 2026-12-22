import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

dotenv.config({ override: true });

function buildDatabaseUrl(): string {
  const user = encodeURIComponent(process.env.DB_USER || "");
  const password = encodeURIComponent(process.env.DB_PASSWORD || "");
  const host = process.env.DB_HOST || "localhost";
  const port = process.env.DB_PORT || "3306";
  const dbName = process.env.DB_NAME || "";

  return `mysql://${user}:${password}@${host}:${port}/${dbName}`;
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: buildDatabaseUrl(),
      },
    },
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
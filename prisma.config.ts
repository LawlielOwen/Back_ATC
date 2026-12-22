
import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

dotenv.config({ override: true });

function buildDatabaseUrl(): string {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DATABASE_URL } = process.env;

  if (DB_HOST && DB_USER && DB_NAME) {
    const user = encodeURIComponent(DB_USER);
    const password = encodeURIComponent(DB_PASSWORD || "");
    const port = DB_PORT || "3306";
    return `mysql://${user}:${password}@${DB_HOST}:${port}/${DB_NAME}`;
  }

  return DATABASE_URL || "mysql://placeholder:placeholder@localhost:3306/placeholder";
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  engine: "classic",
  datasource: {
    url: buildDatabaseUrl(),
  },
});

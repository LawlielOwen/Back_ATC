import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

dotenv.config();

const user = encodeURIComponent(process.env.DB_USER || "");
const password = encodeURIComponent(process.env.DB_PASSWORD || "");
const host = process.env.DB_HOST || "localhost";
const port = process.env.DB_PORT || "3306";
const dbName = process.env.DB_NAME || "";

export const prisma = new PrismaClient({
  datasources: {
    db: {
      url: `mysql://${user}:${password}@${host}:${port}/${dbName}`,
    },
  },
});
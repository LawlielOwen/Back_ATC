"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const config_1 = require("prisma/config");
dotenv_1.default.config({ override: true });
function buildDatabaseUrl() {
    const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DATABASE_URL } = process.env;
    if (DB_HOST && DB_USER && DB_NAME) {
        const user = encodeURIComponent(DB_USER);
        const password = encodeURIComponent(DB_PASSWORD || "");
        const port = DB_PORT || "3306";
        return `mysql://${user}:${password}@${DB_HOST}:${port}/${DB_NAME}`;
    }
    return DATABASE_URL || "mysql://placeholder:placeholder@localhost:3306/placeholder";
}
exports.default = (0, config_1.defineConfig)({
    schema: "prisma/schema.prisma",
    migrations: {
        path: "prisma/migrations",
    },
    engine: "classic",
    datasource: {
        url: buildDatabaseUrl(),
    },
});

// Used ONLY by Better Auth's schema tool, never by the Worker:
//   npx auth generate --config scripts/auth-schema.ts --output migrations/0001_better_auth.sql
// The tool can't reach D1 (only a Worker can), so we hand it an empty in-memory SQLite database.
// It compares our plugins with that empty database and writes the SQL for every table they need.
// The same createAuth() as the Worker, so the tables always match the real configuration.
import { DatabaseSync } from "node:sqlite";
import { createAuth } from "../src/auth";

export const { auth } = createAuth({
  database: new DatabaseSync(":memory:"),
  baseURL: "http://localhost:5173",
  secret: "schema-generation-only-not-a-real-secret",
});

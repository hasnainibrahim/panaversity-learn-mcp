// Runs before each test file: creates Better Auth's tables in the test's own local D1 database.
import { applyD1Migrations, env } from "cloudflare:test";

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

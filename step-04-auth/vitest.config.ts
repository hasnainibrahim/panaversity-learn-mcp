// Runs the tests inside the real Workers runtime (workerd), using the same cloudflare.config.ts as the app.
import { defineConfig } from "vitest/config";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";

// The SQL files that create Better Auth's tables. test/setup.ts applies them to a fresh, local D1.
const migrations = await readD1Migrations("./migrations");

export default defineConfig({
  plugins: [
    cloudflareTest({
      config: true,
      miniflare: {
        // Test-only values, so the tests never need your real .dev.vars or secrets.
        bindings: {
          BETTER_AUTH_URL: "http://localhost",
          BETTER_AUTH_SECRET: "test-only-secret-that-is-long-enough-1234567890",
          TEST_MIGRATIONS: migrations,
        },
      },
    }),
  ],
  test: { setupFiles: ["./test/setup.ts"] },
});

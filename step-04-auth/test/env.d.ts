// The tests get one extra binding the real Worker doesn't have: the SQL migrations to apply.
declare namespace Cloudflare {
  interface Env {
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}

// The Worker's settings, written by `cf migrate` from the old wrangler.jsonc.
// It is TypeScript, so a typo in a setting's name shows up as a type error.
//
// From step 04 it is a function: cf passes in the "mode", which is "development" during
// `npm run dev` and "production" when you deploy. We use it to give Better Auth the right address.
import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ mode }) => ({
	worker: {
		// Each step deploys as its own Worker, so earlier steps stay live for grading.
		name: "learn-mcp-step-05",
		// Newest date the local workerd runtime supports (2026-12-15); step created 2026-12-30. No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-15",
		entrypoint: "src/index.ts",
		observability: {
			enabled: true,
		},
		env: {
			// TEMPORARY: the notes tools leave in this step, so step 05 gets no notes storage of its own.
			// This id is a stand-in: local runs and tests work with it, but a deploy would fail on purpose.
			NOTES: bindings.kv({
				id: "temporary-notes-removed-in-step-05",
			}),
			// Step 05's own sign-in database, learn-mcp-step-05-auth. Better Auth keeps users,
			// sessions, companies and connected apps here. D1 holds auth data only.
			DB: bindings.d1({
				id: "bfefc2c8-2326-40c0-8da2-6ffe6f98507d",
			}),
			// Where this Worker is reachable. Better Auth puts it in every token and discovery document,
			// so it must match the address Claude and ChatGPT actually use.
			BETTER_AUTH_URL: bindings.text(
				mode === "development" ? "http://localhost:5173" : "https://learn-mcp-step-05.fde102.workers.dev",
			),
			// Signs cookies and sign-in links. Locally it comes from .dev.vars; once deployed, from
			// `cf workers secrets update BETTER_AUTH_SECRET`, which you run in your own terminal.
			BETTER_AUTH_SECRET: bindings.secret(),
		},
	},
}));

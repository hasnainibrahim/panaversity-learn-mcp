// The Worker's settings, written by `cf migrate` from the old wrangler.jsonc.
// It is TypeScript, so a typo in a setting's name shows up as a type error.
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		// Each step deploys as its own Worker, so earlier steps stay live for grading.
		name: "learn-mcp-step-03",
		// Today's date in UTC. No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-15",
		entrypoint: "src/index.ts",
		observability: {
			enabled: true,
		},
		env: {
			// Step 03's own KV namespace, learn-mcp-step-03-notes, so Step 02's notes stay untouched.
			NOTES: bindings.kv({
				id: "ceeed1b0ba3741b185c5a08e8354df41",
			}),
		},
	},
});

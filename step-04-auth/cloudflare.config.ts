// The Worker's settings, written by `cf migrate` from the old wrangler.jsonc.
// It is TypeScript, so a typo in a setting's name shows up as a type error.
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		// Each step deploys as its own Worker, so earlier steps stay live for grading.
		name: "learn-mcp-step-04",
		// Newest date the local workerd runtime supports (2026-12-15); step created 2026-12-18. No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-15",
		entrypoint: "src/index.ts",
		observability: {
			enabled: true,
		},
		env: {
			// Step 04's own KV namespace, learn-mcp-step-04-notes, so Step 03's notes stay untouched.
			NOTES: bindings.kv({
				id: "d1985a2c5793c8f28d4a7acd38d3b9cd",
			}),
		},
	},
});

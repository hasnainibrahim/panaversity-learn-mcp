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
			// TODO: still Step 02's KV namespace. Replace with learn-mcp-step-03-notes before any deploy.
			NOTES: bindings.kv({
				id: "081a5c2cd6404e86b6c852ec3913c121",
			}),
		},
	},
});

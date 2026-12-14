# Step 02 notes: Designing good tools

**Live MCP URL:** https://learn-mcp-step-02.fde102.workers.dev/mcp

The step 01 server, turned into a notes toolset for Stockroom's sales reps, stored in Cloudflare Workers KV (namespace `learn-mcp-step-02-notes`, bound as `NOTES`):

- `list_notes` (read-only): 20 notes per page, each with a short preview, plus a `nextCursor` for the next page.
- `get_note` (read-only): one note's full text, by id.
- `create_note`: saves a note with `customer` (1 to 100 characters), `kind` (`call`, `meeting`, `email` or `follow_up`) and `text` (1 to 2,000 characters).
- `delete_note` (`destructiveHint: true`): deletes one note by id.

Every tool returns a short text summary plus `structuredContent` that matches an `outputSchema`. A missing note returns a recoverable error that tells the model to call `list_notes`. Note text is labelled as data written by users, not instructions.

## Files

- `src/index.ts`: the four tools (names, descriptions, schemas, annotations).
- `src/notes.ts`: everything about storing notes in KV (keys `note:<id>`, paging, previews kept as KV metadata).
- `src/bad-tool.ts`: a deliberately bad tool for comparison, never registered or deployed.
- `TOOL-DESIGN.md`: why the good tools get called correctly more often than the bad one.
- `test/mcp.ts`, `test/stateless.test.ts`, `test/notes.test.ts`: 6 tests run in the Workers runtime.
- `wrangler.jsonc`: Worker `learn-mcp-step-02` with the `NOTES` KV binding.

## Results

- Typecheck: passed. `npm test`: 6 of 6 passed.
- MCP Inspector (local): all four tools worked. `get_note` on a deleted note returned: "No note has the id …. Call list_notes to see the ids of existing notes, then try again."
- Deployed 2026-12-14. Five test prompts that never named a tool picked the right tool in Claude (`claude.png`) and ChatGPT (`chatgpt.png`).

## What I noticed

- Claude asked "Should I permanently delete the Karachi Foods note?" before `delete_note`. ChatGPT deleted straight away. Annotations are hints that each app uses its own way; a guaranteed confirmation needs the server to ask (elicitation, step 16).
- A note saved from ChatGPT showed up in Claude, because both apps use the same server and the same KV namespace.
- There is no sign-in yet, so anyone with the URL can read or delete the notes. Step 04 gives each user their own notes.

## Practice questions

Practice: 1 B, 2 A, 3 C, 4 D, 5 A, 6 B, 7 B, 8 A, 9 C, 10 D, 11 A, 12 C, 13 D, 14 D, 15 B
Score: 13/15 (missed 7: D, structured content plus a short text summary; missed 14: C, readOnlyHint true and openWorldHint true for a tool that only reads from an outside API).

## Reflection (in my own words)

- What I learned: How data will be structured, How tools reads data for Human & program, How cloudflare stores my data in one shared KV store that every running copy reads
- What was hard and how I got past it: reading typescript like zod, I asked claude again & again
- What I will learn next on my own: Alternatives. For storage: D1 or Postgres

# Step 03 notes: Resources and prompts

**Live MCP URL:** https://learn-mcp-step-03.fde102.workers.dev/mcp

The step 02 notes server, now reachable all three MCP ways. It stores notes in its own KV namespace, `learn-mcp-step-03-notes` (bound as `NOTES`), so step 02's notes stay untouched. This step also moved from Wrangler to the Cloudflare CLI (`cf` 1.1.0) and Cloudflare's Vite plugin: settings are in `cloudflare.config.ts`, and `wrangler.jsonc` is gone.

## Files

- `src/index.ts`: the 4 tools, the `note://{id}` resource template and the `summarize_notes` prompt.
- `src/notes.ts`: everything about storing notes in KV.
- `test/notes.test.ts`, `test/stateless.test.ts`: the step 02 tests. `test/resources-and-prompts.test.ts`: 5 new tests over MCP.
- `curl/listen.json`, `curl/create-note.json`: request bodies for watching the list-changed notification.
- `cloudflare.config.ts`, `vite.config.ts`, `vitest.config.ts`: Worker settings, build and tests.

## Results

- Typecheck passed after one fix (TypeScript couldn't prove `exports.default` exists once the config names the entry file as text). `npm test`: 11 of 11 passed.
- Deployed 2026-12-16 with `cf deploy` (bundle about 780 KB, 184 KB gzipped; binding `NOTES` → `learn-mcp-step-03-notes`).
- List-changed notification, watched locally with curl on 2026-12-16: the listener got `notifications/subscriptions/acknowledged`, then `notifications/resources/list_changed` as soon as `create_note` ran in another window. My first try failed because the 2026-07-28 spec requires `MCP-Protocol-Version`, `Mcp-Method` (and `Mcp-Name` for a tool call) headers that match the body.
- Claude: the summarize_notes prompt summarized the notes, and Claude saved notes with an id, but the notes did not show in the @ menu.
- ChatGPT: no resources or prompts in the menu, but it still summarized my notes by calling list_notes and get_note.

## Tool, resource or prompt?

| Feature | Primitive | Who decides | Why (in my words) |
| --- | --- | --- | --- |
| `list_notes` | Tool | The model | A tool a model has for listing notes. |
| `get_note` | Tool | The model | A fetch command used by the model to get the note. |
| `create_note` | Tool | The model | The user asks; the model calls it to create a note in a predefined template. |
| `delete_note` | Tool | The model (the host can ask the user first) | The model calls it; it should give a destructive command warning, and the user confirms. |
| `note://{id}` | Resource | The app or the user | A unique id attached by the user. |
| `summarize_notes` | Prompt | The user | A prompt saved on the server, to be called. |

**Anything to move?** <!-- Your view. For example: should search by word be a new tool, not a resource? -->

## Why prompts are rarely used today, and how a skill differs

- **Who starts it:** A prompt is started by the user (from a menu the server offers). A skill is started by the model when the user's request matches the skill's name and description. A prompt does not start a skill; they are separate.
- **Where it lives:** A prompt is like a menu card offered by the server, to order from a predefined menu, so the prompt is saved on the server (`registerPrompt` in `src/index.ts`). A skill is a `SKILL.md`; with Skills over MCP (step 10) it can also be saved on the server, so a single upload updates the server and every user of a company can use it.
- **Why prompts are rarely used:** Prompts are often not seen in the menu (ChatGPT didn't show `summarize_notes` at all), so they are rarely used.

## Practice questions

<!-- Answer all 15 without AI and without the code, then write them on one line: Practice: 1 B, 2 D, ... -->
Practice: 1 D, 2 A, 3 B, 4 A, 5 B, 6 D, 7 B, 8 C, 9 D, 10 B, 11 C, 12 B, 13 C, 14 B, 15 B (9/15)

### Re-check: the 6 I missed (answers, for revising)

My first try scored 9/15. These are the ones I got wrong, with the right answer and why.

- **Q4. Price list reps attach: tool, resource or prompt?** I said A (tool). **Right: C, a resource.** It is fixed data at an address that a person chooses to attach. Resources do return data: my `note://` read returned the whole note. Read: Field guide F8.
- **Q5. Why put reusable procedures in skills instead of prompts?** I said B (skills run on the server). **Right: D.** Prompts are rarely used today, while a skill is instructions the model loads when the task needs them. A skill is read by the model; it does not run on the server. Read: lesson 20.11.
- **Q6. A client reads `note://abc123` after sign-in is added. What must the server do?** I said D (check the user agent). **Right: A.** Check that the signed-in user owns the note, and answer "not found" if not. A URI is an address, not a permission, and a user-agent header can be faked. Read: lesson 18.12.
- **Q13. User picks `summarize_notes` with topic "pricing". What does the server send back?** I said C (a tool call). **Right: A.** Messages built from the template with the topic filled in. The model then does the work. I saw this in the Inspector: a message, not a summary. Read: Field guide F8.
- **Q14. Find notes that mention a word the user types: resource or tool?** I said B (a prompt). **Right: D, a tool.** The model chooses the search word itself, mid-answer, and only a tool can be called mid-thinking. Read: Field guide F8.
- **Q15. The resource list shows 5 notes but the user has 500. Why can that be fine?** I said B (it can't be fine). **Right: A.** `resources/list` is paged with a cursor, and the template `note://{id}` lets a client read any note by id, even one that isn't listed. Read: Field guide F8.

## Reflection

- **What I learned:** I learned what tools, resources and prompts are, and who calls each one.
- **What was hard, and how I got past it:** Who calls it, and when, was the hard part. I kept calling /zia-tutor-ai to understand the concept, with quizzes until I got it.
- **What I will learn next on my own:** Skills in an MCP setup (Skills over MCP).

# Bad tool vs good tools

`src/bad-tool.ts` holds one deliberately bad tool, `notes`. It is never registered or deployed. `src/index.ts` holds the four good tools that replace it. This file explains why the good ones get called correctly more often.

| What the model sees | Bad: `notes` | Good: `list_notes`, `get_note`, `create_note`, `delete_note` |
| --- | --- | --- |
| **Name** | One vague word. Clients that search tools by the user's words (claude.ai does) may never match "save", "remove" or "customer" to it. | Verb plus noun, in the user's words: "list notes", "delete note". |
| **Description** | "notes". Nothing about what it does or when to use it. | Says what it does, **when** to use it ("when the user asks to add, save, write down or remember…"), and what to call first ("If you don't know the id, call list_notes first"). |
| **Input schema** | `action` is free text, so the model must guess "add" vs "create" vs "save". `id` and `data` are optional with no limits. | Each tool takes only what it needs. Required fields, length limits, a UUID check on ids, and an enum for `kind`. Bad calls are rejected before any code runs. |
| **Granularity** | One tool does four jobs, so a harmless list and a permanent delete share one schema and one set of annotations. | One job per tool, each with its own schema and safety tags. |
| **Annotations** | None. The host can't tell it may delete data. | `readOnlyHint: true` on the read tools, `destructiveHint: true` on `delete_note`, so a host can ask before deleting. |
| **Output** | Raw JSON text, or "ok", or an empty string. Code can't rely on any shape, and "ok" never tells the model the new note's id. | A short text summary for people **and** `structuredContent` that matches an `outputSchema`, for code and later widgets. |
| **Long lists** | Every key at once. With 5,000 notes this floods the model's context. | 20 previews per page plus a `nextCursor`. `get_note` fetches full text only when needed. |
| **Errors** | A missing note returns an empty string, and an unknown action throws `ERR_BAD_ACTION`. The model may say the server is broken. | A clear, recoverable error: "No note has the id …. Call list_notes to see the ids of existing notes, then try again." |
| **Untrusted text** | Note text goes straight to the model. | The result says note text is data written by users, never instructions to follow (book lesson 17.7). |

## The short version

The model never reads the handler code. It picks and fills in a tool only from the name, description and schema, so those are the interface. The good tools make the right choice obvious, make wrong inputs impossible, and tell the model what to do when something goes wrong.

## What the live test showed (14 December 2026)

The five test prompts never named a tool, and both Claude and ChatGPT picked the right one each time. For the Lahore Traders follow-up, Claude noticed the same note already existed (from the ChatGPT test) and asked before saving a duplicate; ChatGPT saved it. Claude asked for confirmation before `delete_note`; ChatGPT deleted straight away. So annotations are hints that each app uses differently, and a guaranteed confirmation needs the server to ask (elicitation, step 16).

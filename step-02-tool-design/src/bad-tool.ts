// ⚠️ A DELIBERATELY BAD tool, kept only for comparison (see TOOL-DESIGN.md).
// It is NOT registered in index.ts, so it is never deployed or shown to a model.
// Compare it with list_notes, get_note, create_note and delete_note in index.ts.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadTool(server: McpServer, kv: KVNamespace): void {
  server.registerTool(
    "notes", // Vague name: which words in "save a note about Karachi Foods" point here? Only "notes".
    {
      // No title, and a description that says nothing about WHEN to use it.
      description: "notes",
      inputSchema: z.object({
        // One tool does four jobs, chosen by a free-text string: "list", "get", "add", "del"... or "remove"? "show"?
        action: z.string(),
        // Everything optional and unlimited: the model can send an empty string or a whole book.
        id: z.string().optional(),
        data: z.string().optional(),
      }),
      // No outputSchema and no annotations: the host can't tell this tool can delete data.
    },
    async ({ action, id, data }) => {
      if (action === "list") {
        const page = await kv.list();
        return { content: [{ type: "text", text: JSON.stringify(page.keys) }] }; // Raw JSON, every key, no paging.
      }
      if (action === "get") {
        const value = await kv.get(id!);
        return { content: [{ type: "text", text: value ?? "" }] }; // Missing note → an empty string, no explanation.
      }
      if (action === "add") {
        await kv.put(crypto.randomUUID(), data!);
        return { content: [{ type: "text", text: "ok" }] }; // "ok", but the model never learns the new id.
      }
      if (action === "del") {
        await kv.delete(id!); // Deletes with no hint to the host and no check that the note existed.
        return { content: [{ type: "text", text: "ok" }] };
      }
      throw new Error("ERR_BAD_ACTION"); // An opaque error the model can't recover from.
    },
  );
}

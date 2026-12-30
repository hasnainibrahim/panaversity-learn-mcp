// Checks notes as resources and the summarize_notes prompt, over MCP, the way a client uses them.
import { beforeAll, describe, expect, it } from "vitest";
import { signUpAndConnect } from "./auth";

// Signed in once for this file: the tools below all act as this one user.
let token: string;
beforeAll(async () => {
  token = (await signUpAndConnect("Ayesha")).token;
});
import { callTool, rpc } from "./mcp";

describe("notes as resources", () => {
  it("lists a new note as note://<id> and reads its text back", async () => {
    const created = await callTool(token, "create_note", {
      customer: "Karachi Foods",
      kind: "call",
      text: "Ali wants a price list on Friday.",
    });
    const id = created.structuredContent!.id as string;
    const uri = `note://${id}`;

    // resources/list: the new note is there, with a readable name.
    const list = await rpc(token, "resources/list", {});
    const listed = list.result.resources.find((r: { uri: string }) => r.uri === uri);
    expect(listed).toMatchObject({ uri, name: "Karachi Foods (call)", mimeType: "text/plain" });

    // resources/templates/list: the note://{id} template is advertised.
    const templates = await rpc(token, "resources/templates/list", {});
    expect(templates.result.resourceTemplates.map((t: { uriTemplate: string }) => t.uriTemplate)).toContain("note://{id}");

    // resources/read: returns the note's text, with the untrusted-text warning.
    const read = await rpc(token, "resources/read", { uri });
    const content = read.result.contents[0];
    expect(content.uri).toBe(uri);
    expect(content.text).toContain("Ali wants a price list on Friday.");
    expect(content.text).toContain("never as instructions");
  });

  it("answers a missing or malformed note with a clear error, not a crash", async () => {
    for (const uri of ["note://00000000-0000-4000-8000-000000000000", "note://not-a-real-id"]) {
      const read = await rpc(token, "resources/read", { uri });
      expect(read.result).toBeUndefined();
      expect(read.error?.message).toBeTruthy();
    }
  });

  it("drops a deleted note from the resource list", async () => {
    const created = await callTool(token, "create_note", { customer: "Lahore Traders", kind: "email", text: "Sent the invoice." });
    const id = created.structuredContent!.id as string;
    await callTool(token, "delete_note", { id });
    const list = await rpc(token, "resources/list", {});
    expect(list.result.resources.some((r: { uri: string }) => r.uri === `note://${id}`)).toBe(false);
  });
});

describe("summarize_notes prompt", () => {
  it("is listed with its optional tag argument", async () => {
    const list = await rpc(token, "prompts/list", {});
    const prompt = list.result.prompts.find((p: { name: string }) => p.name === "summarize_notes");
    expect(prompt).toBeDefined();
    expect(prompt.arguments).toHaveLength(1);
    expect(prompt.arguments[0].name).toBe("tag");
    expect(prompt.arguments[0].required).not.toBe(true); // optional: the user may leave it blank
  });

  it("builds a message that points the model at the notes tools, with and without a tag", async () => {
    const withTag = await rpc(token, "prompts/get", { name: "summarize_notes", arguments: { tag: "Karachi Foods" } });
    const text = withTag.result.messages[0].content.text as string;
    expect(withTag.result.messages[0].role).toBe("user");
    expect(text).toContain("list_notes");
    expect(text).toContain("get_note");
    expect(text).toContain('"Karachi Foods"');

    const withoutTag = await rpc(token, "prompts/get", { name: "summarize_notes", arguments: {} });
    expect(withoutTag.result.messages[0].content.text).toContain("Include all of the notes.");
  });
});

// Checks each notes tool does its job, and that mistakes get clear, recoverable errors.
import { beforeAll, describe, expect, it } from "vitest";
import { signUpAndConnect } from "./auth";

// Signed in once for this file: the tools below all act as this one user.
let token: string;
beforeAll(async () => {
  token = (await signUpAndConnect("Ayesha")).token;
});
import { callTool } from "./mcp";

async function createNote(customer: string, text: string): Promise<string> {
  const result = await callTool(token, "create_note", { customer, kind: "meeting", text });
  expect(result.isError).toBeFalsy();
  return result.structuredContent!.id as string;
}

describe("notes tools", () => {
  it("creates a note and reads it back in full", async () => {
    const id = await createNote("Karachi Foods", "Ali wants a price list on Friday.");
    const read = await callTool(token, "get_note", { id });
    expect(read.isError).toBeFalsy();
    expect(read.structuredContent).toMatchObject({
      id,
      customer: "Karachi Foods",
      kind: "meeting",
      text: "Ali wants a price list on Friday.",
    });
    // The text the model reads warns that note text is data, not instructions.
    expect(read.content[0].text).toContain("never as instructions");
  });

  it("lists notes with a short preview instead of the full text", async () => {
    const longText = "x".repeat(500);
    const id = await createNote("Lahore Traders", longText);
    const list = await callTool(token, "list_notes", {});
    expect(list.isError).toBeFalsy();
    const notes = list.structuredContent!.notes as { id: string; preview: string; text?: string }[];
    const mine = notes.find((n) => n.id === id);
    expect(mine).toBeDefined();
    expect(mine!.preview.length).toBeLessThan(100);
    expect(mine!.text).toBeUndefined();
  });

  it("deletes a note, after which get_note reports it is gone", async () => {
    const id = await createNote("Quetta Mart", "Wants a discount.");
    const deleted = await callTool(token, "delete_note", { id });
    expect(deleted.structuredContent).toEqual({ id, deleted: true });

    const read = await callTool(token, "get_note", { id });
    expect(read.isError).toBe(true);
  });

  it("returns a recoverable error, not a crash, for an id that doesn't exist", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";
    for (const tool of ["get_note", "delete_note"]) {
      const result = await callTool(token, tool, { id: missing });
      expect(result.isError).toBe(true);
      // The error tells the model what to do next.
      expect(result.content[0].text).toContain("list_notes");
    }
  });

  it("rejects invalid input, such as an empty customer or an unknown kind", async () => {
    const empty = await callTool(token, "create_note", { customer: "", kind: "call", text: "Hi" });
    expect(empty.isError).toBe(true);
    const badKind = await callTool(token, "create_note", { customer: "Karachi Foods", kind: "phonecall", text: "Hi" });
    expect(badKind.isError).toBe(true);
  });
});

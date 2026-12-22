// Proves the server keeps no state in memory between requests:
// 20 sales reps save a note at the same moment, and each must read back THEIR OWN note.
// This only works because every note goes to KV, which every copy of the Worker can read.
import { beforeAll, describe, expect, it } from "vitest";
import { signUpAndConnect } from "./auth";

// Signed in once for this file: the tools below all act as this one user.
let token: string;
beforeAll(async () => {
  token = (await signUpAndConnect("Ayesha")).token;
});
import { callTool } from "./mcp";

describe("notes are stored in KV, not in the Worker's memory", () => {
  it("handles 20 concurrent create_note calls, each reading back its own note", async () => {
    const customers = Array.from({ length: 20 }, (_, i) => `Customer ${i + 1}`);

    // Promise.all starts all 20 requests together, instead of one after another.
    const created = await Promise.all(
      customers.map((customer) => callTool(token, "create_note", { customer, kind: "call", text: `Called ${customer}.` })),
    );

    for (const [i, result] of created.entries()) {
      expect(result.isError).toBeFalsy();
      const id = result.structuredContent!.id as string;

      // A separate request reads the note back by id: it must be this rep's note, not anyone else's.
      const read = await callTool(token, "get_note", { id });
      expect(read.structuredContent).toMatchObject({ id, customer: customers[i], text: `Called ${customers[i]}.` });
    }
  });
});

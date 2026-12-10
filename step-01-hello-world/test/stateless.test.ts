// Proves the server keeps no state between requests:
// 20 different people call `greet` at the same moment, and each must get back their OWN name.
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Sends one MCP tools/call request to /mcp, the same way Claude or the Inspector would.
async function callGreet(name: string, id: number): Promise<string> {
  const response: Response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      // A real HTTP request always has a Host header; the MCP handler checks it to block DNS-rebinding attacks.
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: "greet", arguments: { name } },
    }),
  });
  expect(response.status).toBe(200);
  return response.text(); // The reply may arrive as JSON or as a server-sent event; both contain the greeting text.
}

describe("greet is stateless", () => {
  it("answers 20 concurrent callers, each with their own name", async () => {
    const names = Array.from({ length: 20 }, (_, i) => `User${i + 1}`);

    // Promise.all starts all 20 requests together, instead of one after another.
    const replies = await Promise.all(names.map((name, i) => callGreet(name, i + 1)));

    replies.forEach((reply, i) => {
      // Each reply must greet its own caller...
      expect(reply).toContain(`Hello, ${names[i]}!`);
      // ...and must not contain anyone else's name. (The trailing "!" stops User1 matching User10.)
      for (const other of names) {
        if (other !== names[i]) expect(reply).not.toContain(`Hello, ${other}!`);
      }
    });
  });
});

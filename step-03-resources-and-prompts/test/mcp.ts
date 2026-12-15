// A small helper the tests share: sends one MCP tools/call request to /mcp,
// the same way Claude or the Inspector would, and returns the tool's result.
import { exports } from "cloudflare:workers";
import { expect } from "vitest";

export type ToolResult = {
  isError?: boolean;
  content: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
};

let nextId = 1;

export async function callTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const response: Response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      // A real HTTP request always has a Host header; the MCP handler checks it to block DNS-rebinding attacks.
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name, arguments: args } }),
  });
  expect(response.status).toBe(200);

  // The reply may arrive as plain JSON or as a server-sent event ("data: {...}" lines). Handle both.
  const raw = await response.text();
  const dataLines = raw.split("\n").filter((line) => line.startsWith("data:"));
  const json = JSON.parse(dataLines.length > 0 ? dataLines.at(-1)!.slice("data:".length) : raw);
  return json.result as ToolResult;
}

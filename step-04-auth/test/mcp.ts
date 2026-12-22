// Small helpers the tests share: they send MCP requests to /mcp the same way
// Claude or the Inspector would, and return what the server answered.
import { exports } from "cloudflare:workers";
import { expect } from "vitest";

export type ToolResult = {
  isError?: boolean;
  content: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
};

let nextId = 1;

// Every call now carries a token, like Claude and ChatGPT send after sign-in (see test/auth.ts).
export async function callTool(token: string, name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const json = await rpc(token, "tools/call", { name, arguments: args });
  return json.result as ToolResult;
}

// Sends any MCP request (resources/list, prompts/get, ...) and returns the whole JSON-RPC reply,
// so a test can check either its "result" or its "error".
export async function rpc(
  token: string,
  method: string,
  params: Record<string, unknown>,
): Promise<{ result?: any; error?: { code: number; message: string } }> {
  // `any` above: each MCP method returns a different result shape, and each test checks the fields it needs.
  // cloudflare.config.ts names the entry file as a plain string, so TypeScript can't be sure the Worker
  // exports a default handler. It does (src/index.ts), and this check says so out loud if that ever changes.
  const worker = exports.default;
  if (!worker) throw new Error("src/index.ts has no default export, so there is no Worker to send requests to.");
  const response: Response = await worker.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      // A real HTTP request always has a Host header; the MCP handler checks it to block DNS-rebinding attacks.
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
  });

  // The reply may arrive as plain JSON or as a server-sent event ("data: {...}" lines). Handle both.
  const raw = await response.text();
  const dataLines = raw.split("\n").filter((line) => line.startsWith("data:"));
  const json = JSON.parse(dataLines.length > 0 ? dataLines.at(-1)!.slice("data:".length) : raw);
  // A successful call is HTTP 200. An MCP error (such as "resource not found") must still come back as JSON-RPC.
  expect(response.status === 200 || json.error !== undefined).toBe(true);
  return json;
}

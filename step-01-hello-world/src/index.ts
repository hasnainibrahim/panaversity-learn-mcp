// Step 01: a minimal, stateless remote MCP server on Cloudflare Workers.
//
// Two lifetimes matter here:
// - mcpHandler is created ONCE, when the Worker starts. It holds no request data.
// - buildServer() runs on EVERY request and makes a brand-new McpServer,
//   so one user's call can never see another user's data.
import { createMcpHandler } from "agents/mcp/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// The factory: builds a fresh server and registers the tools for one request.
function buildServer(): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-01", version: "1.0.0" });

  server.registerTool(
    "greet",
    {
      title: "Greet someone",
      description:
        "Say hello to a person by name. Use this when the user asks to be greeted or to greet someone.",
      inputSchema: z.object({
        name: z.string().trim().min(1).max(100).describe("The name of the person to greet, for example \"Hasnain\"."),
      }),
      outputSchema: z.object({ greeting: z.string() }),
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ name }) => {
      const greeting = `Hello, ${name}! Welcome to Stockroom's MCP server.`;
      // Text for the model to read, plus the same data in structured form.
      return { content: [{ type: "text", text: greeting }], structuredContent: { greeting } };
    },
  );

  server.registerTool(
    "get_time",
    {
      title: "Get the current time",
      description:
        "Get the current date and time. Use this when the user asks what time or date it is, optionally in a specific place. Defaults to UTC.",
      inputSchema: z.object({
        timezone: z
          .string()
          .max(64)
          .optional()
          .describe("An IANA time zone name, for example \"Asia/Karachi\" or \"Europe/London\". Leave out for UTC."),
      }),
      outputSchema: z.object({ timezone: z.string(), localTime: z.string(), iso: z.string() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ timezone }) => {
      const tz = timezone ?? "UTC";
      const now = new Date();
      let localTime: string;
      try {
        localTime = new Intl.DateTimeFormat("en-GB", {
          timeZone: tz,
          dateStyle: "full",
          timeStyle: "long",
        }).format(now);
      } catch {
        // A clear, recoverable error: the model can fix the time zone and try again.
        return {
          isError: true,
          content: [
            { type: "text", text: `"${tz}" is not a valid IANA time zone. Try a name like "Asia/Karachi" or "America/New_York".` },
          ],
        };
      }
      const result = { timezone: tz, localTime, iso: now.toISOString() };
      return { content: [{ type: "text", text: `It is ${localTime} (${tz}).` }], structuredContent: result };
    },
  );

  return server;
}

// Created once at module level. It only knows HOW to build a server, never anything about a request.
const mcpHandler = createMcpHandler(buildServer, { route: "/mcp" });

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/mcp") return mcpHandler(request, env, ctx);
    if (pathname === "/") return new Response("learn-mcp-step-01 is running. The MCP endpoint is /mcp.\n");
    return new Response("Not found\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

# Step 01 notes: Hello World MCP server

**Live MCP URL:** https://learn-mcp-step-01.fde102.workers.dev/mcp

A minimal, stateless remote MCP server on Cloudflare Workers with two tools:

- `greet` takes a `name` and returns "Hello, <name>! Welcome to Stockroom's MCP server."
- `get_time` takes an optional IANA `timezone` (default UTC) and returns the current time. An invalid zone such as `Mars/Base` returns a clear, recoverable error instead of crashing.

## Files

- `src/index.ts`: the server. `createMcpHandler` is created once at module level; `buildServer()` builds a fresh `McpServer` for every request, so nothing about one request is kept for the next.
- `wrangler.jsonc`: Worker name `learn-mcp-step-01`, entry point, compatibility date (UTC).
- `tsconfig.json`: type-checking only (`noEmit`); Wrangler bundles the code.
- `test/stateless.test.ts` and `vitest.config.ts`: the stateless test, run inside the Workers runtime.
- `package.json`: pinned versions, scripts, and `allowScripts` (esbuild and workerd approved, core-js-pure denied).

## How to run, test and deploy (PowerShell, inside this folder)

```
npm install          # download the libraries into node_modules
npm run typecheck    # wrangler types, then tsc on src and test
npm test             # 20 concurrent greet calls, each must get its own name back
npm run dev          # local server at http://127.0.0.1:8787/mcp
npm run deploy       # publish to Cloudflare (needs npx wrangler login first)
```

Local testing: with `npm run dev` running, start `npx @modelcontextprotocol/inspector@2.18.0`, add a server (Streamable HTTP, `http://127.0.0.1:8787/mcp`), switch it on, then open the **Tools** tab in the top bar.

## Results

- Typecheck: passed.
- MCP Inspector: both tools listed; `greet`, `get_time` (empty, `Asia/Karachi`) worked; `Mars/Base` returned the expected tool error.
- `npm test`: 1 test passed (20 concurrent callers, each got their own name).
- Deployed 2026-12-09; works in Claude (`claude.png`) and ChatGPT (`chatgpt.png`).

## What would break if the McpServer were created once at module level

One Worker isolate serves many requests at the same time, and anything at module level lives as long as the isolate. A single shared `McpServer` would be shared by concurrent requests, so one caller's request state could end up in another caller's reply. From step 4 on, that would mean one user, or one company, seeing another's data. Building the server inside the factory gives every request its own.

## Practice questions

Practice: <write your answers here before opening the answers, e.g. 1 B, 2 D, ...>
1 A, 2 C, 3 A, 4 A, 5 A, 6 C, 7 B, 8 D, 9 B, 10 C (7/10).



## Reflection (in my own words)

- What I learned: Deployment of MCP server on Local & Cloudfare, How cloudflare servers and entertain the request.
- What was hard and how I got past it: The control of Stateless server and how cloudflare handle these reqest.
- What I will learn next on my own:Concurrent request,  MCP Handler what is intialize,  MCP-session-ID

# Step 00: Readiness check — my notes

Date: 8 December 2026

## Tool versions

| Tool | Version | OK? |
| --- | --- | --- |
| Node.js | v24.19.0 | ✅ (24 or later needed) |
| npm | 12.2.3 | ✅ |
| Git | 2.55.0.windows.3 | ✅ |
| Wrangler (`npx wrangler --version`) | 4.171.0 | ✅ |

Computer: Windows, using PowerShell and Command Prompt. Fork: `hasnainibrahim/panaversity-learn-mcp`.

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | ✅ Forked and cloned with GitHub Desktop; this commit, tag and push complete it | Nothing yet |
| 2. The terminal | ✅ Ran all four version checks; set `$env:STOCKROOM_ENV` and saw it disappear in a new window (a variable lives only in the window that set it) | Learned the difference between Command Prompt (`%VAR%`) and PowerShell (`$env:VAR`) syntax |
| 3. Reading TypeScript | ✅ With help, after a line-by-line walk-through | To read: 13.6 (functions), 14.4 (schemas), 14.8 (async and await) |
| 4. HTTP, JSON and APIs | ✅ Status 200, `Content-Type: application/json; charset=utf-8`, `default_branch` = `main`, missing repo = 404 | First mixed up `Content-Type` with `X-Content-Type-Options` |
| 5. SQL basics | ✅ One row: `Karachi Foods` with sales `500` | Nothing yet |
| 6. Keeping secrets safe | ✅ After review: locally `.dev.vars`, deployed `wrangler secret put NEON_URL`; if a key leaks, rotate it first | To read: field guide F0 and F6 |
| 7. Working with Claude in a Claude project | ✅ Project has my local folder, my fork and "never commit or push" instructions; started the `build-mcp-server` skill myself (answer: remote HTTP server); compared Claude's access with my settings; no commits I didn't make | Nothing yet |

## What I'd do differently next time

- Check which terminal I'm in (`PS` at the start means PowerShell) before copying commands.
- Read code slowly, line by line, and trace one example input through it.

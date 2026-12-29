# Step 04 notes: Sign-in with Better Auth and D1

**Live MCP URL:** https://learn-mcp-step-04.fde102.workers.dev/mcp

The step 03 notes server, now behind a sign-in. Claude and ChatGPT connect through OAuth: you sign in on the server's own page (email and password), click Allow, and the app gets a token. Every user gets their own company (organization) as its admin, and each note is stored under `org:<companyId>:user:<userId>:note:<id>`, so nobody can see anyone else's notes.

**Defence video:** <!-- paste the link here once recorded -->

## Resources

- KV namespace `learn-mcp-step-04-notes` (bound as `NOTES`), so step 03's notes stay untouched.
- D1 database `learn-mcp-step-04-auth` (bound as `DB`), for sign-in data only: users, sessions, companies, members and connected apps. 15 tables, created by `migrations/0001_better_auth.sql`.
- Secret `BETTER_AUTH_SECRET`: a different value locally (`.dev.vars`) and live (stored on Cloudflare).

## Files

- `src/auth.ts`: Better Auth's settings (email and password, companies and roles, the OAuth server for MCP, CIMD).
- `src/pages.ts`: the `/login` page and the `/consent` (Allow or Deny) page.
- `src/identity.ts`: turns a verified token into user, company and the role read fresh from D1.
- `src/cimd-fetch.ts`: fetches an app's Client ID Metadata Document safely (https only, no redirects, 5 second limit).
- `src/index.ts`: the `/mcp` gate (`requireMcpAuth`), the notes tools, and the admin-only `list_company_members` tool.
- `src/notes.ts`: notes in KV, keyed by company and user.
- `scripts/auth-schema.ts`: used only to generate the migration.
- `test/`: 28 tests, including sign-in, cross-user isolation, roles, the CIMD fetcher and the security review.

## Results

- `npm test`: 28 of 28 passed.
- Local sign-in with the MCP Inspector worked on 2026-12-25: note saved, and `list_company_members` showed me as admin.
- Deployed 2026-12-25 (the first deploy needed `--secrets-file`, because a secret can't be added to a Worker that doesn't exist yet), redeployed 2026-12-27 with the security fix.
- Claude (`claude.png`) and ChatGPT (`chatgpt.png`): both signed in, saved a note as me, and listed me as Admin.

## Problems I hit and how I fixed them

- **compatibilityDate too new:** The config file had a newer date than the workerd from npm supports. Cloudflare builds each workerd with a newest date it knows, and the error told us it was 2026-12-15. We put that date in the config file, and it ran fine.
- **Wrong KV id:** The first deploy failed because the KV id in the config file was really my Cloudflare account id, pasted by mistake (they look alike). We found the real id of `learn-mcp-step-04-notes` with `npx cf kv namespaces list` and put it in `cloudflare.config.ts`.
- **Secret before the first deploy:** The secret can't be added before the Worker exists, and the Worker won't deploy without the secret. Cloudflare's message gives the way out: hand over the secret with the deploy, from a file. So we saved it to the file `.dev.vars.production` and ran `npx cf deploy --secrets-file .dev.vars.production`.

## Security review

We checked four areas: tokens, return addresses (redirect URIs), the secret, and requests from other websites.

- **Already safe:** `/mcp` refuses a missing or fake token (401). The secret is only in git-ignored `.dev.vars` files. Better Auth only sends the sign-in code to an address the app registered.
- **What was weak:** A trickster can register an app with a fake name and its own return address, and the server can't tell it's a spoofer. Before, the Allow page showed only the app's id. Now it also shows the name and the address I'll be sent to, so I can spot a wrong address and click Deny.
- **What we changed:** the Allow page now shows the app's name and "After you click Allow, you will be sent to: <site>". We added `test/security.test.ts` (4 tests: real destination shown, sign-in from another website refused, code never sent to an unregistered address, pages can't be hidden inside another site). Tests went from 24 to 28, and we redeployed on 27 Dec.
- **Left for step 16:** no email check at sign-up, weak limits on password guessing, and a token can't be cancelled before it expires.

## Practice questions

Practice: 1 B, 2 C, 3 D, 4 A, 5 D, 6 C, 7 B, 8 D, 9 C, 10 A, 11 B, 12 D, 13 A, 14 A, 15 A (11/15)

## Reflection

- **What I learned:** Sign-in with an OAuth server and deploying it. 401 vs 403: authentication (who you are) vs authorization (what you may do). Sign-in vs membership (company and role), and SSO. CIMD vs DCR: CIMD is preferred now, because the app's ID is a web address on its own site, while with DCR the server can't prove who the app is. And secrets stay in `.dev.vars`, which is never committed to Git.
- **What was hard, and how I got past it:** The compatibility date and the security review were really hard to understand, but I finally got them. For the compatibility date, I kept asking questions until the workerd version in the lockfile made it clear. The security review I learned again through Zia Tutor AI.
- **What I will learn next on my own:** SSO for a client company, so its staff can sign in with their work Microsoft or Google accounts while my server still decides their company and role (optional instruction 9 in this step).

// Better Auth: the sign-in server that lives inside this same Worker.
//
// It does four jobs, one plugin each:
//   - mcp()          is the OAuth server Claude and ChatGPT talk to: sign-in, consent, tokens.
//   - jwt()          signs those tokens, so /mcp can check them without a database call.
//   - cimd()         lets an AI app introduce itself with a web address (its client_id).
//   - organization() puts every user in a company (a tenant) with a role.
// Users, passwords (hashed), sessions, companies and connected apps are stored in D1.
import { betterAuth } from "better-auth";
import { jwt, organization } from "better-auth/plugins";
import { cimd } from "@better-auth/cimd";
import { mcp } from "@better-auth/mcp";
import { fetchClientMetadataResource } from "./cimd-fetch";

// The two roles this server knows. Better Auth's organization plugin also has "owner";
// we make every company's creator an "admin" instead, so there are only these two.
export const ROLES = ["member", "admin"] as const;
export type Role = (typeof ROLES)[number];

type AuthConfig = {
  // D1 in the Worker. The schema script passes a local SQLite database instead.
  database: D1Database | object;
  // Where this Worker is reachable, e.g. https://learn-mcp-step-04.fde102.workers.dev
  baseURL: string;
  // A long random string used to sign cookies and the sign-in page's links. Never commit it.
  secret: string;
};

export function createAuth(config: AuthConfig) {
  // The address of the thing being protected. Every token says "valid for this address only"
  // (its audience), so a token made for another server is refused here.
  const resource = `${config.baseURL}/mcp`;

  const auth = betterAuth({
    baseURL: config.baseURL,
    secret: config.secret,
    database: config.database,

    // People sign in with an email and a password (the choice made for this step).
    emailAndPassword: { enabled: true, minPasswordLength: 10 },

    // The jwt() plugin would add its own /token address for browser sessions. We switch it off,
    // so the only way to get a token is the OAuth flow at /oauth2/token.
    disabledPaths: ["/token"],

    databaseHooks: {
      session: {
        create: {
          // Runs every time someone signs in, just before their session is saved.
          // 1. A brand-new user has no company yet, so we create their own one, with them as admin.
          //    (A user invited to someone else's company later would join it as a "member".)
          // 2. The session starts with their company selected (the "active organization").
          //    That choice is what goes into the token when Claude or ChatGPT connects.
          before: async (session, ctx) => {
            if (!ctx) return;
            const db = ctx.context.adapter;
            let membership = await db.findOne<{ organizationId: string }>({
              model: "member",
              where: [{ field: "userId", value: session.userId }],
            });
            if (!membership) {
              const user = await db.findOne<{ name: string }>({ model: "user", where: [{ field: "id", value: session.userId }] });
              const company = await db.create<Record<string, unknown>, { id: string }>({
                model: "organization",
                data: {
                  name: `${user?.name ?? "My"}'s company`,
                  slug: `personal-${session.userId.toLowerCase()}`,
                  createdAt: new Date(),
                },
              });
              await db.create({
                model: "member",
                data: { organizationId: company.id, userId: session.userId, role: "admin", createdAt: new Date() },
              });
              membership = { organizationId: company.id };
            }
            return { data: { ...session, activeOrganizationId: membership.organizationId } };
          },
        },
      },
    },

    plugins: [
      // Don't put a token in a response header on every browser request: tokens only come from OAuth.
      jwt({ disableSettingJwtHeader: true }),

      organization({ creatorRole: "admin" }),

      mcp({
        resource,
        // Our two small HTML pages, served by src/pages.ts.
        loginPage: "/login",
        consentPage: "/consent",
        // A token lasts one hour; the app then uses its refresh token to get a new one.
        accessTokenExpiresIn: 60 * 60,
        // Ties each consent and token to the company that was selected when the user connected.
        postLogin: {
          page: "/login",
          shouldRedirect: () => false, // one company per user for now, so nothing to choose
          consentReferenceId: ({ session }) => (session.activeOrganizationId as string | null) ?? undefined,
        },
        // Puts that company's id inside the token, as org_id. /mcp reads it from the verified token,
        // never from anything the model sends.
        customAccessTokenClaims: ({ referenceId }) => ({ org_id: referenceId ?? null }),
        // Dynamic Client Registration: the older way an app registers. The 2026-07-28 spec deprecates it
        // in favour of CIMD, but still allows it, so older clients can connect.
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Better Auth refuses plain-http return addresses for web apps. We make one exception, and only
        // while this server itself runs on your PC: the MCP Inspector at http://localhost:6274 (or 127.0.0.1:6274), so you
        // can test sign-in locally. The deployed server's baseURL is https, so this is always false there.
        allowInsecureRedirectUri: (url) =>
          config.baseURL.startsWith("http://localhost") &&
          (url.origin === "http://localhost:6274" || url.origin === "http://127.0.0.1:6274"),
      }),

      // Client ID Metadata Documents: the preferred way. Claude and ChatGPT both use it.
      cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    ],
  });

  return { auth, resource };
}

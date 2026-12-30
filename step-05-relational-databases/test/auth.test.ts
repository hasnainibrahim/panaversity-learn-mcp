// Step 04's new promises, each checked the way a real client would hit them:
//   - no token: 401, with directions to the sign-in server
//   - one user can never see another user's notes
//   - a member can't use the admin-only tool, and a demotion takes effect on the very next call
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { signUpAndConnect } from "./auth";
import { callTool } from "./mcp";

describe("signing in", () => {
  it("answers 401 without a token, and points to the protected-resource metadata", async () => {
    const response = await exports.default!.fetch("http://localhost/mcp", {
      method: "POST",
      headers: { host: "localhost", "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toContain("/.well-known/oauth-protected-resource");
  });

  it("publishes the discovery document that names our sign-in server", async () => {
    const response = await exports.default!.fetch("http://localhost/.well-known/oauth-protected-resource/mcp", {
      headers: { host: "localhost" },
    });
    expect(response.status).toBe(200);
    const metadata = (await response.json()) as { resource: string; authorization_servers: string[] };
    expect(metadata.resource).toBe("http://localhost/mcp");
    expect(metadata.authorization_servers.length).toBeGreaterThan(0);
  });

  it("refuses a made-up token", async () => {
    const result = await exports.default!.fetch("http://localhost/mcp", {
      method: "POST",
      headers: { host: "localhost", authorization: "Bearer not-a-real-token", "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    expect(result.status).toBe(401);
  });
});

describe("each user sees only their own notes", () => {
  it("does not let one user read, list or delete another user's note", async () => {
    const ali = await signUpAndConnect("Ali");
    const sara = await signUpAndConnect("Sara");

    const created = await callTool(ali.token, "create_note", { customer: "Karachi Foods", kind: "call", text: "Ali's private note." });
    const id = created.structuredContent!.id as string;

    // Sara knows the exact id, and still can't reach it.
    const read = await callTool(sara.token, "get_note", { id });
    expect(read.isError).toBe(true);
    const list = await callTool(sara.token, "list_notes", {});
    expect((list.structuredContent!.notes as { id: string }[]).map((n) => n.id)).not.toContain(id);
    const deleted = await callTool(sara.token, "delete_note", { id });
    expect(deleted.isError).toBe(true);

    // Ali still has it.
    const own = await callTool(ali.token, "get_note", { id });
    expect(own.structuredContent).toMatchObject({ id, text: "Ali's private note." });
  });
});

describe("roles", () => {
  it("lets the company admin list members, and refuses as soon as they are demoted", async () => {
    const owner = await signUpAndConnect("Bilal");

    const asAdmin = await callTool(owner.token, "list_company_members", {});
    expect(asAdmin.isError).toBeFalsy();
    expect(asAdmin.structuredContent!.members).toEqual([expect.objectContaining({ email: owner.email, role: "admin" })]);

    // Demote Bilal in the database. His token is still valid, but the role is checked on every call.
    await env.DB.prepare("UPDATE member SET role = 'member' WHERE userId = ?1").bind(owner.userId).run();

    const asMember = await callTool(owner.token, "list_company_members", {});
    expect(asMember.isError).toBe(true);
    expect(asMember.content[0].text).toContain("403");
  });

  it("refuses every call once the user is removed from the company", async () => {
    const leaver = await signUpAndConnect("Hina");
    await env.DB.prepare("DELETE FROM member WHERE userId = ?1").bind(leaver.userId).run();

    const response = await exports.default!.fetch("http://localhost/mcp", {
      method: "POST",
      headers: { host: "localhost", authorization: `Bearer ${leaver.token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    expect(response.status).toBe(403);
  });
});

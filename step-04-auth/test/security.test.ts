// Security checks from the step 04 review (prompt 8). Each one is an attack we decided to block:
//   - a fake app hides where your sign-in goes        -> the consent page shows the real destination
//   - another website signs you in behind your back   -> refused by the origin check (CSRF)
//   - an app asks to send your code somewhere else    -> refused: the address must be registered
//   - another site puts our pages in a hidden frame   -> refused by x-frame-options (clickjacking)
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { send, signUpAndConnect } from "./auth";

describe("security review", () => {
  it("gives the consent page the real destination and the app's registered name", async () => {
    const { consentUrl, cookie } = await signUpAndConnect("Sana");
    // The page reads redirect_uri from its (signed) address to show "you will be sent to ...".
    expect(new URL(consentUrl.searchParams.get("redirect_uri") ?? "").host).toBe("test-app.example");

    const clientId = consentUrl.searchParams.get("client_id") ?? "";
    const response = await send(`/api/auth/oauth2/public-client?client_id=${encodeURIComponent(clientId)}`, {}, cookie);
    expect(response.status).toBe(200);
    expect(((await response.json()) as { client_name?: string }).client_name).toBe("Test app");
  });

  it("refuses a sign-in sent from another website", async () => {
    const response = await exports.default!.fetch("http://localhost/api/auth/sign-in/email", {
      method: "POST",
      headers: { host: "localhost", origin: "https://evil.example", "content-type": "application/json" },
      body: JSON.stringify({ email: "someone@example.com", password: "correct-horse-battery" }),
    });
    expect(response.status).toBe(403);
  });

  it("never sends a one-time code to an address the app did not register", async () => {
    const reg = await send("/api/auth/oauth2/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: "Test app", redirect_uris: ["https://test-app.example/callback"], token_endpoint_auth_method: "none" }),
    });
    const { client_id } = (await reg.json()) as { client_id: string };
    const query = new URLSearchParams({
      response_type: "code",
      client_id,
      redirect_uri: "https://evil.example/steal",
      code_challenge: "x".repeat(43),
      code_challenge_method: "S256",
      resource: "http://localhost/mcp",
    });
    const response = await send(`/api/auth/oauth2/authorize?${query}`);
    expect(response.headers.get("location") ?? "").not.toContain("evil.example");
  });

  it("stops other sites from framing the sign-in and consent pages", async () => {
    for (const path of ["/login", "/consent"]) {
      const response = await send(path);
      expect(response.headers.get("x-frame-options")).toBe("DENY");
    }
  });
});

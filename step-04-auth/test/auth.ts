// Test helpers that sign a user in the same way Claude or ChatGPT does, step by step,
// so the tests get a real token from our own Better Auth server:
//   1. register an app (Dynamic Client Registration, the simplest for a test)
//   2. start the OAuth flow: /oauth2/authorize sends the browser to /login
//   3. create an account on the login page
//   4. click "Allow" on the consent page
//   5. swap the one-time code for an access token at /oauth2/token
import { exports } from "cloudflare:workers";

const BASE = "http://localhost";
const REDIRECT_URI = "https://test-app.example/callback";

function worker() {
  const w = exports.default;
  if (!w) throw new Error("src/index.ts has no default export.");
  return w;
}

// Sends a request to our Worker, like a browser would. `cookie` carries the sign-in session.
export async function send(path: string, init: RequestInit = {}, cookie?: string): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("host", "localhost");
  headers.set("origin", BASE);
  if (cookie) headers.set("cookie", cookie);
  return worker().fetch(`${BASE}${path}`, { ...init, headers, redirect: "manual" });
}

function postJson(path: string, body: unknown, cookie?: string) {
  return send(path, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) }, cookie);
}

// PKCE: the app makes a secret (verifier) and sends only its hash (challenge) at the start,
// then proves it at the end. A stolen one-time code is useless without the verifier.
async function pkce() {
  const verifier = crypto.randomUUID() + crypto.randomUUID();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { verifier, challenge };
}

// consentUrl and cookie are kept so the security tests can look at the consent step itself.
export type SignedIn = { token: string; userId: string; email: string; consentUrl: URL; cookie: string };

export async function signUpAndConnect(name: string): Promise<SignedIn> {
  const email = `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@example.com`;

  // 1. Register a test app.
  const reg = await postJson("/api/auth/oauth2/register", {
    client_name: "Test app",
    redirect_uris: [REDIRECT_URI],
    token_endpoint_auth_method: "none",
  });
  if (!reg.ok) throw new Error(`register failed: ${reg.status} ${await reg.text()}`);
  const { client_id } = (await reg.json()) as { client_id: string };

  // 2. Start the flow. With nobody signed in, Better Auth redirects to our /login page.
  const { verifier, challenge } = await pkce();
  const authorize = new URLSearchParams({
    response_type: "code",
    client_id,
    redirect_uri: REDIRECT_URI,
    scope: "openid offline_access",
    state: "test-state",
    code_challenge: challenge,
    code_challenge_method: "S256",
    resource: `${BASE}/mcp`,
  });
  const start = await send(`/api/auth/oauth2/authorize?${authorize}`);
  const loginUrl = new URL(start.headers.get("location") ?? "", BASE);
  if (loginUrl.pathname !== "/login") throw new Error(`expected /login, got ${start.status} ${loginUrl}`);

  // 3. Create an account, sending back the signed query from the login page's address.
  const signUp = await postJson("/api/auth/sign-up/email", {
    name,
    email,
    password: "correct-horse-battery",
    oauth_query: loginUrl.search.slice(1),
  });
  if (!signUp.ok) throw new Error(`sign-up failed: ${signUp.status} ${await signUp.text()}`);
  const cookie = signUp.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const next = (await signUp.json()) as { url?: string };
  const consentUrl = new URL(next.url ?? "", BASE);
  if (consentUrl.pathname !== "/consent") throw new Error(`expected /consent, got ${JSON.stringify(next)}`);

  // 4. Click "Allow".
  const consent = await postJson("/api/auth/oauth2/consent", { accept: true, oauth_query: consentUrl.search.slice(1) }, cookie);
  if (!consent.ok) throw new Error(`consent failed: ${consent.status} ${await consent.text()}`);
  const back = new URL(((await consent.json()) as { url: string }).url);
  const code = back.searchParams.get("code");
  if (!code) throw new Error(`no code in ${back}`);

  // 5. Swap the code for tokens.
  const tokenResponse = await send("/api/auth/oauth2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      client_id,
      code_verifier: verifier,
      resource: `${BASE}/mcp`,
    }),
  });
  if (!tokenResponse.ok) throw new Error(`token failed: ${tokenResponse.status} ${await tokenResponse.text()}`);
  const { access_token } = (await tokenResponse.json()) as { access_token: string };

  // The token's middle part is readable JSON: its "sub" is the user's id.
  const payload = JSON.parse(atob(access_token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { sub: string };
  return { token: access_token, userId: payload.sub, email, consentUrl, cookie };
}

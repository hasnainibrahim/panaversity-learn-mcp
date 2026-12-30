// How our sign-in server fetches an AI app's "ID card" (its Client ID Metadata Document, CIMD).
//
// When Claude or ChatGPT connects, it says "my client_id is https://claude.ai/...". Better Auth
// then downloads that address to read the app's name and allowed redirect addresses.
// Better Auth asks US to supply that download function, because a safe one depends on the runtime.
// Its built-in one only works on Node.js, not on Cloudflare Workers.
//
// The danger it guards against: a fake app could give an address that points somewhere private
// ("server-side request forgery"). Our rules:
//   1. https only, and the host must be a real public domain name (no IP addresses, no localhost).
//   2. Never follow a redirect. A 301/302/303/307/308 comes back to Better Auth as-is, and it
//      refuses it. A 304 Not Modified is allowed through, because Better Auth uses it to re-check
//      a document it has cached.
//   3. Give up after 5 seconds, so a slow server can't hold our Worker up.
// On Workers we can't pin the DNS answer ourselves, but Cloudflare's network does not route a
// Worker's fetch to private or internal addresses, which covers the rest of that risk.
import type { ClientMetadataResourceFetch } from "@better-auth/oauth-provider";

const TIMEOUT_MS = 5000;

// Exported so the tests can check each rule on its own.
export function checkMetadataUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error(`Refusing ${url.href}: client metadata must be fetched over https.`);
  if (url.username || url.password) throw new Error("Refusing a client metadata URL that contains a user name or password.");
  const host = url.hostname;
  const looksLikeIp = /^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("[");
  if (looksLikeIp || host === "localhost" || host.endsWith(".localhost") || !host.includes(".")) {
    throw new Error(`Refusing ${url.href}: the host must be a public domain name.`);
  }
  return url;
}

// fetchImpl is a parameter only so the tests can pass a fake fetch; the Worker uses the real one.
export function makeMetadataFetch(fetchImpl: typeof fetch = fetch): ClientMetadataResourceFetch {
  return async (input, init) => {
    const url = checkMetadataUrl(input instanceof Request ? input.url : String(input));
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    // redirect: "manual" hands the 3xx response back instead of following it.
    return fetchImpl(url, { ...init, redirect: "manual", signal });
  };
}

export const fetchClientMetadataResource = makeMetadataFetch();

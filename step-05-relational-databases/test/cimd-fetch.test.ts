// The safety rules for fetching an AI app's Client ID Metadata Document (src/cimd-fetch.ts).
import { describe, expect, it } from "vitest";
import { makeMetadataFetch } from "../src/cimd-fetch";

// A fake fetch that remembers how it was called and answers with a chosen status.
function fakeFetch(status: number) {
  const calls: RequestInit[] = [];
  const impl = (async (_url: URL, init: RequestInit) => {
    calls.push(init);
    return new Response(status === 304 ? null : "{}", { status, headers: status >= 300 && status < 400 ? { location: "https://elsewhere.example/" } : {} });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe("fetching client metadata documents", () => {
  for (const status of [301, 302, 303, 307, 308]) {
    it(`hands a ${status} redirect back without following it`, async () => {
      const { impl, calls } = fakeFetch(status);
      const response = await makeMetadataFetch(impl)("https://claude.ai/oauth/client.json");
      expect(response.status).toBe(status);
      expect(calls[0]!.redirect).toBe("manual");
    });
  }

  it("lets 304 Not Modified through, so Better Auth can re-check a cached document", async () => {
    const { impl } = fakeFetch(304);
    const response = await makeMetadataFetch(impl)("https://chatgpt.com/oauth/client.json", { headers: { "if-none-match": '"abc"' } });
    expect(response.status).toBe(304);
  });

  it("refuses plain http, IP addresses and localhost", async () => {
    const { impl, calls } = fakeFetch(200);
    const fetcher = makeMetadataFetch(impl);
    for (const url of ["http://claude.ai/client.json", "https://10.0.0.1/client.json", "https://[::1]/c.json", "https://localhost/c.json"]) {
      await expect(fetcher(url)).rejects.toThrow(/Refusing/);
    }
    expect(calls).toHaveLength(0);
  });
});

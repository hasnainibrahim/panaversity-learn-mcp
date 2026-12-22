// The two web pages a person sees while connecting Claude or ChatGPT to this server.
//
//   /login    sign in (or create an account) with email and password
//   /consent  "Allow <app> to use your notes?"
//
// Better Auth sends the browser to these pages with a SIGNED copy of the app's request in the
// address bar (?client_id=...&sig=...). The page sends that copy back as `oauth_query`, so Better
// Auth knows which request to continue, and can tell nobody tampered with it.
// The pages are plain HTML with a little JavaScript, so there is nothing to build.

const STYLE = `
  body { font-family: system-ui, sans-serif; max-width: 26rem; margin: 3rem auto; padding: 0 1rem; line-height: 1.5; }
  h1 { font-size: 1.4rem; } label { display: block; margin-top: .8rem; }
  input { width: 100%; padding: .5rem; font-size: 1rem; box-sizing: border-box; }
  button { margin-top: 1rem; padding: .6rem 1rem; font-size: 1rem; cursor: pointer; }
  #message { color: #b00020; min-height: 1.5rem; } .muted { color: #555; font-size: .9rem; }
  code { word-break: break-all; }
`;

// Shared by both pages: POST JSON to Better Auth with the signed query attached, then follow
// the address Better Auth answers with (the next step of the sign-in flow).
const SEND_SCRIPT = `
  const oauthQuery = location.search.slice(1);
  const message = document.getElementById("message");
  async function send(path, body) {
    message.textContent = "";
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ ...body, oauth_query: oauthQuery }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { message.textContent = data.message || data.error_description || "That didn't work. Please try again."; return; }
    if (data.url) location.href = data.url;
    else message.textContent = "Done. You can close this tab.";
  }
`;

function page(title: string, body: string, script: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>${STYLE}</style></head>
<body>${body}<p id="message" role="alert"></p><script>${SEND_SCRIPT}${script}</script></body></html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Stop other sites from framing these pages (clickjacking) and caching them.
      "x-frame-options": "DENY",
      "cache-control": "no-store",
    },
  });
}

export function loginPage(): Response {
  return page(
    "Sign in to Stockroom notes",
    `<h1>Sign in to Stockroom notes</h1>
     <form id="signin">
       <label>Email <input name="email" type="email" autocomplete="email" required></label>
       <label>Password <input name="password" type="password" autocomplete="current-password" minlength="10" required></label>
       <button>Sign in</button>
     </form>
     <h1>New here? Create an account</h1>
     <form id="signup">
       <label>Your name <input name="name" autocomplete="name" required maxlength="100"></label>
       <label>Email <input name="email" type="email" autocomplete="email" required></label>
       <label>Password (at least 10 characters) <input name="password" type="password" autocomplete="new-password" minlength="10" required></label>
       <button>Create account</button>
     </form>`,
    `
     function fields(form) { return Object.fromEntries(new FormData(form)); }
     document.getElementById("signin").addEventListener("submit", (e) => { e.preventDefault(); send("/api/auth/sign-in/email", fields(e.target)); });
     document.getElementById("signup").addEventListener("submit", (e) => { e.preventDefault(); send("/api/auth/sign-up/email", fields(e.target)); });
    `,
  );
}

export function consentPage(): Response {
  return page(
    "Allow access?",
    `<h1>Allow access to your notes?</h1>
     <p>This app wants to use your Stockroom notes on your behalf:</p>
     <p><code id="client"></code></p>
     <p class="muted">Permissions asked for: <span id="scopes"></span></p>
     <button id="allow">Allow</button> <button id="deny">Deny</button>`,
    `
     // textContent, never innerHTML: the app's id comes from the address bar, so it is untrusted text.
     const params = new URLSearchParams(location.search);
     document.getElementById("client").textContent = params.get("client_id") || "an unknown app";
     document.getElementById("scopes").textContent = params.get("scope") || "(none)";
     document.getElementById("allow").addEventListener("click", () => send("/api/auth/oauth2/consent", { accept: true }));
     document.getElementById("deny").addEventListener("click", () => send("/api/auth/oauth2/consent", { accept: false }));
    `,
  );
}

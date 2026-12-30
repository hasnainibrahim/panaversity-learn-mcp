// cf builds and runs the Worker with Vite. Cloudflare's Vite plugin reads cloudflare.config.ts
// and runs `cf dev` inside workerd, the same engine Cloudflare uses in production.
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [cloudflare()],
});

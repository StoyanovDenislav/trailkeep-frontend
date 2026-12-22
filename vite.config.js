import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import version from "vite-plugin-package-version";

// https://vitejs.dev/config/
export default defineConfig({
  base: "/", // absolute: pages like /join/<code> and /setup/<code> must still find /assets/
  plugins: [vue(), version()],
  resolve: {
    alias: {
      "@": resolve(dirname(fileURLToPath(import.meta.url)), "./src"),
    },
  },
  // `npm run dev`: talk to the local Trailkeep server (server/: go run . serve)
  server: {
    // server/dev.sh runs plain HTTP by default; with ./dev.sh --https use target "https://localhost:8080", secure: false
    // changeOrigin false: keep the browser's Host, so the server's same-origin check sees localhost:5173 on both sides
    proxy: { "/api": { target: "http://localhost:8080", changeOrigin: false } },
  },
  test: {
    environment: "jsdom",
  },
});

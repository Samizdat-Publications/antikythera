import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 1500 },
  server: { watch: { ignored: ["**/apart/**", "**/dist/**"] } },      // the main page is a site of its own; its build put a file here that stopped this server
  test: { include: ["src/**/*.test.ts"] },
});

import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));

/** A site of its own: its own page, assets and output. It borrows the exhibit's gear and sky code (../src). */
export default defineConfig({
  root: here,
  base: "./",
  cacheDir: fileURLToPath(new URL("../node_modules/.vite-apart", import.meta.url)),   // its own: sharing the exhibit's cache breaks the chart when both servers run
  build: { target: "es2022", outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 },
  server: { fs: { allow: [fileURLToPath(new URL("../..", import.meta.url))] } },
});

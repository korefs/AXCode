import { defineConfig } from "astro/config";

// The Pages deployment contains only AXCode pages and the assets they import.
export default defineConfig({
  site: "https://korefs.github.io",
  base: "/AXCode/",
  trailingSlash: "always",
  srcDir: "./axcode",
  publicDir: "./axcode/public",
  outDir: "./dist/pages",
  vite: { build: { assetsInlineLimit: 0 } },
});

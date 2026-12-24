// 서버 없이 도는 책장을 GitHub Pages용으로 만든다. VITE_BOOK_API_URL을 주면 그 서버에서 책을 찾는다.
//   npm run build:site  →  site/
import { fileURLToPath } from "node:url";
import { build } from "vite";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
await build({
  configFile: false,
  logLevel: "error",
  root: at("."),
  base: "./",
  publicDir: at("../../public"),
  resolve: {
    alias: {
      "@/lib/catalog/client": at("client.ts"),
      "@/lib/barcode-reader": at("barcode-reader.ts"),
      "@": at("../../src"),
    },
  },
  build: { outDir: at("../../site"), emptyOutDir: true, assetsInlineLimit: 0 },
});
console.log("ok: site/");

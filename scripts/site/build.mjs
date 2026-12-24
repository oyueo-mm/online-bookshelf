// 서버 없이 도는 책장을 GitHub Pages용으로 만든다. 책 검색은 예시 자료에서만 된다.
//   npm run build:site  →  site/
import { fileURLToPath } from "node:url";
import { build } from "vite";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
await build({
  configFile: false,
  logLevel: "error",
  root: at("."),
  base: "./",
  resolve: {
    alias: {
      "@/lib/catalog/client": at("../preview/client.ts"),
      "@/lib/barcode-reader": at("barcode-reader.ts"),
      "@": at("../../src"),
    },
  },
  build: { outDir: at("../../site"), emptyOutDir: true, assetsInlineLimit: 0 },
});
console.log("ok: site/");

// 책장 화면을 HTML 파일 하나로 묶는다. 배포 전에 눌러 볼 수 있는 미리보기를 줄 때 쓴다.
//   npm run preview:html  →  preview/index.html
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const { output } = (
  await build({
    configFile: false,
    logLevel: "warn",
    resolve: {
      alias: {
        "@/lib/catalog/client": at("client.ts"),
        "@/lib/barcode-reader": at("barcode-reader.ts"),
        "@": at("../../src"),
      },
    },
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      cssMinify: false,
      lib: { entry: at("main.tsx"), formats: ["iife"], name: "preview" },
    },
  })
)[0];
const js = output.find((f) => f.type === "chunk").code.replaceAll("</script", "<\\/script");
const css = output.find((f) => f.fileName.endsWith(".css")).source;
const fonts =
  "https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Gowun+Batang:wght@700&family=Nanum+Myeongjo:wght@800&family=Noto+Sans+KR:wght@400..700&family=Song+Myung&display=swap";

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>온라인 책장 미리보기</title>
<meta name="claude:search" content="책등이 꽂힌 나무 책장 화면의 미리보기. 책을 누르면 표지와 한마디가 보이고, 끌어서 순서와 칸을 바꾸고, 칸 이름을 고치고, 표지가 보이게 세우고, 직접 찍은 표지와 책등 사진을 넣을 수 있다. 검색해서 책을 연속으로 담고, 소장·찜과 읽기 상태를 여러 권 한 번에 바꾼다. 꽂힌 책은 예시다. Bookshelf, virtual library.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${fonts}">
<style>
${css}
:root {
  --font-gothic: "Noto Sans KR";
  --font-myeongjo: "Nanum Myeongjo";
  --font-batang: "Gowun Batang";
  --font-black: "Black Han Sans";
  --font-song: "Song Myung";
}
body { margin: 0; background: var(--wall); color: var(--text); font-family: var(--font-gothic), system-ui, sans-serif; }
</style>
</head>
<body>
<div id="root"></div>
<script>
${js}
</script>
</body>
</html>
`;
mkdirSync(at("../../preview"), { recursive: true });
writeFileSync(at("../../preview/index.html"), html);
console.log(`ok: preview/index.html (${Math.round(html.length / 1024)}KB)`);

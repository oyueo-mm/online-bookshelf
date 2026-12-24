// 책 정보 키가 실제로 되는지 본다. 키 값은 출력하지 않는다.
//   npm run books:check            → "데미안"으로 확인
//   npm run books:check -- 어린왕자
import { existsSync } from "node:fs";
import { createServer } from "vite";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const query = process.argv[2] ?? "데미안";
const vite = await createServer({ configFile: false, logLevel: "error", appType: "custom", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false } });
let failed = false;
try {
  const { pickSource } = await vite.ssrLoadModule("/src/lib/catalog/lookup.ts");
  const names = ["KAKAO_REST_API_KEY", "NL_API_KEY"].filter((name) => process.env[name]);
  if (!names.length) {
    console.error("키가 없음: .env.local에 KAKAO_REST_API_KEY나 NL_API_KEY를 넣으세요");
    failed = true;
  }
  for (const name of names) {
    try {
      const source = pickSource({ [name]: process.env[name] });
      const { books, more } = await source.search(query, 1);
      const filled = (key) => `${books.filter((b) => b[key]).length}/${books.length}`;
      console.log(`${name}: "${query}" ${books.length}권${more ? " (더 있음)" : ""}`);
      console.log(`  채워진 값: ISBN ${filled("isbn")}, 저자 ${filled("author")}, 쪽수 ${filled("pages")}, 연도 ${filled("year")}, 표지 ${filled("thumbnail")}`);
      for (const b of books.slice(0, 3)) console.log(`  - ${b.title} / ${b.author} / ${b.publisher} / ${b.pages ?? "쪽수 없음"}`);
      const isbn = books.find((b) => b.isbn)?.isbn;
      if (isbn) console.log(`  번호로 찾기: ${(await source.find(isbn))?.title ?? "못 찾음"}`);
      if (!books.length) failed = true;
    } catch (error) {
      console.error(`${name}: 실패, ${error.message}`);
      failed = true;
    }
  }
} finally {
  await vite.close();
}
process.exitCode = failed ? 1 : 0;

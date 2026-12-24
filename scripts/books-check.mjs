// 책 정보 출처가 실제로 되는지 본다. 키가 없어도 되는 국립중앙도서관 LOD와, 키를 넣은 출처를 확인한다. 키 값은 출력하지 않는다.
//   npm run books:check            → "데미안"으로 확인
//   npm run books:check -- 어린왕자
import { existsSync } from "node:fs";
import { createServer } from "vite";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const query = process.argv[2] ?? "데미안";
const vite = await createServer({ configFile: false, logLevel: "error", appType: "custom", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false } });
let failed = false;
try {
  const load = (file) => vite.ssrLoadModule(`/src/lib/catalog/${file}.ts`);
  const { KAKAO_REST_API_KEY: kakao, NL_API_KEY: nl } = process.env;
  const sources = { "국립중앙도서관 LOD": (await load("lod-source")).lodSource };
  if (kakao) sources.KAKAO_REST_API_KEY = (await load("kakao-source")).kakaoSource(kakao);
  if (nl) sources.NL_API_KEY = (await load("nl-source")).nlSource(nl);
  for (const [name, source] of Object.entries(sources)) {
    try {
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

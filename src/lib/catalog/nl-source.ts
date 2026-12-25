// 국립중앙도서관 ISBN 서지정보. 문서: https://www.nl.go.kr/NL/contents/N31101030500.do
// 인증키가 없어 실제 응답으로는 확인하지 못했다. 목록이 docs에 담기는 것과 저자·쪽수 표기는 추측이다.
import { toIsbn13 } from "../isbn";
import { distinct } from "./distinct";
import type { BookPage, BookSource, CatalogBook } from "./types";

const TIMEOUT_MS = 8000;
const SIZE = 30;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** "312 p.", "xii, 312쪽", "[312] p", "312"는 312. "전 2책"처럼 쪽수가 아니면 null. */
export function readPages(v: unknown): number | null {
  const s = String(v ?? "").trim();
  const n = Number(/(\d+)\]?\s*(?:p|쪽|면)/i.exec(s)?.[1] ?? (/^\d+$/.test(s) ? s : 0));
  return n > 0 ? n : null;
}

/** "지은이: 헤르만 헤세 ; 옮긴이: 아무개"에서 첫 사람 이름만 남긴다. */
export const readAuthor = (v: unknown) =>
  text(v)
    .split(";")[0]
    .replace(/^[^:]*:\s*/, "")
    .replace(/\s+\[?(지음|저|글|지은이|엮음|편|편저|글·그림|글ㆍ그림|원작|만듦)\]?\s*$/, "")
    .replace(/^\[|\]$/g, "")
    .replace(/\s*,\s*/g, ", ")
    .trim();

export function readNlBooks(json: unknown, page = 1): BookPage {
  const { docs, TOTAL_COUNT } = (json ?? {}) as { docs?: unknown; TOTAL_COUNT?: unknown };
  if (!Array.isArray(docs)) {
    // 오류도 200으로 올 수 있어, 목록이 없으면 "결과 없음"으로 넘기지 않는다
    throw new Error("국립중앙도서관 응답에 목록이 없음");
  }
  const books = docs
    .map((d: Record<string, unknown>): CatalogBook => ({
      isbn: toIsbn13(text(d.EA_ISBN)),
      title: [text(d.TITLE), text(d.VOL)].filter(Boolean).join(" "),
      author: readAuthor(d.AUTHOR),
      publisher: text(d.PUBLISHER) || null,
      pages: readPages(d.PAGE),
      color: null,
      year: Number(/^\d{4}/.exec(text(d.PUBLISH_PREDATE))?.[0]) || null,
      // 표지는 이용 허락을 확인하기 전까지 쓰지 않는다
      thumbnail: null,
    }))
    .filter((b) => b.title);
  return { books, more: Number(TOTAL_COUNT) > page * SIZE };
}

export function nlSource(key: string): BookSource {
  const ask = async (params: Record<string, string>, page = 1) => {
    const query = new URLSearchParams({ cert_key: key, result_style: "json", page_no: String(page), page_size: String(SIZE), ...params });
    const res = await fetch(`https://www.nl.go.kr/seoji/SearchApi.do?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`국립중앙도서관 응답 ${res.status}`);
    return readNlBooks(await res.json(), page);
  };
  return {
    sample: false,
    async search(query, page) {
      // 제목과 저자를 한 번에 찾는 변수가 없어 따로 묻고 합친다
      const [byTitle, byAuthor] = await Promise.all([ask({ title: query }, page), ask({ author: query }, page)]);
      return { books: distinct([...byTitle.books, ...byAuthor.books]), more: byTitle.more || byAuthor.more };
    },
    find: async (isbn) => (await ask({ isbn })).books[0] ?? null,
  };
}

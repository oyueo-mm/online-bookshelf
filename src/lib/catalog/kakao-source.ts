// 카카오(다음) 책 검색. 2027-04-02 종료 예정이라 국립중앙도서관 키가 나오기 전까지만 쓴다.
// 문서: https://developers.kakao.com/docs/latest/ko/daum-search/dev-guide (키가 없어 실제 응답으로는 확인하지 못했다)
// 쪽수가 없고, 표지 주소는 저장하지 않으려고 넘기지 않는다.
import { toIsbn13 } from "../isbn";
import type { BookSource, CatalogBook } from "./types";

const TIMEOUT_MS = 8000;

type Doc = { title: string; isbn: string; authors: string[]; publisher: string };

export const readKakaoBooks = (json: { documents: Doc[] }): CatalogBook[] =>
  json.documents.map((d) => ({
    // "ISBN10 ISBN13"처럼 빈칸으로 나뉘어 온다
    isbn: d.isbn.split(" ").map(toIsbn13).find(Boolean) ?? null,
    title: d.title,
    author: d.authors.join(", "),
    publisher: d.publisher || null,
    pages: null,
    color: null,
  }));

export function kakaoSource(key: string): BookSource {
  const ask = async (params: Record<string, string>) => {
    const res = await fetch(`https://dapi.kakao.com/v3/search/book?${new URLSearchParams(params)}`, {
      headers: { Authorization: `KakaoAK ${key}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`카카오 책 검색 응답 ${res.status}`);
    return readKakaoBooks(await res.json());
  };
  return {
    sample: false,
    search: (query) => ask({ query, size: "30" }),
    find: async (isbn) => (await ask({ query: isbn, target: "isbn" }))[0] ?? null,
  };
}

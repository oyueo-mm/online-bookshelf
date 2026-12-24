// 카카오(다음) 책 검색. 2027-04-02에 끝난다. 쪽수가 없고, 표지 주소는 저장하지 않고 검색 결과에서만 보여 준다.
// 문서: https://developers.kakao.com/docs/latest/ko/daum-search/dev-guide
// 문서로만 맞췄다. 키가 생기면 `npm run books:check`로 실제 응답을 확인한다.
import { toIsbn13 } from "../isbn";
import { distinct } from "./distinct";
import type { BookPage, BookSource } from "./types";

const TIMEOUT_MS = 8000;
const SIZE = 30;

type Doc = {
  title: string;
  isbn: string;
  authors: string[];
  publisher: string;
  datetime?: string;
  thumbnail?: string;
};

export const readKakaoBooks = (json: { documents: Doc[]; meta: { is_end: boolean } }): BookPage => ({
  books: distinct(
    json.documents.map((d) => ({
      // "ISBN10 ISBN13"처럼 빈칸으로 나뉘어 온다
      isbn: d.isbn.split(" ").map(toIsbn13).find(Boolean) ?? null,
      title: d.title,
      author: d.authors.join(", "),
      publisher: d.publisher || null,
      pages: null,
      color: null,
      year: Number(d.datetime?.slice(0, 4)) || null,
      thumbnail: d.thumbnail?.replace(/^http:/, "https:") || null,
    })),
  ),
  more: !json.meta.is_end,
});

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
    search: (query, page) => ask({ query, size: String(SIZE), page: String(page) }),
    find: async (isbn) => (await ask({ query: isbn, target: "isbn" })).books[0] ?? null,
  };
}

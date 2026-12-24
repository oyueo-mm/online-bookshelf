// 서버에서만 쓴다. 인증키가 있는 출처를 고르고, 없으면 예시 자료를 쓴다.
import { toIsbn13 } from "../isbn";
import { kakaoSource } from "./kakao-source";
import { nlSource } from "./nl-source";
import { sampleSource } from "./sample-source";
import type { BookSource, CatalogResult } from "./types";

/** 앞 출처가 실패하거나 찾지 못하면 다음 출처에 묻는다. 모두 실패했을 때만 오류를 낸다. */
async function firstHit<T>(sources: BookSource[], ask: (s: BookSource) => Promise<T>, hit: (v: T) => boolean): Promise<T> {
  let miss: { value: T } | null = null;
  let failure: unknown;
  for (const source of sources) {
    try {
      const value = await ask(source);
      if (hit(value)) return value;
      miss ??= { value };
    } catch (error) {
      failure = error;
      console.error("책 정보 출처 오류", error instanceof Error ? error.message : "");
    }
  }
  if (miss) return miss.value;
  throw failure;
}

/** 검색은 표지와 정확도가 좋은 카카오를, 번호 찾기는 쪽수가 있는 국립중앙도서관을 먼저 쓴다. */
export function combine(kakao: BookSource, nl: BookSource): BookSource {
  return {
    sample: false,
    async search(query, page) {
      // 다음 쪽은 카카오에서만 이어 받는다. 국립중앙도서관으로 넘어간 검색은 첫 쪽만 보여 준다
      if (page > 1) return kakao.search(query, page);
      return firstHit(
        [kakao, { ...nl, search: async (q, p) => ({ ...(await nl.search(q, p)), more: false }) }],
        (s) => s.search(query, 1),
        (r) => r.books.length > 0,
      );
    },
    find: (isbn) => firstHit([nl, kakao], (s) => s.find(isbn), (b) => b !== null),
  };
}

export function pickSource(env: Record<string, string | undefined>): BookSource {
  const nl = env.NL_API_KEY ? nlSource(env.NL_API_KEY) : null;
  const kakao = env.KAKAO_REST_API_KEY ? kakaoSource(env.KAKAO_REST_API_KEY) : null;
  return kakao && nl ? combine(kakao, nl) : (kakao ?? nl ?? sampleSource);
}

/** 찾는 말이 ISBN이면 그 책만, 아니면 제목·저자로 찾는다. */
export async function lookup(query: string, source: BookSource, page = 1): Promise<CatalogResult> {
  const isbn = toIsbn13(query);
  if (!isbn) return { sample: source.sample, ...(await source.search(query, page)) };
  const book = await source.find(isbn);
  // 출처가 번호 표기를 다르게 주더라도 스캔한 번호를 지킨다
  return { sample: source.sample, books: book ? [{ ...book, isbn }] : [], more: false };
}

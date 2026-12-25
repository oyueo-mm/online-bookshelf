// 서버에서만 쓴다. 어느 출처에 어떤 순서로 물을지 정한다.
import { toIsbn13 } from "../isbn";
import { kakaoSource } from "./kakao-source";
import { lodSource } from "./lod-source";
import { nlSource } from "./nl-source";
import { sampleSource } from "./sample-source";
import type { BookSource, CatalogResult, SearchOptions } from "./types";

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

/** 검색과 번호 찾기에 출처를 묻는 순서를 따로 둔다. */
export function combine(forSearch: BookSource[], forIsbn: BookSource[]): BookSource {
  const [main, ...rest] = forSearch;
  // 다음 쪽은 첫 출처에서만 이어 받으므로, 대신 나선 출처는 첫 쪽만 보여 준다
  const backups = rest.map((s): BookSource => ({ ...s, search: async (q, p) => ({ ...(await s.search(q, p)), more: false }) }));
  return {
    sample: false,
    search: (query, page) =>
      page > 1 ? main.search(query, page) : firstHit([main, ...backups], (s) => s.search(query, 1), (r) => r.books.length > 0),
    find: (isbn) => firstHit(forIsbn, (s) => s.find(isbn), (b) => b !== null),
  };
}

/**
 * 키가 없어도 국립중앙도서관 LOD에서 찾는다. 키가 있으면 제목 일부로도 찾는 출처를 검색에 먼저 쓰고,
 * 번호 찾기는 쪽수가 있는 LOD부터 묻는다. BOOK_SOURCE=sample이면 인터넷 없이 예시 자료만 쓴다.
 */
export function pickSource(env: Record<string, string | undefined>): BookSource {
  if (env.BOOK_SOURCE === "sample") return sampleSource;
  const kakao = env.KAKAO_REST_API_KEY ? [kakaoSource(env.KAKAO_REST_API_KEY)] : [];
  const nl = env.NL_API_KEY ? [nlSource(env.NL_API_KEY)] : [];
  return combine([...kakao, ...nl, lodSource], [lodSource, ...nl, ...kakao]);
}

/** 찾는 말이 ISBN이면 그 책만, 아니면 제목·저자로 찾는다. */
export async function lookup(query: string, source: BookSource, page = 1, options?: SearchOptions): Promise<CatalogResult> {
  const isbn = toIsbn13(query);
  if (!isbn) return { sample: source.sample, ...(await source.search(query, page, options)) };
  const book = await source.find(isbn);
  // 출처가 번호 표기를 다르게 주더라도 스캔한 번호를 지킨다
  return { sample: source.sample, books: book ? [{ ...book, isbn }] : [], more: false };
}

// 서버에서만 쓴다. 인증키가 있는 출처를 고르고, 없으면 예시 자료를 쓴다.
import { toIsbn13 } from "../isbn";
import { kakaoSource } from "./kakao-source";
import { nlSource } from "./nl-source";
import { sampleSource } from "./sample-source";
import type { BookSource, CatalogResult } from "./types";

export function pickSource(env: Record<string, string | undefined>): BookSource {
  if (env.NL_API_KEY) return nlSource(env.NL_API_KEY);
  if (env.KAKAO_REST_API_KEY) return kakaoSource(env.KAKAO_REST_API_KEY);
  return sampleSource;
}

/** 찾는 말이 ISBN이면 그 책만, 아니면 제목·저자로 찾는다. */
export async function lookup(query: string, source: BookSource): Promise<CatalogResult> {
  const isbn = toIsbn13(query);
  if (!isbn) return { sample: source.sample, books: await source.search(query) };
  const book = await source.find(isbn);
  // 출처가 번호 표기를 다르게 주더라도 스캔한 번호를 지킨다
  return { sample: source.sample, books: book ? [{ ...book, isbn }] : [] };
}

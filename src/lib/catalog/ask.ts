import type { CatalogResult } from "./types";

/** base는 책 정보 서버의 주소. 같은 곳에서 돌면 빈 글자다. */
export async function askBooks(base: string, query: string, page = 1, signal?: AbortSignal): Promise<CatalogResult> {
  const res = await fetch(`${base}/api/books?${new URLSearchParams({ q: query, page: String(page) })}`, { signal });
  if (!res.ok) throw new Error(`책 검색 실패 (${res.status})`);
  return res.json();
}

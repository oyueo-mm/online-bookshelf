import type { CatalogResult } from "./types";

export async function findBooks(query: string, signal?: AbortSignal): Promise<CatalogResult> {
  const res = await fetch(`/api/books?q=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) throw new Error(`책 검색 실패 (${res.status})`);
  return res.json();
}

import type { CatalogBook } from "./types";

export const entryKey = (b: CatalogBook) => b.isbn ?? `${b.title}|${b.author}|${b.publisher}`;

/** 같은 책이 여러 번 오면 처음 것만 남긴다. */
export function distinct(books: CatalogBook[]): CatalogBook[] {
  const seen = new Set<string>();
  return books.filter((b) => !seen.has(entryKey(b)) && seen.add(entryKey(b)));
}

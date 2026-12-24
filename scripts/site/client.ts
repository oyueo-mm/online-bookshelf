// GitHub Pages에는 서버가 없다. 책 정보 서버(Vercel)의 주소를 넣어 만들면 거기에 묻고, 없으면 예시 자료에서 찾는다.
import { askBooks } from "@/lib/catalog/ask";
import { lookup } from "@/lib/catalog/lookup";
import { sampleSource } from "@/lib/catalog/sample-source";
import type { CatalogResult } from "@/lib/catalog/types";

const SERVER = import.meta.env.VITE_BOOK_API_URL?.replace(/\/$/, "");

export const findBooks = (query: string, page?: number, signal?: AbortSignal): Promise<CatalogResult> =>
  SERVER ? askBooks(SERVER, query, page, signal) : lookup(query, sampleSource, page);

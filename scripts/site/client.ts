// GitHub Pages에는 서버가 없어, 화면에서 바로 부를 수 있는 공개 자료에서 찾는다. 책 정보 서버의 주소를 넣어 만들면 거기에 묻는다.
import { askBooks } from "@/lib/catalog/ask";
import { lookup } from "@/lib/catalog/lookup";
import { openSource } from "@/lib/catalog/open-source";
import type { CatalogResult, SearchOptions } from "@/lib/catalog/types";

const SERVER = import.meta.env.VITE_BOOK_API_URL?.replace(/\/$/, "");
const source = openSource();

export const findBooks = (query: string, page?: number, options?: SearchOptions): Promise<CatalogResult> =>
  SERVER ? askBooks(SERVER, query, page, options?.signal) : lookup(query, source, page, options);

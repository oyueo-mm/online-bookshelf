// 책 정보를 어디서 가져오든 화면은 이 모양만 안다. 출처를 바꿀 때는 BookSource를 하나 더 만든다.
export type CatalogBook = {
  /** ISBN-13 숫자. 직접 적은 책처럼 없을 수 있다 */
  isbn: string | null;
  title: string;
  author: string;
  publisher: string | null;
  pages: number | null;
  /** 대표 색(#rrggbb) */
  color: string | null;
  /** 아래 둘은 검색 결과에서 판을 알아보는 데만 쓰고 책장에는 저장하지 않는다 */
  year: number | null;
  thumbnail: string | null;
};

export type BookPage = {
  books: CatalogBook[];
  /** 다음 쪽이 있는지 */
  more: boolean;
  /** 화면에 밝혀야 하는 출처 이름 */
  credit?: string;
  /** 제목이나 저자가 정확히 같아야 찾는 출처인지 */
  exact?: boolean;
  /** 답하지 않은 출처가 있어 빠진 책이 있을 수 있는지 */
  missed?: boolean;
};

/** 필요 없어진 검색을 그만두고(signal), 다 모으기 전에 먼저 온 책을 보여 주고(onPart), 받아 둔 답 대신 새로 묻는다(fresh). */
export type SearchOptions = { signal?: AbortSignal; onPart?: (books: CatalogBook[]) => void; fresh?: boolean };

export type BookSource = {
  /** 예시 자료면 화면에 그렇다고 알린다 */
  sample: boolean;
  /** page는 1부터 */
  search(query: string, page: number, options?: SearchOptions): Promise<BookPage>;
  find(isbn: string): Promise<CatalogBook | null>;
};

export type CatalogResult = BookPage & { sample: boolean };

export const QUERY_MAX = 100;
export const PAGE_MAX = 50;

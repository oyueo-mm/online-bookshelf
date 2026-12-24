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
};

export type BookSource = {
  /** 예시 자료면 화면에 그렇다고 알린다 */
  sample: boolean;
  search(query: string): Promise<CatalogBook[]>;
  find(isbn: string): Promise<CatalogBook | null>;
};

export type CatalogResult = { sample: boolean; books: CatalogBook[] };

export const QUERY_MAX = 100;

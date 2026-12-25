// 서버 없이 화면에서 바로 부르는 책 정보. 키가 없고 다른 사이트의 화면에서 불러도 된다(CORS 허용, 2026-12-25 확인).
// - 책 찾기: 국립중앙도서관 도서 정보 약 792만 건(공공누리 제1유형)을 Hugging Face가 조회해 준다. 2022년 무렵 이후 책은 거의 없고 쪽수도 없다.
//   https://huggingface.co/datasets/Bingsu/national_library_of_korea_book_info
// - 쪽수, 없는 번호, 도서관 자료가 늦거나 멈췄을 때의 찾기: Open Library. 한국 책은 적지만 0.5초 안팎에 답한다.
//   https://openlibrary.org/dev/docs/api/books , https://openlibrary.org/dev/docs/api/search
// 표지 주소는 알라딘 것만 검색 결과에 보여 주고 책등 사진을 찾는 데 쓴다(art.ts). 소개 글은 이용 조건을 확인하지 못해 읽지 않는다.
import { toIsbn13 } from "../isbn";
import { distinct } from "./distinct";
import { readAuthor } from "./nl-source";
import type { BookSource, CatalogBook, SearchOptions } from "./types";

const ROWS = "https://datasets-server.huggingface.co/filter";
const DATASET = { dataset: "Bingsu/national_library_of_korea_book_info", config: "default", split: "train" };
const PAGES = "https://openlibrary.org/api/books";
const SEARCH = "https://openlibrary.org/search.json";
const CREDIT = "국립중앙도서관 도서 정보(Hugging Face), Open Library";
const TIMEOUT_MS = 12000;
/** 쪽수는 없어도 책을 담을 수 있으니 오래 기다리지 않는다. */
const PAGES_TIMEOUT_MS = 2000;
/** 조회 하나가 가끔 10초를 넘긴다. 찾은 책이 있으면 여기까지만 기다린다. */
const PATIENCE_MS = 3500;
/** 첫 답이 온 뒤 거의 함께 오는 답을 모아, 보여 준 목록이 덜 바뀌게 한다. */
const SETTLE_MS = 250;
const SIZE = 30;

export type Row = Partial<Record<"isbn13" | "vol" | "title" | "author" | "publisher" | "img_url", string | null>>;

export const squash = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

/** 글자와 숫자만 남기고 나머지는 "아무 한 글자"로 바꾼다. 조회문의 따옴표를 닫을 수도 없다. */
const safe = (text: string) => text.replace(/[^\p{L}\p{N} ]/gu, "_");

/** "소년이 온다 :한강 장편소설"은 "소년이 온다", "해리포터 :혼혈 왕자"는 "해리포터: 혼혈 왕자". */
export function readTitle(raw: string, vol = ""): string {
  const [main, sub = ""] = raw.split(/\s*=/)[0].split(/\s*:\s*([^]*)/);
  const extra = sub.trim();
  const wordy = extra.length > 12 || /(소설|소설집|시집|에세이|산문집?|동화)$/.test(extra);
  const title = (extra && !wordy ? `${main.trim()}: ${extra}` : main.trim()).replace(/\s+/g, " ");
  return vol && !title.includes(vol) ? `${title} ${vol}` : title;
}

/** "한강 (지은이), 아무개 (옮긴이)", "지은이: 한강,옮긴이: 아무개"도 지은이만 남긴다. */
const readWriter = (raw: string) => readAuthor(raw.split(/\s*\((?:지은이|글|저자?|원작|엮은이)[^)]*\)|,\s*옮긴이\s*:/)[0]);

/** 네이버 등의 작은 그림도 섞여 있어, 책장에 꽂을 때와 같은 알라딘 표지만 쓴다. */
const coverUrl = ({ img_url: url }: Row) => (/^https?:\/\/image\.aladin\.co\.kr\//.test(url ?? "") ? url!.replace(/^http:/, "https:") : null);

export function readRow(row: Row): CatalogBook | null {
  // 번호가 "9.788998244866e+12"처럼 온 것도 있다
  const isbn = toIsbn13(/e\+/.test(row.isbn13 ?? "") ? String(Number(row.isbn13)) : (row.isbn13 ?? ""));
  const title = readTitle(row.title ?? "", row.vol?.trim());
  // 978·979로 시작하지 않는 음반과 영상도 섞여 있다
  if (!isbn || !title) return null;
  return { isbn, title, author: readWriter(row.author ?? ""), publisher: row.publisher?.trim() || null, pages: null, color: null, year: null, thumbnail: coverUrl(row) };
}

/** 오래된 사파리에는 AbortSignal.any가 없어, 그때는 시간만 잰다. */
function until(ms: number, signal?: AbortSignal): AbortSignal {
  const limit = AbortSignal.timeout(ms);
  return signal && "any" in AbortSignal ? AbortSignal.any([limit, signal]) : limit;
}

export async function bookRows(where: string, offset = 0, signal?: AbortSignal): Promise<{ list: Row[]; total: number }> {
  const params = new URLSearchParams({ ...DATASET, where, length: "100", offset: String(offset) });
  const res = await fetch(`${ROWS}?${params}`, { signal: until(TIMEOUT_MS, signal) });
  if (!res.ok) throw new Error(`책 정보 응답 ${res.status}`);
  const json = (await res.json()) as { rows: { row: Row }[]; num_rows_total?: number };
  return { list: json.rows.map(({ row }) => row), total: json.num_rows_total ?? 0 };
}

async function rows(where: string, offset = 0, signal?: AbortSignal): Promise<{ books: CatalogBook[]; total: number }> {
  const { list, total } = await bookRows(where, offset, signal);
  return { books: list.flatMap((row) => readRow(row) ?? []), total };
}

type Ask = {
  /** 도서관 자료에 물을 조건. 없으면 Open Library에 찾는 말을 묻는다 */
  where?: string;
  deep?: boolean;
  keep?: (b: CatalogBook) => boolean;
};
type Gathered = { books: CatalogBook[]; missed: boolean };

/**
 * 한꺼번에 묻고 먼저 온 답부터 모은다. 하나가 느리거나 실패해도 나머지로 답하고, 찾은 책 없이 도서관 자료가 모두 실패했을 때만 오류를 낸다.
 * 한 번에 100줄까지 오는데 같은 책이 여러 줄이라, deep이면 300줄까지 이어 받는다.
 */
function gather(query: string, asks: Ask[], { signal, onPart }: SearchOptions): Promise<Gathered> {
  return new Promise((resolve, reject) => {
    const found: CatalogBook[][] = [];
    let answered = false;
    let late = false;
    let done = false;
    let failure: unknown;
    let soon: ReturnType<typeof setTimeout> | undefined;
    // 답이 올 때마다 그때까지 모은 책을 보여 준다
    const show = () => {
      if (!onPart || soon || done || !found.some((list) => list.length)) return;
      soon = setTimeout(() => {
        soon = undefined;
        if (!signal?.aborted) onPart(found.flat());
      }, SETTLE_MS);
    };
    // Open Library에는 한국 책이 적으므로, 그 답만으로는 끝내지 않는다
    const finish = () => {
      if (!asks.some(({ where }, i) => where && found[i]?.length)) return;
      done = true;
      clearTimeout(soon);
      resolve({ books: found.flat(), missed: false });
    };
    const take = async (slot: number, where: string | undefined, keep: (b: CatalogBook) => boolean, offset = 0) => {
      try {
        const { books, total } = where ? await rows(where, offset, signal) : await openSearch(query, signal);
        if (where) answered = true;
        found[slot] = [...(found[slot] ?? []), ...books.filter(keep)];
        if (late) finish();
        show();
        return total;
      } catch (error) {
        if (where) failure = error;
        return 0;
      }
    };
    const timer = setTimeout(() => {
      late = true;
      finish();
    }, PATIENCE_MS);
    const jobs = asks.map(async ({ where, deep, keep = () => true }, slot) => {
      const total = await take(slot, where, keep);
      if (deep && !late) await Promise.all([100, 200].filter((at) => at < total).map((at) => take(slot, where, keep, at)));
    });
    void Promise.all(jobs).then(() => {
      clearTimeout(timer);
      clearTimeout(soon);
      const books = found.flat();
      if (answered || books.length) resolve({ books, missed: failure !== undefined });
      else reject(failure);
    });
  });
}

type OpenDoc = { title?: string; author_name?: string[]; isbn?: string[]; publisher?: string[]; number_of_pages_median?: number };

/** 한국 번호가 있고 제목이 한글인 책만 쓴다. 로마자로 옮긴 제목은 책등에 쓸 수 없다. */
export function readDoc({ title = "", author_name: authors, isbn = [], publisher, number_of_pages_median: pages }: OpenDoc): CatalogBook | null {
  const korean = isbn.map(toIsbn13).find((n) => n && /^(97911|97889)/.test(n));
  if (!korean || !/[가-힣]/.test(title)) return null;
  return { isbn: korean, title: readTitle(title), author: authors?.[0] ?? "", publisher: publisher?.[0] ?? null, pages: pages || null, color: null, year: null, thumbnail: null };
}

async function openSearch(query: string, signal?: AbortSignal): Promise<{ books: CatalogBook[]; total: number }> {
  const params = new URLSearchParams({ q: query, limit: "30", fields: "title,author_name,isbn,publisher,number_of_pages_median" });
  const res = await fetch(`${SEARCH}?${params}`, { signal: until(TIMEOUT_MS, signal) });
  if (!res.ok) throw new Error(`Open Library 응답 ${res.status}`);
  const { docs = [] } = (await res.json()) as { docs?: OpenDoc[] };
  return { books: docs.flatMap((d) => readDoc(d) ?? []), total: 0 };
}

type OpenBook = { title?: string; authors?: { name: string }[]; publishers?: { name: string }[]; number_of_pages?: number };

/** 못 받으면 빈 값으로 넘어간다. */
async function openLibrary(isbns: string[]): Promise<Record<string, OpenBook>> {
  if (!isbns.length) return {};
  try {
    const params = new URLSearchParams({ bibkeys: isbns.map((i) => `ISBN:${i}`).join(","), format: "json", jscmd: "data" });
    const res = await fetch(`${PAGES}?${params}`, { signal: AbortSignal.timeout(PAGES_TIMEOUT_MS) });
    return res.ok ? await res.json() : {};
  } catch {
    return {};
  }
}

const pagesOf = (book?: OpenBook) => (book?.number_of_pages && book.number_of_pages > 0 ? book.number_of_pages : null);

/**
 * 제목이나 저자가 똑같은 책, 그 말로 시작하는 제목, 저자에 든 책, 나머지 순서. "한강"처럼 제목이자 이름이면 더 많은 쪽이 먼저다.
 * 같으면 여러 번 등록된 책이 먼저다.
 */
export function rank(books: CatalogBook[], query: string): CatalogBook[] {
  const q = squash(query);
  const copies = new Map<string | null, number>();
  for (const b of books) copies.set(b.isbn, (copies.get(b.isbn) ?? 0) + 1);
  const pictures = new Map(books.flatMap((b) => (b.thumbnail ? [[b.isbn, b.thumbnail] as const] : [])));
  const list = distinct(books).map((b) => ({ ...b, thumbnail: pictures.get(b.isbn) ?? null })).map((book) => ({ book, title: squash(book.title), author: squash(book.author) }));
  const byAuthor = list.filter((b) => b.author === q).length > list.filter((b) => b.title === q).length;
  const score = ({ title, author }: (typeof list)[number]) => {
    if (title === q) return byAuthor ? 1 : 0;
    if (author === q) return byAuthor ? 0 : 1;
    if (title.startsWith(q)) return 2;
    return author.includes(q) ? 3 : 4;
  };
  return list
    .map((b) => ({ book: b.book, score: score(b), copies: copies.get(b.book.isbn)! }))
    .sort((a, b) => a.score - b.score || b.copies - a.copies)
    .map(({ book }) => book);
}

/** 쪽수를 채우고, 제목이 같은 책끼리는 쪽수를 아는 판을 앞에 둔다. */
async function withPages(books: CatalogBook[]): Promise<CatalogBook[]> {
  const isbns = books.map((b) => b.isbn!);
  const extra = Object.assign({}, ...(await Promise.all([openLibrary(isbns.slice(0, 100)), openLibrary(isbns.slice(100, 200))])));
  const filled = books.map((b) => ({ ...b, pages: pagesOf(extra[`ISBN:${b.isbn}`]) ?? b.pages }));
  const groups = new Map<string, CatalogBook[]>();
  for (const book of filled) {
    const key = `${squash(book.title)}|${squash(book.author)}`;
    groups.set(key, [...(groups.get(key) ?? []), book]);
  }
  return [...groups.values()].flatMap((same) => [...same.filter((b) => b.pages), ...same.filter((b) => !b.pages)]);
}

/** "불편한편의점"을 한두 군데 띄어 쓴 제목들로 바꾼다. */
export function spaced(word: string): string[] {
  const out = [word];
  for (let i = 1; i < word.length; i++) {
    out.push(`${word.slice(0, i)} ${word.slice(i)}`);
    for (let j = i + 1; j < word.length; j++) out.push(`${word.slice(0, i)} ${word.slice(i, j)} ${word.slice(j)}`);
  }
  return out;
}

async function collect(query: string, options: SearchOptions): Promise<Gathered> {
  const q = safe(query).trim().replace(/\s+/g, " ");
  if (!squash(q)) return { books: [], missed: false };
  const words = q.split(" ").map((w) => `("title" LIKE '%${w}%' OR "author" LIKE '%${w}%')`);
  const onPart = options.onPart && ((books: CatalogBook[]) => options.onPart!(rank(books, query).slice(0, SIZE)));
  const ask = async (asks: Ask[]): Promise<Gathered> => {
    const { books, missed } = await gather(query, asks, { ...options, onPart });
    return { books: rank(books, query), missed };
  };
  // 한 번에 100줄까지만 와서, 꼭 맞는 책이 흔한 말에 묻히지 않게 따로 묻는다
  const found = await ask([
    { where: `"title"='${q}' OR "title" LIKE '${q} %' OR "title" LIKE '${q}:%'`, deep: true },
    { where: `"author"='${q}' OR "author" LIKE '${q} %' OR "author" LIKE '%: ${q}' OR "author" LIKE '%: ${q} %'`, deep: true },
    { where: words.join(" AND ") },
    {},
  ]);
  const word = squash(query);
  if (found.books.length || word.length < 4) return found;
  // 띄어쓰기가 다를 때만 더 찾는다. 글자 사이를 모두 벌리는 조회는 10초를 넘기도 해서 맨 나중에 묻는다
  if (word.length <= 10) {
    const near = await ask([{ where: spaced(word).map((t) => `"title" LIKE '${t}%'`).join(" OR ") }]).catch(() => null);
    if (near?.books.length) return near;
  }
  return ask([{ where: `"title" LIKE '%${[...word].join("%")}%'`, keep: (b) => squash(b.title).includes(word) }]);
}

export function openSource(): BookSource {
  // "결과 더 보기"는 이미 받은 목록에서 이어 보여 준다
  let last: { query: string; books: Promise<Gathered> } | null = null;
  return {
    sample: false,
    async search(query, page, options = {}) {
      if (last?.query !== query || options.fresh) {
        const books = collect(query, options).then(async (got) => {
          // 쪽수는 늦게 와도 되니 책부터 보여 준다
          if (!options.signal?.aborted) options.onPart?.(got.books.slice(0, SIZE));
          return { books: await withPages(got.books), missed: got.missed };
        });
        last = { query, books };
      }
      const mine = last;
      const { books: all, missed } = await mine.books.catch((error) => {
        // 실패한 답을 붙들고 있으면 "다시 찾기"가 소용없다
        if (last === mine) last = null;
        throw error;
      });
      return { books: all.slice((page - 1) * SIZE, page * SIZE), more: all.length > page * SIZE, credit: CREDIT, missed };
    },
    async find(isbn) {
      const asked = rows(`"isbn13"='${isbn}' OR "isbn13"='${Number(isbn).toExponential()}'`);
      const more = (await openLibrary([isbn]))[`ISBN:${isbn}`];
      const known = more?.title && (!/^(97911|97889)/.test(isbn) || /[가-힣]/.test(more.title));
      // Open Library에 있으면 도서관 자료가 늦을 때 오래 세워 두지 않는다
      const late = new Promise<never>((_, reject) => known && setTimeout(() => reject(new Error("책 정보가 늦음")), PATIENCE_MS));
      const [found] = await Promise.allSettled([Promise.race([asked, late])]);
      if (found.status === "fulfilled" && found.value.books[0]) return { ...found.value.books[0], pages: pagesOf(more) };
      // 새 책은 Open Library에만 있기도 하다. 한국 책 제목이 로마자로만 있으면 쓰지 않는다
      if (known) {
        return {
          isbn, title: more.title!, author: more.authors?.[0]?.name ?? "", publisher: more.publishers?.[0]?.name ?? null,
          pages: pagesOf(more), color: null, year: null, thumbnail: null,
        };
      }
      if (found.status === "rejected") throw found.reason;
      return null;
    },
  };
}

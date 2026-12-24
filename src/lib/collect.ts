// 책을 담고, 빼고, 상태를 바꾼다. shelf.ts처럼 순수 함수만 둔다.
import type { CatalogBook } from "./catalog/types";
import { toIsbn13 } from "./isbn";
import type { Book, Shelf } from "./shelf";

/** 책 정보에서 책장에 저장하는 것은 이것뿐이다. */
export type Entry = Pick<CatalogBook, "isbn" | "title" | "author" | "pages" | "color">;

export type Status = Pick<Book, "own" | "reading">;
export const OWN = { owned: "소장", wish: "찜" } as const;
export const READING = { unread: "안 읽음", reading: "읽는 중", read: "읽음" } as const;
export const DEFAULT_STATUS: Status = { own: "owned", reading: "unread" };

export const toBook = (entry: Entry, status: Status, id: string): Book => ({
  id,
  isbn: entry.isbn,
  title: entry.title,
  author: entry.author,
  pages: entry.pages,
  color: entry.color,
  note: "",
  faceOut: false,
  ...status,
});

const squash = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** 둘 다 ISBN이 있으면 ISBN으로(판이 다르면 다른 책), 아니면 제목과 저자로 같은 책을 찾는다. */
export function findOnShelf(shelf: Shelf, entry: Pick<Entry, "isbn" | "title" | "author">): Book | null {
  const key = `${squash(entry.title)}|${squash(entry.author)}`;
  const same = (b: Book) =>
    b.isbn && entry.isbn ? b.isbn === entry.isbn : `${squash(b.title)}|${squash(b.author)}` === key;
  return Object.values(shelf.books).find(same) ?? null;
}

export type Collected = { result: "added" | "bought" | "already"; bookId: string };

/** 칸 끝에 꽂는다. 이미 있으면 그대로 두되, 찜한 책을 소장으로 담으면 소장으로 바꾼다. */
export function collect(shelf: Shelf, book: Book, sectionId: string): [Shelf, Collected] {
  const old = findOnShelf(shelf, book);
  if (old) {
    if (old.own !== "wish" || book.own !== "owned") return [shelf, { result: "already", bookId: old.id }];
    return [setStatus(shelf, [old.id], { own: "owned" }), { result: "bought", bookId: old.id }];
  }
  const target = shelf.sections.find((s) => s.id === sectionId) ?? shelf.sections[0];
  const next = {
    books: { ...shelf.books, [book.id]: book },
    sections: shelf.sections.map((s) => (s === target ? { ...s, bookIds: [...s.bookIds, book.id] } : s)),
  };
  return [next, { result: "added", bookId: book.id }];
}

export const LIST_MAX = 300;

/** 한 줄에 한 권씩 적은 목록을 읽는다. 제목 뒤는 /나 탭으로 나누고, 숫자는 쪽수나 ISBN으로 본다. */
export function parseList(text: string): Entry[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-•*·])\s+/, "").split(/\t|\//).map((part) => part.trim()))
    .filter(([title]) => title)
    .slice(0, LIST_MAX)
    .map(([title, ...rest]) => {
      const pages = rest.find((part) => /^\d{1,4}\s*쪽?$/.test(part));
      const code = rest.find((part) => toIsbn13(part));
      return {
        isbn: code ? toIsbn13(code) : null,
        title: title.slice(0, 100),
        author: rest.find((part) => part && part !== pages && part !== code)?.slice(0, 60) ?? "",
        pages: pages ? parseInt(pages, 10) || null : null,
        color: null,
      };
    });
}

export function setStatus(shelf: Shelf, ids: Iterable<string>, patch: Partial<Status>): Shelf {
  const books = { ...shelf.books };
  for (const id of ids) if (books[id]) books[id] = { ...books[id], ...patch };
  return { ...shelf, books };
}

export function removeBooks(shelf: Shelf, ids: Iterable<string>): Shelf {
  const gone = new Set(ids);
  return {
    books: Object.fromEntries(Object.entries(shelf.books).filter(([id]) => !gone.has(id))),
    sections: shelf.sections.map((s) => ({ ...s, bookIds: s.bookIds.filter((id) => !gone.has(id)) })),
  };
}

/** 고른 책을 지금 꽂힌 순서대로 다른 칸 끝에 옮긴다. */
export function moveBooks(shelf: Shelf, ids: Iterable<string>, sectionId: string): Shelf {
  if (!shelf.sections.some((s) => s.id === sectionId)) return shelf;
  const picked = new Set(ids);
  const moved = shelf.sections.flatMap((s) => s.bookIds.filter((id) => picked.has(id)));
  return {
    ...shelf,
    sections: shelf.sections.map((s) => {
      const rest = s.bookIds.filter((id) => !picked.has(id));
      return { ...s, bookIds: s.id === sectionId ? [...rest, ...moved] : rest };
    }),
  };
}

/** 예시 책과, 그러면서 비게 된 예시 칸을 치운다. 직접 담은 책은 남는다. */
export function removeSample(shelf: Shelf, sample: Shelf, emptyId: string): Shelf {
  const left = removeBooks(shelf, Object.keys(sample.books));
  const names = new Set(sample.sections.map((s) => s.id));
  const sections = left.sections.filter((s) => s.bookIds.length > 0 || !names.has(s.id));
  return { ...left, sections: sections.length ? sections : [{ id: emptyId, name: "내 책", bookIds: [] }] };
}

export function tally(shelf: Shelf) {
  const books = Object.values(shelf.books);
  return {
    owned: books.filter((b) => b.own === "owned").length,
    wish: books.filter((b) => b.own === "wish").length,
    read: books.filter((b) => b.reading === "read").length,
  };
}

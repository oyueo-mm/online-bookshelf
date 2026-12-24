// 내 책장에서 찾기. 맞지 않는 책도 빼지 않고 흐리게만 하므로 맞는 책의 id만 돌려준다.
import type { Book, Shelf } from "./shelf";

export const VIEWS = { reading: "읽는 중", read: "읽음", unread: "안 읽음", wish: "찜" } as const;
export type View = keyof typeof VIEWS;

const IN_VIEW: Record<View, (book: Book) => boolean> = {
  reading: (b) => b.reading === "reading",
  read: (b) => b.reading === "read",
  // 아직 없는 책까지 안 읽었다고 세지 않는다
  unread: (b) => b.own === "owned" && b.reading === "unread",
  wish: (b) => b.own === "wish",
};

const plain = (text: string) => text.normalize("NFC").toLowerCase().replace(/\s+/g, "");

/** 보기도 검색어도 없으면 null(모두 보인다). */
export function findMine(shelf: Shelf, view: View | null, query: string): Set<string> | null {
  const word = plain(query);
  if (!view && !word) return null;
  const hit = (b: Book) =>
    (!view || IN_VIEW[view](b)) && (!word || [b.title, b.author, b.note].some((text) => plain(text).includes(word)));
  // 책장에 꽂힌 차례를 지켜야 첫 책으로 갈 수 있다
  return new Set(shelf.sections.flatMap((s) => s.bookIds).filter((id) => hit(shelf.books[id])));
}

export const countView = (shelf: Shelf, view: View) => Object.values(shelf.books).filter(IN_VIEW[view]).length;

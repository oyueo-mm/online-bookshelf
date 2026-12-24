// 읽은 책을 해마다 모아 돌아본다. 그리는 일은 year-image.ts가 맡는다.
import { splitColumns } from "./columns";
import type { Book, Shelf } from "./shelf";

/** 다 읽은 날이 적힌 해를 최근부터 */
export const readYears = (shelf: Shelf): string[] =>
  [...new Set(Object.values(shelf.books).flatMap((b) => (b.reading === "read" && b.readOn ? [b.readOn.slice(0, 4)] : [])))]
    .sort()
    .reverse();

/** 그해에 읽은 책을 읽은 차례로. year가 null이면 읽은 책 모두이고, 날짜를 모르는 책이 맨 앞(맨 아래)에 온다. */
export function booksRead(shelf: Shelf, year: string | null): Book[] {
  return shelf.sections
    .flatMap((s) => s.bookIds.map((id) => shelf.books[id]))
    .filter((b) => b.reading === "read" && (!year || b.readOn?.startsWith(`${year}-`)))
    .sort((a, b) => (a.readOn ?? "").localeCompare(b.readOn ?? ""));
}

/** 종이 한 장(두 쪽)을 0.12mm, 앞뒤 표지를 합쳐 2mm로 어림한다. 쪽수를 모르는 책은 250쪽으로 본다. */
export const stackCm = (books: Book[]): number =>
  Math.round(books.reduce((mm, b) => mm + (b.pages ?? 250) * 0.06 + 2, 0) / 10);

/** 두 권 넘게 읽은 저자 가운데 가장 많은 한 사람. 여럿이 같으면 고르지 않는다. */
export function favoriteAuthor(books: Book[]): { name: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const { author } of books) if (author) counts.set(author, (counts.get(author) ?? 0) + 1);
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
  return first && first[1] >= 2 && first[1] !== second?.[1] ? { name: first[0], count: first[1] } : null;
}

export type Pile = { scale: number; piles: number[][] };

/** 눕힌 책의 두께를 받아, 자리 안에서 책이 가장 크게 보이는 더미 수를 고른다. */
export function planPiles(thick: number[], room: { w: number; h: number }, book: { w: number; max: number }): Pile {
  let best: Pile = { scale: 0, piles: [] };
  for (let n = 1; n <= Math.min(thick.length, 16); n++) {
    const piles = splitColumns(thick, n);
    const tall = Math.max(...piles.map((ids) => ids.reduce((sum, i) => sum + thick[i], 0)));
    const scale = Math.min(book.max, room.h / tall, room.w / (book.w * piles.length));
    if (scale > best.scale) best = { scale, piles };
  }
  return best;
}

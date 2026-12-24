import { describe, expect, it } from "vitest";
import type { Book, Shelf } from "./shelf";
import { booksRead, favoriteAuthor, planPiles, readYears, stackCm } from "./year";

const book = (id: string, readOn: string | null, more: Partial<Book> = {}): Book => ({
  id, isbn: null, title: id, author: "", pages: 300, color: null, note: "", faceOut: false, own: "owned", reading: "read", readOn, ...more,
});
const list = [
  book("a", "2026-05-01"),
  book("b", null),
  book("c", "2026-01-09"),
  book("d", "2025-12-31"),
  book("e", "2026-03-01", { reading: "reading" }),
];
const shelf: Shelf = { books: Object.fromEntries(list.map((b) => [b.id, b])), sections: [{ id: "1", name: "", bookIds: list.map((b) => b.id) }] };
const ids = (books: Book[]) => books.map((b) => b.id).join("");

describe("읽은 책 돌아보기", () => {
  it("다 읽은 책만 해마다 읽은 차례로 모은다", () => {
    expect(readYears(shelf)).toEqual(["2026", "2025"]);
    expect(ids(booksRead(shelf, "2026"))).toBe("ca");
    expect(ids(booksRead(shelf, null))).toBe("bdca");
  });
  it("쌓은 높이를 어림한다", () => {
    expect(stackCm([book("x", null)])).toBe(2);
    expect(stackCm(Array(10).fill(book("x", null, { pages: null })))).toBe(17);
  });
  it("가장 많이 읽은 저자는 두 권 이상이고 혼자 앞설 때만 말한다", () => {
    const by = (...authors: string[]) => favoriteAuthor(authors.map((author) => book("x", null, { author })));
    expect(by("가", "나", "가")).toEqual({ name: "가", count: 2 });
    expect(by("가", "나")).toBeNull();
    expect(by("가", "가", "나", "나")).toBeNull();
    expect(by("", "", "가")).toBeNull();
  });
  it("몇 권이든 자리를 넘지 않고, 빠지는 책이 없다", () => {
    const room = { w: 900, h: 700 };
    for (const n of [1, 5, 30, 200, 600]) {
      const thick = Array.from({ length: n }, (_, i) => 24 + (i % 42));
      const { scale, piles } = planPiles(thick, room, { w: 195, max: 3 });
      expect(piles.flat()).toEqual(thick.map((_, i) => i));
      expect(piles.length * 195 * scale).toBeLessThanOrEqual(room.w + 1);
      for (const ids of piles) expect(ids.reduce((sum, i) => sum + thick[i], 0) * scale).toBeLessThanOrEqual(room.h + 1);
    }
  });
});

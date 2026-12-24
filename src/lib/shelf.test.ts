import { describe, expect, it } from "vitest";
import { contrast, lookOf, spineWidth } from "./look";
import { SAMPLE_SHELF } from "./sample";
import { addSection, moveBook, parseShelf, removeEmptySection, renameSection, type Shelf } from "./shelf";

const ids = (shelf: Shelf) => shelf.sections.map((s) => s.bookIds.join(""));
const shelf: Shelf = {
  books: Object.fromEntries(
    ["a", "b", "c", "d"].map((id) => [
      id,
      { id, isbn: null, title: id, author: "", pages: null, color: null, note: "", faceOut: false, own: "owned", reading: "unread" },
    ]),
  ),
  sections: [
    { id: "1", name: "하나", bookIds: ["a", "b", "c"] },
    { id: "2", name: "둘", bookIds: ["d"] },
  ],
};

describe("책 옮기기", () => {
  it("같은 칸에서 앞뒤로 옮긴다", () => {
    expect(ids(moveBook(shelf, "a", "1", 1))).toEqual(["bac", "d"]);
    expect(ids(moveBook(shelf, "c", "1", 0))).toEqual(["cab", "d"]);
  });
  it("다른 칸으로 옮기고, 자리가 넘치면 끝에 꽂는다", () => {
    expect(ids(moveBook(shelf, "b", "2", 0))).toEqual(["ac", "bd"]);
    expect(ids(moveBook(shelf, "b", "2", 99))).toEqual(["ac", "db"]);
  });
  it("제자리이거나 없는 책·칸이면 그대로 둔다", () => {
    expect(moveBook(shelf, "b", "1", 1)).toBe(shelf);
    expect(moveBook(shelf, "x", "1", 0)).toBe(shelf);
    expect(moveBook(shelf, "a", "x", 0)).toBe(shelf);
  });
});

describe("칸", () => {
  it("빈 이름으로는 바뀌지 않는다", () => {
    expect(renameSection(shelf, "1", "  ")).toBe(shelf);
    expect(renameSection(shelf, "1", " 소설 ").sections[0].name).toBe("소설");
  });
  it("책이 있는 칸은 지워지지 않는다", () => {
    expect(removeEmptySection(shelf, "2").sections).toHaveLength(2);
    expect(removeEmptySection(addSection(shelf, "3", "새 칸"), "3").sections).toHaveLength(2);
  });
});

describe("저장된 책장 읽기", () => {
  it("저장한 그대로 돌아온다", () => {
    expect(parseShelf(JSON.stringify(SAMPLE_SHELF))).toEqual(SAMPLE_SHELF);
  });
  it("상태가 생기기 전에 저장한 책장은 소장·안 읽음으로 읽는다", () => {
    const old = { id: "a", title: "a", author: "", pages: null, color: null, note: "한마디", faceOut: true };
    const text = JSON.stringify({ books: { a: old }, sections: [{ id: "1", name: "칸", bookIds: ["a"] }] });
    expect(parseShelf(text)?.books.a).toEqual({ ...old, isbn: null, own: "owned", reading: "unread" });
  });
  it("깨진 값은 버린다", () => {
    for (const bad of [null, "", "{", "[]", '{"books":{},"sections":[{"id":"1","name":"","bookIds":["x"]}]}'])
      expect(parseShelf(bad)).toBeNull();
  });
});

describe("책등", () => {
  it("쪽수가 많을수록 두껍고, 모르면 보통 두께다", () => {
    expect(spineWidth(600)).toBeGreaterThan(spineWidth(300));
    expect(spineWidth(5000)).toBe(spineWidth(3000));
    expect(spineWidth(null)).toBe(spineWidth(250));
    expect(spineWidth(0)).toBe(spineWidth(250));
  });
  it("같은 책은 늘 같은 모습이고 제목이 읽힌다", () => {
    for (const book of Object.values(SAMPLE_SHELF.books)) {
      const look = lookOf(book);
      expect(lookOf({ ...book })).toEqual(look);
      expect(contrast(look.color, look.ink)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

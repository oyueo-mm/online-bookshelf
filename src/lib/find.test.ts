import { describe, expect, it } from "vitest";
import { moveSection, sortSection } from "./arrange";
import { countView, findMine } from "./find";
import type { Book, Shelf } from "./shelf";

const book = (id: string, more: Partial<Book>): Book => ({
  id, isbn: null, title: id, author: "", pages: null, color: null, note: "", faceOut: false, own: "owned", reading: "unread", ...more,
});
const shelf: Shelf = {
  books: {
    a: book("a", { title: "하늘과 바람과 별과 시", author: "윤동주", reading: "read" }),
    b: book("b", { title: "Walden 2", author: "소로", note: "겨울에 다시" }),
    c: book("c", { title: "Walden 10", own: "wish" }),
  },
  sections: [
    { id: "1", name: "하나", bookIds: ["c", "b"] },
    { id: "2", name: "둘", bookIds: ["a"] },
  ],
};
const find = (...args: [Parameters<typeof findMine>[1], string]) => {
  const found = findMine(shelf, ...args);
  return found && [...found].join("");
};

describe("내 책 찾기", () => {
  it("조건이 없으면 거르지 않는다", () => expect(find(null, "  ")).toBeNull());
  it("제목, 저자, 한마디에서 띄어쓰기와 대소문자를 가리지 않고 찾는다", () => {
    expect(find(null, "바람과별")).toBe("a");
    expect(find(null, "윤동")).toBe("a");
    expect(find(null, "겨울")).toBe("b");
    expect(find(null, "WALDEN")).toBe("cb");
    expect(find(null, "없는 책")).toBe("");
  });
  it("상태와 검색어를 함께 건다", () => {
    expect(find("wish", "")).toBe("c");
    expect(find("wish", "2")).toBe("");
  });
  it("찜한 책은 안 읽은 책으로 세지 않는다", () => expect(countView(shelf, "unread")).toBe(1));
});

describe("칸 정리", () => {
  const look = { color: "#000000", height: 1, width: 1 };
  it("제목의 숫자는 크기대로, 저자를 모르는 책은 뒤로 간다", () => {
    expect(sortSection(shelf, "1", "title", () => look).sections[0].bookIds).toEqual(["b", "c"]);
    expect(sortSection(shelf, "1", "author", () => look).sections[0].bookIds).toEqual(["b", "c"]);
  });
  it("칸을 위아래로 옮기고, 끝에서는 그대로 둔다", () => {
    expect(moveSection(shelf, "2", -1).sections.map((s) => s.id)).toEqual(["2", "1"]);
    expect(moveSection(shelf, "2", 1)).toBe(shelf);
  });
});

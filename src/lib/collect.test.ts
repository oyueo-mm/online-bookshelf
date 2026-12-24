import { describe, expect, it } from "vitest";
import { readKakaoBooks } from "./catalog/kakao-source";
import { lookup as lookupIn, pickSource } from "./catalog/lookup";
import { readAuthor, readNlBooks, readPages } from "./catalog/nl-source";
import { sampleSource } from "./catalog/sample-source";
import type { BookSource, CatalogBook } from "./catalog/types";
import { collect, DEFAULT_STATUS, findOnShelf, moveBooks, removeBooks, removeSample, setStatus, tally, toBook } from "./collect";
import { toIsbn13 } from "./isbn";
import { SAMPLE_SHELF } from "./sample";
import { createScanGate, REPEAT_MS } from "./scan";
import { parseShelf, type Shelf } from "./shelf";

const lookup = (q: string, source: BookSource = sampleSource) => lookupIn(q, source);
const entry = (title: string, isbn: string | null = null): CatalogBook => ({
  isbn, title, author: "지은이", publisher: null, pages: 200, color: null,
});
const empty: Shelf = { books: {}, sections: [{ id: "1", name: "하나", bookIds: [] }, { id: "2", name: "둘", bookIds: [] }] };
const add = (shelf: Shelf, title: string, isbn?: string, own: "owned" | "wish" = "owned", section = "1") =>
  collect(shelf, toBook(entry(title, isbn), { ...DEFAULT_STATUS, own }, title), section);

describe("ISBN", () => {
  it("붙임표가 있는 13자리와 10자리를 13자리 숫자로 바꾼다", () => {
    expect(toIsbn13("978-0-306-40615-7")).toBe("9780306406157");
    expect(toIsbn13("0-306-40615-2")).toBe("9780306406157");
    expect(toIsbn13("080442957x")).toBe("9780804429573");
  });
  it("검사 숫자가 틀리거나 책이 아닌 바코드는 버린다", () => {
    for (const bad of ["9780306406158", "0306406153", "4006381333931", "9790060115615", "데미안", ""])
      expect(toIsbn13(bad)).toBeNull();
  });
});

describe("담기", () => {
  it("고른 칸 끝에 꽂고, 저장했다 읽어도 같다", () => {
    const [one] = add(empty, "가", undefined, "owned", "2");
    const [two, done] = add(one, "나", undefined, "wish", "2");
    expect(done).toEqual({ result: "added", bookId: "나" });
    expect(two.sections[1].bookIds).toEqual(["가", "나"]);
    expect(tally(two)).toEqual({ owned: 1, wish: 1, read: 0 });
    expect(parseShelf(JSON.stringify(two))).toEqual(two);
  });
  it("그사이 칸이 없어졌으면 첫 칸에 꽂는다", () => {
    expect(add(empty, "가", undefined, "owned", "없음")[0].sections[0].bookIds).toEqual(["가"]);
  });
  it("같은 책은 두 번 꽂지 않고, 판(ISBN)이 다르면 꽂는다", () => {
    const [one] = add(empty, "어린 왕자", "9780306406157");
    expect(add(one, "어린왕자!")).toEqual([one, { result: "already", bookId: "어린 왕자" }]);
    expect(add(one, "어린 왕자", "9780804429573")[1].result).toBe("added");
    expect(findOnShelf(one, entry("없는 책"))).toBeNull();
  });
  it("찜한 책을 소장으로 담으면 자리와 한마디는 그대로 두고 소장으로 바꾼다", () => {
    const [one] = add(empty, "가", undefined, "wish");
    const [two, done] = add(one, "가", undefined, "owned", "2");
    expect(done.result).toBe("bought");
    expect(two.books["가"].own).toBe("owned");
    expect(two.sections).toEqual(one.sections);
    expect(add(two, "가", undefined, "wish")[1].result).toBe("already");
  });
});

describe("여러 권 한 번에", () => {
  const shelf = ["가", "나", "다"].reduce((s, t) => add(s, t)[0], empty);
  it("고른 책의 상태만 바꾸고 다른 상태는 지킨다", () => {
    const next = setStatus(setStatus(shelf, ["가", "다"], { reading: "read" }), ["다"], { own: "wish" });
    expect(Object.values(next.books).map((b) => `${b.own}/${b.reading}`)).toEqual(["owned/read", "owned/unread", "wish/read"]);
  });
  it("고른 순서와 관계없이 꽂힌 순서대로 옮긴다", () => {
    expect(moveBooks(shelf, ["다", "가"], "2").sections.map((s) => s.bookIds.join(""))).toEqual(["나", "가다"]);
    expect(moveBooks(shelf, ["가"], "1").sections[0].bookIds.join("")).toBe("나다가");
    expect(moveBooks(shelf, ["가"], "없음")).toBe(shelf);
  });
  it("뺀 책은 칸과 목록에서 모두 사라진다", () => {
    const next = removeBooks(shelf, ["나"]);
    expect(next.sections[0].bookIds).toEqual(["가", "다"]);
    expect(Object.keys(next.books)).toEqual(["가", "다"]);
  });
  it("예시를 치워도 직접 담은 책은 남는다", () => {
    const mine = add(SAMPLE_SHELF, "내 책", undefined, "owned", "s2")[0];
    const left = removeSample(mine, SAMPLE_SHELF, "새칸");
    expect(left.sections).toEqual([{ id: "s2", name: "한국 문학", bookIds: ["내 책"] }]);
    expect(removeSample(SAMPLE_SHELF, SAMPLE_SHELF, "새칸").sections.map((s) => s.id)).toEqual(["새칸"]);
  });
});

describe("연속 스캔", () => {
  const isbn = "9780306406157";
  it("두 번 같게 읽혀야 알리고, 계속 비추는 책은 다시 알리지 않는다", () => {
    const gate = createScanGate();
    expect(gate([isbn, isbn, "4006381333931"], 0)).toEqual([]);
    expect(gate([isbn], 100)).toEqual([isbn]);
    expect(gate([isbn], 2000)).toEqual([]);
    expect(gate([isbn, "9780804429573"], 4000)).toEqual([]);
    expect(gate([isbn, "9780804429573"], 4100)).toEqual(["9780804429573"]);
  });
  it("치웠다가 다시 비추면 또 알린다", () => {
    const gate = createScanGate();
    gate([isbn], 0);
    gate([isbn], 100);
    expect(gate([isbn], 101 + REPEAT_MS)).toEqual([]);
    expect(gate([isbn], 200 + REPEAT_MS)).toEqual([isbn]);
  });
  it("띄엄띄엄 한 번씩 잘못 읽힌 번호는 믿지 않는다", () => {
    const gate = createScanGate();
    for (const t of [0, 1000, 2000, 3000]) expect(gate([isbn], t)).toEqual([]);
  });
});

describe("책 찾기", () => {
  it("예시에서 띄어쓰기와 관계없이 제목·저자로 찾는다", async () => {
    expect((await lookup("어린왕자")).books.map((b) => b.title)).toEqual(["어린 왕자"]);
    expect((await lookup("톨스토이 전쟁")).books).toHaveLength(4);
    expect((await lookup("없는 책")).books).toEqual([]);
  });
  it("예시 책의 ISBN은 올바르고 서로 다르며 그 번호로 찾아진다", async () => {
    const { books } = await lookup("이");
    expect(books.length).toBeGreaterThan(5);
    expect(new Set(books.map((b) => b.isbn)).size).toBe(books.length);
    for (const b of books) expect((await lookup(b.isbn!)).books).toEqual([b]);
  });
  it("ISBN이면 출처의 번호 찾기를, 아니면 검색을 부른다", async () => {
    const source: BookSource = { sample: false, search: async (q) => [entry(`검색:${q}`)], find: async (n) => entry(`번호:${n}`, null) };
    expect((await lookup("978-0-306-40615-7", source)).books[0].title).toBe("번호:9780306406157");
    expect((await lookup("데미안", source)).books[0].title).toBe("검색:데미안");
  });
});

describe("책 정보 출처", () => {
  it("키가 없으면 예시, 있으면 국립중앙도서관을 먼저 쓴다", () => {
    expect(pickSource({ NL_API_KEY: "" })).toBe(sampleSource);
    expect(pickSource({ KAKAO_REST_API_KEY: "k" }).sample).toBe(false);
  });
  it("카카오 응답에서 13자리 ISBN과 저자를 읽는다", () => {
    const doc = { title: "제목", isbn: "0306406152 9780306406157", authors: ["가", "나"], publisher: "" };
    expect(readKakaoBooks({ documents: [doc, { ...doc, isbn: "" }] })).toEqual([
      { isbn: "9780306406157", title: "제목", author: "가, 나", publisher: null, pages: null, color: null },
      { isbn: null, title: "제목", author: "가, 나", publisher: null, pages: null, color: null },
    ]);
  });
  it("국립중앙도서관 표기를 정리하고, 목록이 없는 응답은 오류로 본다", () => {
    expect(["312 p.", "xii, 312쪽", "312", "전 2책", "", null].map(readPages)).toEqual([312, 312, 312, null, null, null]);
    expect(["지은이: 헤르만 헤세 ; 옮긴이: 아무개", "윤동주 지음", "이상"].map(readAuthor)).toEqual(["헤르만 헤세", "윤동주", "이상"]);
    const docs = [{ TITLE: "제목", VOL: "2", AUTHOR: "이상", EA_ISBN: "9780306406157", PUBLISHER: "출판사", PAGE: "200 p" }];
    expect(readNlBooks({ docs })).toEqual([
      { isbn: "9780306406157", title: "제목 2", author: "이상", publisher: "출판사", pages: 200, color: null },
    ]);
    expect(() => readNlBooks({ RESULT: "ERROR", ERR_CODE: "011" })).toThrow();
  });
});

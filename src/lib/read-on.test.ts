import { describe, expect, it } from "vitest";
import { readThisYear, setStatus, today } from "./collect";
import { SAMPLE_SHELF } from "./sample";
import { parseShelf } from "./shelf";

const reading = "s2b12"; // 읽는 중인 예시 책
const unread = "s2b1";

describe("다 읽은 날", () => {
  it("읽는 중이던 책만 오늘로 적는다", () => {
    const next = setStatus(SAMPLE_SHELF, [reading, unread], { reading: "read" }, "2026-12-25");
    expect(next.books[reading].readOn).toBe("2026-12-25");
    expect(next.books[unread].readOn).toBeNull();
    expect(readThisYear(next, "2026-12-31")).toBe(1);
    expect(readThisYear(next, "2027-01-01")).toBe(0);
  });
  it("이미 읽은 책을 다시 눌러도 날짜를 지킨다", () => {
    const once = setStatus(SAMPLE_SHELF, [reading], { reading: "read" }, "2026-12-25");
    expect(setStatus(once, [reading], { reading: "read" }, "2027-01-01").books[reading].readOn).toBe("2026-12-25");
  });
  it("저장했다 읽어도 남고, 예전 책장과 이상한 날짜는 날짜 없이 읽는다", () => {
    const next = setStatus(SAMPLE_SHELF, [reading], { reading: "read" }, "2026-12-25");
    expect(parseShelf(JSON.stringify(next))).toEqual(next);
    expect(parseShelf(JSON.stringify(SAMPLE_SHELF))).toEqual(SAMPLE_SHELF);
    next.books[reading].readOn = "어제";
    expect(parseShelf(JSON.stringify(next))!.books[reading].readOn).toBeNull();
  });
  it("날짜는 쓰는 사람의 시간대로 적는다", () => expect(today(new Date(2026, 0, 5, 0, 10))).toBe("2026-01-05"));
});

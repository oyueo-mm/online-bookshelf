import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM, nextProp, parseRoom, propOf, PROPS } from "./room";

describe("꾸미기 설정", () => {
  it("저장한 값이 없거나 깨졌으면 기본 모습이다", () => {
    for (const text of [null, "", "{", "3", "null"]) expect(parseRoom(text)).toEqual(DEFAULT_ROOM);
  });

  it("모르는 값만 기본값으로 바꾸고 나머지는 지킨다", () => {
    const room = parseRoom(JSON.stringify({ name: "  밤의 책장 ", wood: "gold", showProps: false, props: { s1: "cat", s2: "dog" } }));
    expect(room).toEqual({ name: "밤의 책장", wood: "birch", showProps: false, props: { s1: "cat" } });
  });

  it("소품은 누를 때마다 바뀌고 한 바퀴 돌면 돌아온다", () => {
    let kind = propOf(DEFAULT_ROOM, "s1", 0);
    const seen = new Set([kind]);
    for (let i = 1; i < Object.keys(PROPS).length; i++) seen.add((kind = nextProp(kind)));
    expect(seen.size).toBe(Object.keys(PROPS).length);
    expect(nextProp(kind)).toBe(propOf(DEFAULT_ROOM, "s1", 0));
  });
});

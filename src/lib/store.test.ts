import { beforeEach, describe, expect, it, vi } from "vitest";
import { addSection, type Shelf } from "./shelf";

const KEY = "online-bookshelf:v1";
const shelfOf = (...ids: string[]): Shelf => ({
  books: Object.fromEntries(
    ids.map((id) => [
      id,
      { id, isbn: null, title: id, author: "", pages: null, color: null, note: "", faceOut: false, own: "owned", reading: "unread" },
    ]),
  ),
  sections: [{ id: "1", name: "하나", bookIds: ids }],
});
const addEmpty = (s: Shelf) => addSection(s, "2", "둘");

let disk: Map<string, string>;
let full: boolean;
const onDisk = () => JSON.parse(disk.get(KEY)!) as Shelf;

/** 새로 연 탭처럼 저장소를 처음부터 읽는다. */
async function openTab(text: string) {
  disk.set(KEY, text);
  vi.resetModules();
  return import("./store");
}

beforeEach(() => {
  disk = new Map();
  full = false;
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => disk.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new DOMException("full", "QuotaExceededError");
      disk.set(key, value);
    },
  });
});

describe("책장 저장", () => {
  it("다른 탭에서 담은 책을 지우지 않는다", async () => {
    const { changeShelf, latestShelf } = await openTab(JSON.stringify(shelfOf("a")));
    latestShelf();
    disk.set(KEY, JSON.stringify(shelfOf("a", "b")));
    changeShelf(addEmpty);
    expect(onDisk()).toEqual(addEmpty(shelfOf("a", "b")));
  });

  it("값이 틀린 책장을 예시로 덮어쓰지 않고 원본을 남긴다", async () => {
    const text = JSON.stringify(shelfOf("a", "b")).replace('"pages":null', '"pages":"많음"');
    const { changeShelf } = await openTab(text);
    changeShelf(addEmpty);
    expect(onDisk()).toEqual(addEmpty(shelfOf("a", "b")));
    expect(disk.get("online-bookshelf:unreadable")).toBe(text);
  });

  it("저장하지 못한 변경을 지키고, 자리가 나면 함께 저장한다", async () => {
    const { changeShelf, latestShelf } = await openTab(JSON.stringify(shelfOf("a")));
    full = true;
    expect(changeShelf(addEmpty)).toBe(false);
    expect(latestShelf().sections).toHaveLength(2);
    expect(onDisk().sections).toHaveLength(1);
    full = false;
    expect(changeShelf((s) => addSection(s, "3", "셋"))).toBe(true);
    expect(onDisk().sections).toHaveLength(3);
  });

  it("저장하지 못한 변경을 물리면 저장된 상태로 돌아온다", async () => {
    const { latestShelf, saveShelf } = await openTab(JSON.stringify(shelfOf("a")));
    const before = latestShelf();
    full = true;
    expect(saveShelf(shelfOf("b"))).toBe(false);
    expect(saveShelf(before)).toBe(true);
  });

  it("저장소가 비워져도 들고 있는 책장을 지킨다", async () => {
    const { changeShelf, latestShelf } = await openTab(JSON.stringify(shelfOf("a")));
    latestShelf();
    disk.clear();
    changeShelf(addEmpty);
    expect(onDisk()).toEqual(addEmpty(shelfOf("a")));
  });
});

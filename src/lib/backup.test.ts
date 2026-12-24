import { describe, expect, it } from "vitest";
import { packBackup, readBackup, summarize, type Backup } from "./backup";
import type { Room } from "./room";
import { SAMPLE_SHELF } from "./sample";

const photo = (bookId: string, kind: "cover" | "spine", bytes: number[]) => ({
  bookId,
  kind,
  ratio: 0.7,
  color: "#123456",
  blob: new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
});
const room: Room = { name: "밤의 책장", wood: "walnut", showProps: false, props: { s1: "cat" } };
const backup: Backup = {
  savedAt: "2026-12-25T00:00:00.000Z",
  shelf: SAMPLE_SHELF,
  photos: [photo("s1b1", "cover", [1, 2, 3, 10]), photo("s1b2", "spine", [255, 0])],
  room,
};
const bytes = async (b: Blob) => [...new Uint8Array(await b.arrayBuffer())];

describe("백업 파일", () => {
  it("묶은 책장과 사진이 그대로 돌아온다", async () => {
    const back = (await readBackup(packBackup(backup)))!;
    expect(back.shelf).toEqual(SAMPLE_SHELF);
    expect(back.savedAt).toBe(backup.savedAt);
    expect(back.photos.map((p) => [p.bookId, p.kind, p.ratio, p.color, p.blob.type])).toEqual([
      ["s1b1", "cover", 0.7, "#123456", "image/jpeg"],
      ["s1b2", "spine", 0.7, "#123456", "image/jpeg"],
    ]);
    expect(await bytes(back.photos[0].blob)).toEqual([1, 2, 3, 10]);
    expect(await bytes(back.photos[1].blob)).toEqual([255, 0]);
    expect(summarize(back)).toBe("책 28권, 사진 2장");
    expect(back.room).toEqual(room);
  });

  it("꾸미기가 없던 때의 파일도 읽고, 꾸미기는 바꾸지 않는다", async () => {
    const old = await readBackup(packBackup({ ...backup, room: null }));
    expect(old?.shelf).toEqual(SAMPLE_SHELF);
    expect(old?.room).toBeNull();
  });

  it("책장에 없는 책의 사진은 빼고 묶는다", async () => {
    const back = await readBackup(packBackup({ ...backup, photos: [photo("없는책", "cover", [1]), backup.photos[1]] }));
    expect(back!.photos.map((p) => p.bookId)).toEqual(["s1b2"]);
  });

  it("잘렸거나 덧붙었거나 다른 파일이면 읽지 않는다", async () => {
    const good = packBackup(backup);
    for (const bad of [
      new Blob([]),
      new Blob(["{}"]),
      new Blob(["BOOKSHELF1 5\nabcde"]),
      good.slice(0, good.size - 1),
      good.slice(0, 200),
      new Blob([good, "x"]),
      packBackup({ ...backup, savedAt: "언젠가" }),
      packBackup({ ...backup, photos: [{ ...backup.photos[0], color: "red" }] }),
    ])
      expect(await readBackup(bad)).toBeNull();
  });
});

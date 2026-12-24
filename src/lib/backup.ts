// 책장과 사진을 파일 하나로 묶고 다시 읽는다.
// 모양: "BOOKSHELF1 <머리말 바이트 수>\n" + 머리말(JSON) + 사진을 차례로 이어 붙인 것
import type { PhotoRecord } from "./photos";
import { parseRoom, type Room } from "./room";
import { parseShelf, type Shelf } from "./shelf";

/** room은 꾸미기가 생기기 전에 만든 파일이면 null */
export type Backup = { savedAt: string; shelf: Shelf; photos: PhotoRecord[]; room: Room | null };

const MAGIC = "BOOKSHELF1";
const FIRST_LINE_MAX = 32;
const bookCount = (shelf: Shelf) => shelf.sections.reduce((n, s) => n + s.bookIds.length, 0);
export const summarize = ({ shelf, photos }: Pick<Backup, "shelf" | "photos">) =>
  `책 ${bookCount(shelf)}권, 사진 ${photos.length}장`;

/** 책장에 없는 책의 사진은 넣지 않는다. */
export function packBackup({ savedAt, shelf, photos, room }: Backup): Blob {
  const kept = photos.filter((p) => Object.hasOwn(shelf.books, p.bookId));
  const head = new TextEncoder().encode(
    JSON.stringify({
      savedAt,
      shelf,
      room,
      photos: kept.map(({ bookId, kind, ratio, color, blob }) => ({ bookId, kind, ratio, color, size: blob.size })),
    }),
  );
  return new Blob([`${MAGIC} ${head.length}\n`, head, ...kept.map((p) => p.blob)], {
    type: "application/octet-stream",
  });
}

type PhotoHead = Omit<PhotoRecord, "blob"> & { size: number };
const isPhotoHead = (v: unknown): v is PhotoHead => {
  const p = v as PhotoHead | null;
  return (
    typeof p === "object" &&
    p !== null &&
    typeof p.bookId === "string" &&
    (p.kind === "cover" || p.kind === "spine") &&
    Number.isFinite(p.ratio) &&
    p.ratio > 0 &&
    typeof p.color === "string" &&
    /^#[0-9a-f]{6}$/i.test(p.color) &&
    Number.isSafeInteger(p.size) &&
    p.size > 0
  );
};

/** 백업 파일이 아니거나 중간에 잘렸으면 null. 반만 읽어서 돌려주는 일은 없다. */
export async function readBackup(file: Blob): Promise<Backup | null> {
  try {
    const first = (await file.slice(0, FIRST_LINE_MAX).text()).split("\n")[0];
    const length = Number(first.match(/^BOOKSHELF1 (\d+)$/)?.[1]);
    if (!length) return null;
    let at = first.length + 1 + length;
    const head = JSON.parse(await file.slice(first.length + 1, at).text());
    const shelf = parseShelf(JSON.stringify(head.shelf));
    if (!shelf || !shelf.sections.length || Number.isNaN(Date.parse(head.savedAt))) return null;
    if (!Array.isArray(head.photos) || !head.photos.every(isPhotoHead)) return null;
    const heads: PhotoHead[] = head.photos;
    if (heads.reduce((n, p) => n + p.size, at) !== file.size) return null;
    const photos: PhotoRecord[] = [];
    for (const { bookId, kind, ratio, color, size } of heads) {
      // 고른 파일이 나중에 지워져도 되도록 조각이 아니라 내용을 옮겨 담는다
      const blob = new Blob([await file.slice(at, at + size).arrayBuffer()], { type: "image/jpeg" });
      photos.push({ bookId, kind, ratio, color, blob });
      at += size;
    }
    return { savedAt: head.savedAt, shelf, photos, room: head.room ? parseRoom(JSON.stringify(head.room)) : null };
  } catch {
    return null;
  }
}

// 실제 책의 표지와 책등 사진을 찾는다. 표지는 교보문고, 책등은 알라딘이 판매 화면에 쓰는 사진을 보는 사람의 브라우저가 바로 부른다.
// 사진의 권리는 출판사 등에 있다. 받은 것은 그 브라우저에만 두고 저장소, 백업 파일에는 넣지 않는다.
// 책장을 다른 사람에게 공개하는 기능을 만들 때는 이용 허락부터 확인한다.
// 주소 규칙은 공식 문서가 없어 2026-12-25에 실제로 불러 확인한 것이다.
import { bookRows, readRow, squash, type Row } from "./catalog/open-source";
import { dominantColor } from "./photo-math";
import { SAMPLE_SHELF, SAMPLE_ART } from "./sample";
import type { Book } from "./shelf";

/** ratio는 가로 ÷ 세로, edge는 책등과 이어지는 표지 왼쪽 끝의 색 */
export type Shot = { blob: Blob; ratio: number; color: string; edge?: string };
/** sure가 false면 자료를 받지 못한 것이 있어 다음에 다시 찾는다. */
export type Art = { cover?: Shot; spine?: Shot; sure: boolean };

export const storeCover = (isbn: string, width = 458) => `https://contents.kyobobook.co.kr/sih/fit-in/${width}x0/pdt/${isbn}.jpg`;
const ALADIN = "https://image.aladin.co.kr/product/";
const TIMEOUT_MS = 12000;

/** "…/product/4086/97/cover/8936434128_2.jpg"에서 "4086/97/8936434128" */
export function aladinPath(url: string | null | undefined): string | null {
  const m = /image\.aladin\.co\.kr\/product\/(\d+\/\d+)\/[^/]+\/([0-9a-z]+)_\d+\.(?:jpg|gif|png)/i.exec(url ?? "");
  return m && `${m[1]}/${m[2]}`;
}
const aladin = (path: string, kind: "cover500" | "spineflip", tail: string) => {
  const cut = path.lastIndexOf("/");
  return `${ALADIN}${path.slice(0, cut)}/${kind}${path.slice(cut)}_${tail}.jpg`;
};

/** 교보문고는 사진이 없는 책에 한 가지 색으로만 된 그림을 준다. */
export const isBlank = (data: Uint8ClampedArray) => data.every((v, i) => i % 4 === 3 || Math.abs(v - data[i % 4]) < 6);

/** 사진이 없으면 null, 인터넷이 끊겼거나 그쪽이 고장이면 오류 */
async function shoot(url: string, kind: "cover" | "spine"): Promise<Shot | null> {
  const res = await fetch(url, { referrerPolicy: "no-referrer", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status >= 500 || res.status === 429) throw new Error(`책 사진 응답 ${res.status}`);
  const blob = await res.blob();
  if (!res.ok || !blob.type.startsWith("image/")) return null;
  const image = await createImageBitmap(blob).catch(() => null);
  if (!image || image.height < 60) return null;
  const ratio = image.width / image.height;
  // 책등 자리에 다른 그림이 오면 쓰지 않는다
  if (kind === "spine" && ratio > 0.5) return null;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [32, 48];
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const pixels = (part: number) => {
    context.drawImage(image, 0, 0, Math.max(1, image.width * part), image.height, 0, 0, 32, 48);
    return context.getImageData(0, 0, 32, 48).data;
  };
  const all = pixels(1);
  if (isBlank(all)) return null;
  return { blob, ratio, color: dominantColor(all), ...(kind === "cover" && { edge: dominantColor(pixels(0.05)) }) };
}

type Found<T> = { value: T | null; sure: boolean };
const attempt = <T,>(work: Promise<T | null>): Promise<Found<T>> =>
  work.then((value) => ({ value, sure: true }), () => ({ value: null, sure: false }));

const literal = (text: string) => text.replace(/[^\p{L}\p{N} ]/gu, "_");

/** 번호가 있으면 그 책, 없으면 제목과 저자가 같은 책을 자료에서 찾는다. */
async function records(book: Pick<Book, "isbn" | "title" | "author">): Promise<Row[]> {
  const { isbn } = book;
  if (isbn) return bookRows(`"isbn13"='${isbn}' OR "isbn13"='${Number(isbn).toExponential()}'`).then((r) => r.list);
  // 저자를 모르면 같은 제목의 다른 책을 가져올 수 있어 찾지 않는다
  const name = book.author.split(",")[0].trim().split(" ").at(-1) ?? "";
  if (!squash(book.title) || !squash(name)) return [];
  const { list } = await bookRows(`"title" LIKE '${literal(book.title.trim())}%' AND "author" LIKE '%${literal(name)}%'`);
  const same = list.filter((row) => squash(readRow(row)?.title ?? "") === squash(book.title));
  // 책등 사진이 있을 만한 책부터 본다
  return same.sort((a, b) => Number(!!aladinPath(b.img_url)) - Number(!!aladinPath(a.img_url)));
}

const sampleArt = (book: Book) => (SAMPLE_SHELF.books[book.id]?.title === book.title ? SAMPLE_ART[book.title] : undefined);

export async function findArt(book: Book): Promise<Art> {
  const known = sampleArt(book);
  const quick = book.isbn ? attempt(shoot(storeCover(book.isbn), "cover")) : null;
  const rows = known ? { value: [], sure: true } : await attempt(records(book));
  const paths = known ? [known] : [...new Set((rows.value ?? []).flatMap((r) => aladinPath(r.img_url) ?? []))].slice(0, 4);

  let sure = rows.sure;
  let from = paths[0];
  let spine: Shot | null = null;
  for (const path of paths) {
    const got = await attempt(shoot(aladin(path, "spineflip", "d"), "spine"));
    sure &&= got.sure;
    if (!got.value) continue;
    spine = got.value;
    from = path;
    break;
  }
  const own = await quick;
  let cover = own?.value ?? null;
  sure &&= own?.sure ?? true;
  // 책등과 같은 판의 표지를 쓴다. 판에 따라 표지 파일 끝의 번호가 다르다
  for (const tail of from ? ["1", "2", "3"] : []) {
    if (cover) break;
    cover = (await attempt(shoot(aladin(from, "cover500", tail), "cover"))).value;
  }
  if (!cover && !book.isbn) {
    for (const row of (rows.value ?? []).slice(0, 3)) {
      const isbn = readRow(row)?.isbn;
      if (isbn && !cover) cover = (await attempt(shoot(storeCover(isbn), "cover"))).value;
    }
  }
  return { ...(cover && { cover }), ...(spine && { spine }), sure };
}

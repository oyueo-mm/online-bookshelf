// 칸 안의 책을 한 번에 정리하고, 칸 자체의 위치를 바꾼다.
import type { Look } from "./look";
import type { Book, Shelf } from "./shelf";

export const ORDERS = { color: "색깔순", title: "제목순", author: "저자순", height: "키 큰 순", width: "두꺼운 순" } as const;
export type Order = keyof typeof ORDERS;
type Seen = { book: Book; look: Pick<Look, "color" | "height" | "width"> };

/** 무지개 순서. 색이 거의 없는 책은 밝은 것부터 뒤에 모은다. */
function colorRank(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  if (chroma < 0.12) return 1000 - max;
  const hue =
    max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  // 자주에 가까운 빨강이 맨 끝으로 가지 않게 시작점을 당긴다
  return (hue * 60 + 20) % 360;
}

const byTitle = (a: Seen, b: Seen) => a.book.title.localeCompare(b.book.title, "ko", { numeric: true });
const COMPARE: Record<Order, (a: Seen, b: Seen) => number> = {
  color: (a, b) => colorRank(a.look.color) - colorRank(b.look.color),
  title: byTitle,
  // 저자를 모르는 책은 뒤로 보낸다
  author: (a, b) =>
    Number(!a.book.author) - Number(!b.book.author) || a.book.author.localeCompare(b.book.author, "ko") || byTitle(a, b),
  height: (a, b) => b.look.height - a.look.height || b.look.width - a.look.width,
  width: (a, b) => b.look.width - a.look.width || b.look.height - a.look.height,
};

export function sortSection(shelf: Shelf, sectionId: string, order: Order, lookOf: (book: Book) => Seen["look"]): Shelf {
  return {
    ...shelf,
    sections: shelf.sections.map((s) =>
      s.id === sectionId
        ? {
            ...s,
            bookIds: s.bookIds
              .map((id) => ({ book: shelf.books[id], look: lookOf(shelf.books[id]) }))
              .sort(COMPARE[order])
              .map(({ book }) => book.id),
          }
        : s,
    ),
  };
}

/** 칸을 한 자리 위(-1)나 아래(1)로 옮긴다. */
export function moveSection(shelf: Shelf, sectionId: string, by: -1 | 1): Shelf {
  const from = shelf.sections.findIndex((s) => s.id === sectionId);
  const to = from + by;
  if (from < 0 || to < 0 || to >= shelf.sections.length) return shelf;
  const sections = [...shelf.sections];
  [sections[from], sections[to]] = [sections[to], sections[from]];
  return { ...shelf, sections };
}

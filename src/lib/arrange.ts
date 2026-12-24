// 칸 안의 책을 무지개 순서로 꽂는다. 색이 거의 없는 책은 밝은 것부터 뒤에 모은다.
import type { Shelf } from "./shelf";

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

export function sortByColor(shelf: Shelf, sectionId: string, colorOf: (bookId: string) => string): Shelf {
  return {
    ...shelf,
    sections: shelf.sections.map((s) =>
      s.id === sectionId
        ? { ...s, bookIds: [...s.bookIds].sort((a, b) => colorRank(colorOf(a)) - colorRank(colorOf(b))) }
        : s,
    ),
  };
}

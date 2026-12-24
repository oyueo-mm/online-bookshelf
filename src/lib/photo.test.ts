import { describe, expect, it } from "vitest";
import { sortSection } from "./arrange";
import { dominantColor, flatten, isUsableQuad, projector, quadSize, type Quad } from "./photo-math";
import type { Book, Shelf } from "./shelf";

const tilted: Quad = [
  { x: 20, y: 10 },
  { x: 90, y: 25 },
  { x: 80, y: 95 },
  { x: 10, y: 80 },
];

describe("사진 펴기", () => {
  it("네 모서리가 그대로 네 귀퉁이가 된다", () => {
    const at = projector(tilted);
    [at(0, 0), at(1, 0), at(1, 1), at(0, 1)].forEach((p, i) => {
      expect(p.x).toBeCloseTo(tilted[i].x);
      expect(p.y).toBeCloseTo(tilted[i].y);
    });
  });

  it("비스듬한 책만 남고 배경은 빠진다", () => {
    // 원근이 있는 사각형 안을 위 빨강, 아래 파랑으로 칠하고 밖은 흰색으로 둔다
    const quad: Quad = [{ x: 30, y: 10 }, { x: 80, y: 10 }, { x: 98, y: 98 }, { x: 6, y: 98 }];
    const at = projector(quad);
    const src = { width: 100, height: 100, data: new Uint8ClampedArray(40000).fill(255) };
    for (let v = 0; v <= 1; v += 0.002)
      for (let u = 0; u <= 1; u += 0.002) {
        const p = at(u, v);
        src.data.set(v < 0.5 ? [255, 0, 0] : [0, 0, 255], (Math.floor(p.y) * 100 + Math.floor(p.x)) * 4);
      }
    const out = flatten(src, quad);
    expect({ width: out.width, height: out.height }).toEqual(quadSize(quad));
    const pixel = (u: number, v: number) => {
      const i = (Math.floor(v * out.height) * out.width + Math.floor(u * out.width)) * 4;
      return [...out.data.slice(i, i + 3)];
    };
    for (const u of [0.06, 0.5, 0.94]) {
      expect(pixel(u, 0.1)).toEqual([255, 0, 0]);
      expect(pixel(u, 0.44)).toEqual([255, 0, 0]);
      expect(pixel(u, 0.56)).toEqual([0, 0, 255]);
      expect(pixel(u, 0.94)).toEqual([0, 0, 255]);
    }
  });

  it("꼬이거나 뒤집히거나 납작한 사각형은 막는다", () => {
    const [a, b, c, d] = tilted;
    expect(isUsableQuad(tilted, 2)).toBe(true);
    expect(isUsableQuad([b, a, c, d], 2)).toBe(false);
    expect(isUsableQuad([b, a, d, c], 2)).toBe(false);
    expect(isUsableQuad([a, b, { x: 40, y: 30 }, d], 2)).toBe(false);
    expect(isUsableQuad([a, { ...a, x: a.x + 1 }, c, d], 2)).toBe(false);
  });
});

describe("색", () => {
  const fill = (...parts: [number, number[]][]) =>
    new Uint8ClampedArray(parts.flatMap(([n, rgb]) => Array.from({ length: n }, () => [...rgb, 255]).flat()));
  it("넓게 쓰인 색을 고르고, 비슷하면 색이 있는 쪽을 고른다", () => {
    expect(dominantColor(fill([90, [20, 60, 160]], [10, [255, 0, 0]]))).toBe("#143ca0");
    expect(dominantColor(fill([55, [240, 240, 240]], [45, [200, 40, 40]]))).toBe("#c82828");
    expect(dominantColor(fill([90, [240, 240, 240]], [10, [200, 40, 40]]))).toBe("#f0f0f0");
  });
  it("무지개 순서로 꽂고 무채색은 뒤에 밝은 것부터 모은다", () => {
    const colors: Record<string, string> = { k: "#222222", b: "#2a48a5", w: "#eeeeee", r: "#c93c27", y: "#e4ab2d", g: "#1d5a4c" };
    const books = Object.fromEntries(Object.keys(colors).map((id) => [id, { id } as Book]));
    const shelf: Shelf = { books, sections: [{ id: "1", name: "", bookIds: Object.keys(colors) }, { id: "2", name: "", bookIds: ["z"] }] };
    const next = sortSection(shelf, "1", "color", (b) => ({ color: colors[b.id], height: 0, width: 0 }));
    expect(next.sections[0].bookIds.join("")).toBe("rygbwk");
    expect(next.sections[1]).toBe(shelf.sections[1]);
  });
});

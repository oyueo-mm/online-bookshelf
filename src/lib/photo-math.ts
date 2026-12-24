// 비스듬히 찍힌 책 사진을 반듯하게 펴고 대표 색을 뽑는 계산. 화면에 기대지 않는다.

export type Point = { x: number; y: number };
/** 왼쪽 위부터 시계 방향 네 모서리 */
export type Quad = [Point, Point, Point, Point];
export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 안으로 꺾이거나 뒤집히거나 너무 납작한 사각형은 펼 수 없다. minSide는 꼭짓점 사이 최소 거리. */
export function isUsableQuad(q: Quad, minSide: number): boolean {
  return q.every((p, i) => {
    const next = q[(i + 1) % 4];
    const after = q[(i + 2) % 4];
    const turn = (next.x - p.x) * (after.y - next.y) - (next.y - p.y) * (after.x - next.x);
    const sides = distance(p, next) * distance(next, after);
    return distance(p, next) >= minSide && turn > sides * 0.15;
  });
}

export function quadSize([a, b, c, d]: Quad): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round((distance(a, b) + distance(d, c)) / 2)),
    height: Math.max(1, Math.round((distance(a, d) + distance(b, c)) / 2)),
  };
}

/** 단위 정사각형의 (u, v)를 사각형 안의 점으로 옮기는 원근 변환 */
export function projector([a, b, c, d]: Quad): (u: number, v: number) => Point {
  const dx1 = b.x - c.x;
  const dx2 = d.x - c.x;
  const dy1 = b.y - c.y;
  const dy2 = d.y - c.y;
  const sx = a.x - b.x + c.x - d.x;
  const sy = a.y - b.y + c.y - d.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return (u, v) => {
    const w = g * u + h * v + 1;
    return {
      x: ((b.x - a.x + g * b.x) * u + (d.x - a.x + h * d.x) * v + a.x) / w,
      y: ((b.y - a.y + g * b.y) * u + (d.y - a.y + h * d.y) * v + a.y) / w,
    };
  };
}

export function flatten(src: Pixels, quad: Quad): Pixels {
  const { width, height } = quadSize(quad);
  const at = projector(quad);
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, o = 0; y < height; y++) {
    for (let x = 0; x < width; x++, o += 4) {
      const p = at((x + 0.5) / width, (y + 0.5) / height);
      const px = Math.max(0, Math.min(src.width - 1, p.x - 0.5));
      const py = Math.max(0, Math.min(src.height - 1, p.y - 0.5));
      const x0 = Math.floor(px);
      const y0 = Math.floor(py);
      const fx = px - x0;
      const fy = py - y0;
      const i = (y0 * src.width + x0) * 4;
      const right = x0 + 1 < src.width ? 4 : 0;
      const down = y0 + 1 < src.height ? src.width * 4 : 0;
      for (let k = 0; k < 3; k++) {
        const top = src.data[i + k] * (1 - fx) + src.data[i + right + k] * fx;
        const low = src.data[i + down + k] * (1 - fx) + src.data[i + down + right + k] * fx;
        out[o + k] = top * (1 - fy) + low * fy;
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width, height };
}

/** 가장 넓게 쓰인 색. 비슷한 넓이면 회색보다 색이 있는 쪽을 고른다. */
export function dominantColor(data: Uint8ClampedArray): string {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bin.n++;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bins.set(key, bin);
  }
  let best = "#8d9299";
  let score = -1;
  for (const { n, r, g, b } of bins.values()) {
    const rgb = [r / n, g / n, b / n];
    const s = n * (1 + (1.5 * (Math.max(...rgb) - Math.min(...rgb))) / 255);
    if (s <= score) continue;
    score = s;
    best = `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  }
  return best;
}

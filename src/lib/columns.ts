/** 차례를 지키며 높이를 여러 열로 나눈다. 가장 긴 열이 가장 짧아지는 나눔을 찾는다. */
export function splitColumns(heights: number[], columns: number): number[][] {
  // 한 열이 limit을 넘지 않게 앞에서부터 채운다
  const fill = (limit: number) => {
    const out: number[][] = [[]];
    let used = 0;
    heights.forEach((h, i) => {
      if (used && used + h > limit) {
        out.push([]);
        used = 0;
      }
      out.at(-1)!.push(i);
      used += h;
    });
    return out;
  };
  // 가장 긴 열의 길이를 반씩 좁혀 찾는다
  let low = Math.max(0, ...heights);
  let high = heights.reduce((a, b) => a + b, 0);
  if (fill(low).length <= columns) return fill(low);
  while (high - low > 0.5) {
    const middle = (low + high) / 2;
    if (fill(middle).length <= columns) high = middle;
    else low = middle;
  }
  return fill(high);
}

/** 그림이 너무 길쭉해지지 않을 만큼만 열을 늘린다. */
export function pickColumns(heights: number[], width: number, tallest = 2.2, most = 4): number[][] {
  let out = splitColumns(heights, 1);
  for (let n = 2; n <= Math.min(most, heights.length); n++) {
    const longest = Math.max(...out.map((ids) => ids.reduce((sum, i) => sum + heights[i], 0)));
    if (longest <= width * out.length * tallest) break;
    out = splitColumns(heights, n);
  }
  return out;
}

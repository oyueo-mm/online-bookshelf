import { describe, expect, it } from "vitest";
import { pickColumns, splitColumns } from "./columns";

describe("그림을 여러 열로 나누기", () => {
  it("차례를 지키며 고르게 나눈다", () => {
    expect(splitColumns([1, 1, 1, 1], 2)).toEqual([[0, 1], [2, 3]]);
    expect(splitColumns([5, 1, 1, 1], 2)).toEqual([[0], [1, 2, 3]]);
    expect(splitColumns([1, 2], 1)).toEqual([[0, 1]]);
  });
  it("길쭉할 때만 열을 늘리고 네 열을 넘지 않는다", () => {
    expect(pickColumns([300, 300], 360)).toHaveLength(1);
    expect(pickColumns([600, 600, 600], 360)).toHaveLength(2);
    expect(pickColumns(Array(8).fill(3600), 360)).toHaveLength(4);
    expect(pickColumns([9000], 360)).toHaveLength(1);
  });
});

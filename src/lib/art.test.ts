import { expect, it } from "vitest";
import { aladinPath, isBlank } from "./art";
import { SAMPLE_ART, SAMPLE_SHELF } from "./sample";

it("알라딘 표지 주소에서 책의 자리를 읽는다", () => {
  expect(aladinPath("https://image.aladin.co.kr/product/4086/97/cover/8936434128_2.jpg")).toBe("4086/97/8936434128");
  expect(aladinPath("http://image.aladin.co.kr/product/4195/57/cover/899435347x_1.jpg")).toBe("4195/57/899435347x");
  expect(aladinPath("https://bookthumb-phinf.pstatic.net/cover/071/902/07190270.jpg")).toBeNull();
  expect(aladinPath(null)).toBeNull();
});

it("한 가지 색뿐인 그림은 표지가 아니다", () => {
  expect(isBlank(new Uint8ClampedArray([247, 247, 247, 255, 246, 247, 248, 255]))).toBe(true);
  expect(isBlank(new Uint8ClampedArray([247, 247, 247, 255, 20, 40, 90, 255]))).toBe(false);
});

it("예시 책의 사진 자리는 모두 예시 책 제목이다", () => {
  const titles = Object.values(SAMPLE_SHELF.books).map((b) => b.title);
  expect(Object.keys(SAMPLE_ART).filter((t) => !titles.includes(t))).toEqual([]);
});

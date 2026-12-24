import { expect, test } from "vitest";
import { scopeOf } from "./scope.mjs";

test("문서만 바뀌면 docs", () => {
  expect(scopeOf(["README.md", "docs/STATUS.md", "docs/img/shelf.png"])).toBe("docs");
});

test("코드가 하나라도 섞이면 code", () => {
  expect(scopeOf(["README.md", "src/app/page.tsx"])).toBe("code");
  expect(scopeOf(["package.json"])).toBe("code");
  expect(scopeOf([".github/workflows/ci.yml"])).toBe("code");
});

test("앱 안의 마크다운은 문서로 보지 않는다", () => {
  expect(scopeOf(["src/content/about.md"])).toBe("code");
});

test("변경을 알 수 없으면 code", () => {
  expect(scopeOf(null)).toBe("code");
  expect(scopeOf([])).toBe("code");
});

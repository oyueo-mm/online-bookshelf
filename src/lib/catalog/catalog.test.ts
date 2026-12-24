import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/books/route";
import { NextRequest } from "next/server";
import { combine, lookup, pickSource } from "./lookup";
import { readAuthor, readPages } from "./nl-source";
import { sampleSource } from "./sample-source";
import type { BookSource, CatalogBook } from "./types";

const ISBN = "9780306406157";
const book = (title: string): CatalogBook => ({
  isbn: null, title, author: "", publisher: null, pages: null, color: null, year: null, thumbnail: null,
});
const source = (search: BookSource["search"], find: BookSource["find"] = async () => null): BookSource => ({ sample: false, search, find });
const gives = (...titles: string[]) => source(async () => ({ books: titles.map(book), more: true }), async () => (titles[0] ? book(titles[0]) : null));
const broken = source(async () => { throw new Error("고장"); }, async () => { throw new Error("고장"); });

/** 가짜 출처 서버. 부른 주소를 모아 돌려준다. */
function fakeServer(answer: (url: URL) => unknown, status = 200) {
  const calls: { url: URL; headers: Headers }[] = [];
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    calls.push({ url, headers: new Headers(init?.headers) });
    return Response.json(answer(url), { status });
  });
  return calls;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("카카오", () => {
  const doc = {
    title: "제목", contents: "", url: "", isbn: `0306406152 ${ISBN}`, authors: ["가", "나"], translators: ["다"],
    publisher: "출판사", datetime: "2014-11-17T00:00:00.000+09:00", price: 1, sale_price: 1,
    thumbnail: "http://search1.kakaocdn.net/x.jpg", status: "정상판매",
  };
  it("문서의 요청 규격대로 묻고 필요한 값만 읽는다", async () => {
    const calls = fakeServer(() => ({ meta: { total_count: 60, pageable_count: 60, is_end: false }, documents: [doc, doc, { ...doc, isbn: "", thumbnail: "" }] }));
    const result = await lookup("데미안", pickSource({ KAKAO_REST_API_KEY: "k" }), 2);
    expect(calls[0].url.origin + calls[0].url.pathname).toBe("https://dapi.kakao.com/v3/search/book");
    expect(Object.fromEntries(calls[0].url.searchParams)).toEqual({ query: "데미안", size: "30", page: "2" });
    expect(calls[0].headers.get("authorization")).toBe("KakaoAK k");
    expect(result).toMatchObject({ sample: false, more: true });
    expect(result.books).toEqual([
      { isbn: ISBN, title: "제목", author: "가, 나", publisher: "출판사", pages: null, color: null, year: 2014, thumbnail: "https://search1.kakaocdn.net/x.jpg" },
      expect.objectContaining({ isbn: null, thumbnail: null }),
    ]);
  });
  it("바코드는 ISBN 칸에서만 찾는다", async () => {
    const calls = fakeServer(() => ({ meta: { is_end: true }, documents: [] }));
    expect((await lookup(ISBN, pickSource({ KAKAO_REST_API_KEY: "k" }))).books).toEqual([]);
    expect(Object.fromEntries(calls[0].url.searchParams)).toEqual({ query: ISBN, target: "isbn" });
  });
});

describe("국립중앙도서관", () => {
  it("제목과 저자로 따로 묻고 같은 책은 하나로 합친다", async () => {
    const docs = [{ TITLE: "제목", VOL: "2", AUTHOR: "지은이: 이상", EA_ISBN: ISBN, PUBLISHER: "출판사", PAGE: "200 p", PUBLISH_PREDATE: "20190102" }];
    const calls = fakeServer(() => ({ TOTAL_COUNT: "31", docs }));
    const result = await lookup("이상", pickSource({ NL_API_KEY: "n" }));
    expect(calls.map((c) => [c.url.searchParams.get("title"), c.url.searchParams.get("author")])).toEqual([["이상", null], [null, "이상"]]);
    expect(result).toEqual({
      sample: false,
      more: true,
      books: [{ isbn: ISBN, title: "제목 2", author: "이상", publisher: "출판사", pages: 200, color: null, year: 2019, thumbnail: null }],
    });
  });
  it("200으로 온 오류를 결과 없음으로 넘기지 않는다", async () => {
    fakeServer(() => ({ RESULT: "ERROR", ERR_CODE: "011" }));
    await expect(lookup("이상", pickSource({ NL_API_KEY: "n" }))).rejects.toThrow();
  });
  it("쪽수와 저자 표기를 정리한다", () => {
    expect(["312 p.", "xii, 312쪽", "312", "전 2책", "", null].map(readPages)).toEqual([312, 312, 312, null, null, null]);
    expect(["지은이: 헤르만 헤세 ; 옮긴이: 아무개", "윤동주 지음", "이상"].map(readAuthor)).toEqual(["헤르만 헤세", "윤동주", "이상"]);
  });
});

describe("출처 고르기", () => {
  it("키가 없거나 비어 있으면 예시를 쓴다", () => {
    expect(pickSource({})).toBe(sampleSource);
    expect(pickSource({ NL_API_KEY: "", KAKAO_REST_API_KEY: "" })).toBe(sampleSource);
  });
  it("검색은 카카오, 번호는 국립중앙도서관이 먼저다", async () => {
    const both = combine(gives("카카오"), gives("도서관"));
    expect(await both.search("가", 1)).toMatchObject({ books: [{ title: "카카오" }], more: true });
    expect(await both.find(ISBN)).toMatchObject({ title: "도서관" });
  });
  it("한쪽이 고장 나거나 못 찾으면 다른 쪽에 묻는다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await combine(broken, gives("도서관")).search("가", 1)).toMatchObject({ books: [{ title: "도서관" }], more: false });
    expect(await combine(gives(), gives("도서관")).search("가", 1)).toMatchObject({ books: [{ title: "도서관" }] });
    expect(await combine(gives("카카오"), broken).find(ISBN)).toMatchObject({ title: "카카오" });
    expect(await combine(gives(), broken).find(ISBN)).toBeNull();
    await expect(combine(broken, broken).search("가", 1)).rejects.toThrow("고장");
  });
});

describe("/api/books", () => {
  const ask = (query: string, origin?: string) =>
    GET(new NextRequest(`http://localhost/api/books?${query}`, { headers: origin ? { origin } : {} }));
  it("우리 책장 주소에만 답을 읽게 한다", async () => {
    vi.stubEnv("KAKAO_REST_API_KEY", "");
    vi.stubEnv("NL_API_KEY", "");
    const ours = await ask("q=헤세", "https://oyueo-mm.github.io");
    expect(ours.headers.get("access-control-allow-origin")).toBe("https://oyueo-mm.github.io");
    expect((await ours.json()).books.length).toBeGreaterThan(0);
    expect((await ask("q=헤세", "https://example.com")).headers.has("access-control-allow-origin")).toBe(false);
  });
  it("잘못된 요청은 출처까지 가지 않는다", async () => {
    const calls = fakeServer(() => ({}));
    vi.stubEnv("KAKAO_REST_API_KEY", "k");
    for (const bad of ["", "q=%20", "q=가&page=0", "q=가&page=51", "q=가&page=x", `q=${"가".repeat(101)}`]) expect((await ask(bad)).status).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it("출처가 고장 나도 키를 답이나 기록에 남기지 않는다", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("KAKAO_REST_API_KEY", "");
    vi.stubEnv("NL_API_KEY", "비밀값");
    fakeServer(() => ({}), 500);
    const res = await ask("q=가");
    expect(res.status).toBe(502);
    expect((await res.text()) + JSON.stringify(log.mock.calls)).not.toContain("비밀값");
  });
});

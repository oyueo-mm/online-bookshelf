import { afterEach, expect, it, vi } from "vitest";
import { lookup } from "./lookup";
import { openSource, rank, readRow, readTitle, spaced } from "./open-source";

const row = (isbn13: string, title: string, author: string, vol: string | null = null) => ({ row: { isbn13, title, author, vol, publisher: "창비" } });
// 2026-12-25에 실제로 받은 값
const boy = row("9788936434120", "소년이 온다 :한강 장편소설 ", "지은이: 한강");

function fake(answer: (where: string) => unknown[] | null, open: Record<string, unknown> | null = {}) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    if (url.host === "openlibrary.org") return open ? Response.json(open) : Promise.reject(new Error("느림"));
    const where = url.searchParams.get("where")!;
    asked.push(where);
    const rows = answer(where);
    return rows ? Response.json({ rows }) : new Response("no", { status: 503 });
  });
  return asked;
}
afterEach(() => vi.unstubAllGlobals());

it("여러 표기의 제목과 저자, 번호를 읽는다", () => {
  expect(readTitle("소년이 온다 :한강 장편소설 ")).toBe("소년이 온다");
  expect(readTitle("해리포터 :혼혈 왕자", "1")).toBe("해리포터: 혼혈 왕자 1");
  expect(readTitle("소년이 온다 1 (큰글자도서)", "1")).toBe("소년이 온다 1 (큰글자도서)");
  expect(readTitle("데미안 신드롬 =Demian syndrome", "2")).toBe("데미안 신드롬 2");
  const author = (raw: string) => readRow(row("9788936434120", "책", raw).row)?.author;
  expect(["지은이: 헤르만 헤세 ;옮긴이: 전영애", "헤르만 헤세 (지은이), 전영애 (옮긴이)", "헤르만 헤세 지음 ;김민정 그림", "헤르만 헤세 [지음]", "지은이: 헤르만 헤세,옮긴이: 박아람"].map(author)).toEqual(Array(5).fill("헤르만 헤세"));
  expect(readRow(row("9.788998244866e+12", "데미안", "").row)?.isbn).toBe("9788998244866");
  // 영상물
  expect(readRow(row("8809263814551", "해리포터와 아즈카반의 죄수", "").row)).toBeNull();
});

it("꼭 맞는 책을 앞에 두고 쪽수를 채우며, 더 보기는 다시 묻지 않는다", async () => {
  const many = Array.from({ length: 40 }, (_, i) => row(String(978893640000 + i), `소년이 온다 이야기 ${i}`, "아무개"));
  const valid = many.map((r) => {
    const sum = [...r.row.isbn13].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0);
    return { row: { ...r.row, isbn13: r.row.isbn13 + ((10 - (sum % 10)) % 10) } };
  });
  const asked = fake(() => [...valid, boy], { "ISBN:9788936434120": { number_of_pages: 215 } });
  const source = openSource();
  const first = await lookup("소년이 온다", source);
  expect(first.books[0]).toMatchObject({ title: "소년이 온다", author: "한강", pages: 215 });
  expect(first).toMatchObject({ sample: false, more: true });
  expect(first.books).toHaveLength(30);
  const before = asked.length;
  const second = await lookup("소년이 온다", source, 2);
  expect(second.books).toHaveLength(11);
  expect(second.more).toBe(false);
  expect(asked).toHaveLength(before);
});

it("저자가 같은 책이 이름만 비슷한 단체보다 앞선다", () => {
  const books = [row("9788994525686", "유적", "한강문화재연구원"), row("9788936434120", "흰", "지은이: 한강")].map((r) => readRow(r.row)!);
  expect(rank(books, "한강")[0].title).toBe("흰");
  const river = readRow(row("9788998441012", "한강", "이형석").row)!;
  const veg = readRow(row("9788936433598", "채식주의자", "한강").row)!;
  expect(rank([river, ...books, veg], "한강").map((b) => b.title)).toEqual(["흰", "채식주의자", "한강", "유적"]);
});

it("띄어쓰기가 달라도 찾는다", async () => {
  fake((where) => (where.includes("소%년%이%온%다") ? [boy, row("9788998441012", "소년 이야기 온 세상 다", "")] : []));
  expect((await lookup("소년이온다", openSource())).books.map((b) => b.title)).toEqual(["소년이 온다"]);
});

it("찾는 말로 조회문을 바꿀 수 없다", async () => {
  const asked = fake(() => []);
  await lookup("a' OR 1=1; --", openSource());
  expect(asked[0]).toContain(`"title"='a_ OR 1_1_ __'`);
  asked.length = 0;
  expect((await lookup("%%'", openSource())).books).toEqual([]);
  expect(asked).toEqual([]);
});

it("쪽수를 못 받아도 책은 찾고, 책을 못 받으면 오류 뒤에 다시 찾을 수 있다", async () => {
  let up = false;
  fake(() => (up ? [boy] : null), null);
  const source = openSource();
  await expect(lookup("소년이 온다", source)).rejects.toThrow("503");
  up = true;
  expect((await lookup("소년이 온다", source)).books[0]).toMatchObject({ title: "소년이 온다", pages: null });
});

it("바코드는 두 번호 표기로 묻고, 없는 책은 Open Library에서 한글 제목일 때만 쓴다", async () => {
  const asked = fake(() => [], { "ISBN:9788936434595": { title: "Ch'aesik chuŭija" }, "ISBN:9788954681179": { title: "밝은 밤", authors: [{ name: "최은영" }], number_of_pages: 343 } });
  expect(await openSource().find("9788936434595")).toBeNull();
  expect(asked[0]).toBe(`"isbn13"='9788936434595' OR "isbn13"='9.788936434595e+12'`);
  expect(await openSource().find("9788954681179")).toMatchObject({ title: "밝은 밤", author: "최은영", pages: 343 });
});

it("100줄이 넘는 제목은 이어 받는다", async () => {
  const offsets: string[] = [];
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    if (url.host === "openlibrary.org") return Response.json({});
    if (!url.searchParams.get("where")!.startsWith('"title"=')) return Response.json({ rows: [] });
    const offset = url.searchParams.get("offset")!;
    offsets.push(offset);
    return Response.json({ rows: offset === "100" ? [boy] : [], num_rows_total: 150 });
  });
  expect((await lookup("소년이 온다", openSource())).books).toHaveLength(1);
  expect(offsets).toEqual(["0", "100"]);
});

it("먼저 온 책을 쪽수보다 먼저 보여 주고, 그만둔 검색은 보여 주지 않는다", async () => {
  fake(() => [boy], { "ISBN:9788936434120": { number_of_pages: 215 } });
  const parts: (number | null)[] = [];
  const done = await lookup("소년이 온다", openSource(), 1, { onPart: (books) => parts.push(books[0].pages) });
  expect(parts[0]).toBeNull();
  expect(done.books[0].pages).toBe(215);
  const stop = new AbortController();
  const none = vi.fn();
  stop.abort();
  await lookup("소년이 온다", openSource(), 1, { signal: stop.signal, onPart: none });
  expect(none).not.toHaveBeenCalled();
});

it("도서관 자료가 멈추면 Open Library에서 찾은 한글 책으로 답하고 빠진 답이 있다고 알린다", async () => {
  const docs = [
    { title: "채식주의자", author_name: ["한강"], isbn: ["8936433598", "9788936433598"], number_of_pages_median: 192 },
    { title: "Chakpyŏl haji annŭnda", isbn: ["9788954682152"] },
    { title: "한강", isbn: ["9780306406157"] },
  ];
  fake(() => null, { docs });
  const source = openSource();
  const result = await lookup("채식주의자", source);
  expect(result.books.map((b) => [b.isbn, b.title, b.pages])).toEqual([["9788936433598", "채식주의자", 192]]);
  expect(result.missed).toBe(true);
  fake(() => [boy], { docs });
  expect((await lookup("채식주의자", source)).missed).toBe(true);
  expect((await lookup("채식주의자", source, 1, { fresh: true })).missed).toBe(false);
});

it("도서관 자료를 기다리는 동안 늦게 온 Open Library 책도 바로 보여 준다", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", (input: string) =>
    new URL(input).pathname === "/search.json"
      ? new Promise((resolve) => setTimeout(() => resolve(Response.json({ docs: [{ title: "빛의 제국", isbn: ["9788954601917"] }] })), 3900))
      : new Promise(() => {}),
  );
  const parts: string[] = [];
  void lookup("김영하", openSource(), 1, { onPart: (books) => parts.push(books[0].title) });
  await vi.advanceTimersByTimeAsync(4300);
  expect(parts).toEqual(["빛의 제국"]);
  vi.useRealTimers();
});

it("띄어쓰기를 한두 군데 넣어 본다", () => {
  expect(spaced("가나다")).toEqual(["가나다", "가 나다", "가 나 다", "가나 다"]);
});

it("하나가 실패하거나 답이 없어도 나머지로 답한다", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    if (url.host === "openlibrary.org") return Response.json({});
    const where = url.searchParams.get("where")!;
    if (where.startsWith('"title"=')) return Response.json({ rows: [boy] });
    if (where.startsWith('"author"=')) return new Response("no", { status: 500 });
    return new Promise(() => {});
  });
  const result = lookup("소년이 온다", openSource());
  await vi.advanceTimersByTimeAsync(3500);
  expect((await result).books).toHaveLength(1);
  vi.useRealTimers();
});

// 국립중앙도서관 ISBN 서지정보. 문서: https://www.nl.go.kr/NL/contents/N31101030500.do
// 인증키가 없어 실제 응답으로는 확인하지 못했다. 목록이 docs에 담기는 것과 저자·쪽수 표기는 추측이다.
import { toIsbn13 } from "../isbn";
import type { BookSource, CatalogBook } from "./types";

const TIMEOUT_MS = 8000;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** "312 p.", "xii, 312쪽", "312"는 312. "전 2책"처럼 쪽수가 아니면 null. */
export function readPages(v: unknown): number | null {
  const s = String(v ?? "").trim();
  const n = Number(/(\d+)\s*(?:p|쪽|면)/i.exec(s)?.[1] ?? (/^\d+$/.test(s) ? s : 0));
  return n > 0 ? n : null;
}

/** "지은이: 헤르만 헤세 ; 옮긴이: 아무개"에서 첫 사람 이름만 남긴다. */
export const readAuthor = (v: unknown) =>
  text(v)
    .split(";")[0]
    .replace(/^[^:]*:\s*/, "")
    .replace(/\s*(지음|저|글|지은이)$/, "")
    .trim();

export function readNlBooks(json: unknown): CatalogBook[] {
  const docs = (json as { docs?: unknown } | null)?.docs;
  if (!Array.isArray(docs)) {
    // 오류도 200으로 올 수 있어, 목록이 없으면 "결과 없음"으로 넘기지 않는다
    throw new Error("국립중앙도서관 응답에 목록이 없음");
  }
  return docs
    .map((d: Record<string, unknown>) => ({
      isbn: toIsbn13(text(d.EA_ISBN)),
      title: [text(d.TITLE), text(d.VOL)].filter(Boolean).join(" "),
      author: readAuthor(d.AUTHOR),
      publisher: text(d.PUBLISHER) || null,
      pages: readPages(d.PAGE),
      color: null,
    }))
    .filter((b) => b.title);
}

export function nlSource(key: string): BookSource {
  const ask = async (params: Record<string, string>) => {
    const query = new URLSearchParams({ cert_key: key, result_style: "json", page_no: "1", page_size: "30", ...params });
    const res = await fetch(`https://www.nl.go.kr/seoji/SearchApi.do?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`국립중앙도서관 응답 ${res.status}`);
    return readNlBooks(await res.json());
  };
  return {
    sample: false,
    async search(query) {
      // 제목과 저자를 한 번에 찾는 변수가 없어 따로 묻고 합친다
      const [byTitle, byAuthor] = await Promise.all([ask({ title: query }), ask({ author: query })]);
      const seen = new Set<string>();
      return [...byTitle, ...byAuthor].filter((b) => {
        const id = b.isbn ?? `${b.title}|${b.author}`;
        return !seen.has(id) && seen.add(id);
      });
    },
    find: async (isbn) => (await ask({ isbn }))[0] ?? null,
  };
}

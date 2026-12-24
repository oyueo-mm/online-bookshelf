// 국립중앙도서관 국가서지 LOD. 인증키 없이 물을 수 있고 쪽수가 있다. 공공누리 제1유형(출처표시)과 CC0 1.0으로 공개되어 저장해도 된다.
// 안내: https://www.data.go.kr/data/15083378/fileData.do , https://lod.nl.go.kr/home/sparql/using.do
// 제목이나 저자가 정확히 같아야 찾는다. 일부만으로 찾는 조회는 수십 초가 걸려 쓰지 않는다.
// 다른 사이트의 화면에서는 답을 읽을 수 없어(CORS) 우리 서버를 거쳐야 한다.
import { toIsbn13 } from "../isbn";
import { distinct } from "./distinct";
import { readAuthor, readPages } from "./nl-source";
import type { BookPage, BookSource, CatalogBook } from "./types";

const ENDPOINT = "https://lod.nl.go.kr/sparql";
const TIMEOUT_MS = 9000;
const SIZE = 30;
export const LOD_CREDIT = "국립중앙도서관 국가서지 LOD";

const PREFIX = `PREFIX dct: <http://purl.org/dc/terms/>
PREFIX dc: <http://purl.org/dc/elements/1.1/>
PREFIX bibo: <http://purl.org/ontology/bibo/>
PREFIX bf: <http://id.loc.gov/ontologies/bibframe/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX nlon: <http://lod.nl.go.kr/ontology/>`;
const KOREAN = "?b bf:language <http://lod.nl.go.kr/language/kor> .";

/** 찾는 말이 따옴표를 닫고 조회문을 바꾸지 못하게 한다. */
const literal = (text: string) => JSON.stringify(text.replace(/[\u0000-\u001f\u007f]/g, " "));

/** 종이책만 새로 나온 순서로 찾는다. 모르는 해("20uu")는 맨 앞에 오지 않게 비운다. */
const bookQuery = (match: string, limit: number, offset = 0) => `${PREFIX}
SELECT ?b (SAMPLE(?t) AS ?title) (SAMPLE(?l) AS ?label) (GROUP_CONCAT(DISTINCT ?i; separator="|") AS ?isbns)
  (GROUP_CONCAT(DISTINCT ?e; separator="|") AS ?extents) (MAX(?p) AS ?publisher) (MAX(?y) AS ?year)
WHERE {
  ${match}
  ?b a nlon:OfflineMaterial ; dct:title ?t ; bibo:isbn ?i .
  OPTIONAL { ?b rdfs:label ?l } OPTIONAL { ?b bf:extent ?e }
  OPTIONAL { ?b dc:publisher ?p } OPTIONAL { ?b nlon:issuedYear ?y FILTER(!CONTAINS(STR(?y), "u")) }
}
GROUP BY ?b ORDER BY DESC(?year) LIMIT ${limit} OFFSET ${offset}`;

type Row = Partial<Record<"title" | "label" | "isbns" | "extents" | "publisher" | "year", { value: string }>>;

export function readLodBooks(json: { results: { bindings: Row[] } }): CatalogBook[] {
  return json.results.bindings.flatMap((row) => {
    const title = row.title?.value.trim();
    if (!title) return [];
    // "데미안 / 지은이: 헤르만 헤세 ; 옮긴이: 전영애"
    const label = row.label?.value ?? "";
    const slash = label.indexOf(" / ", title.length);
    // "9788937448829 (세트)"는 이 책이 아니라 묶음의 번호다
    const codes = (row.isbns?.value ?? "").split("|").filter((code) => !/세트|전\s*\d+\s*권/.test(code));
    return {
      isbn: codes.map((code) => toIsbn13(code.replace(/\(.*$/, ""))).find(Boolean) ?? null,
      title,
      author: slash < 0 ? "" : readAuthor(label.slice(slash + 3)),
      publisher: row.publisher?.value || null,
      pages: (row.extents?.value ?? "").split("|").map(readPages).find(Boolean) ?? null,
      color: null,
      year: /^\d{4}$/.test(row.year?.value ?? "") ? Number(row.year!.value) : null,
      thumbnail: null,
    };
  });
}

async function ask(query: string): Promise<CatalogBook[]> {
  const res = await fetch(`${ENDPOINT}?${new URLSearchParams({ query })}`, {
    headers: { Accept: "application/sparql-results+json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`국립중앙도서관 LOD 응답 ${res.status}`);
  return readLodBooks(await res.json());
}

/** ISBN-13을 옛 책에 적힌 ISBN-10으로 바꾼다. */
export function toIsbn10(isbn13: string): string | null {
  if (!isbn13.startsWith("978")) return null;
  const nine = isbn13.slice(3, 12);
  const check = (11 - ([...nine].reduce((n, d, i) => n + Number(d) * (10 - i), 0) % 11)) % 11;
  return nine + (check === 10 ? "X" : check);
}

export const lodSource: BookSource = {
  sample: false,
  async search(query, page): Promise<BookPage> {
    const offset = (page - 1) * SIZE;
    // 한 권 더 물어 다음 쪽이 있는지 안다
    const [byTitle, byAuthor] = await Promise.all(
      [`?b dct:title ${literal(query)} .`, `?b dc:creator ${literal(query)} .`].map((match) =>
        ask(bookQuery(`${match} ${KOREAN}`, SIZE + 1, offset)),
      ),
    );
    return {
      books: distinct([...byTitle.slice(0, SIZE), ...byAuthor.slice(0, SIZE)]),
      more: byTitle.length > SIZE || byAuthor.length > SIZE,
      credit: LOD_CREDIT,
      exact: true,
    };
  },
  async find(isbn) {
    // 두 번호를 한 번에 물으면(VALUES) 9초를 넘겨서 차례로 묻는다
    for (const code of [isbn, toIsbn10(isbn)]) {
      if (!code) continue;
      const found = await ask(bookQuery(`?b bibo:isbn ${literal(code)} .`, 5));
      // 같은 책이 여러 번 등록되어 있으면 쪽수가 있는 것을 고른다
      const book = found.find((b) => b.pages) ?? found[0];
      // 여러 권이 한 기록에 묶여 있기도 해서, 찍은 번호를 그대로 쓴다
      if (book) return { ...book, isbn };
    }
    return null;
  },
};

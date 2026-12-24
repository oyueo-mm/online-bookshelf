// 책장 데이터와 그 변경. 화면과 저장 방식에 기대지 않는 순수 함수만 둔다.

export type Book = {
  id: string;
  /** ISBN-13 숫자. 직접 적은 책에는 없을 수 있다 */
  isbn: string | null;
  title: string;
  author: string;
  /** 책 정보에 쪽수가 없을 수 있다 */
  pages: number | null;
  /** 대표 색(#rrggbb). 없으면 제목으로 정한다 */
  color: string | null;
  note: string;
  faceOut: boolean;
  own: "owned" | "wish";
  reading: "unread" | "reading" | "read";
  /** 다 읽은 날(YYYY-MM-DD). 모르면 없다. 읽음이 아닐 때는 보여 주지 않는다 */
  readOn?: string | null;
};

export type Section = { id: string; name: string; bookIds: string[] };

export type Shelf = { books: Record<string, Book>; sections: Section[] };

export const NAME_MAX = 20;
export const NOTE_MAX = 80;

/** 책을 sectionId 칸의 index 자리에 놓는다. index는 그 책을 뺀 목록 기준이다. */
export function moveBook(shelf: Shelf, bookId: string, sectionId: string, index: number): Shelf {
  const from = shelf.sections.find((s) => s.bookIds.includes(bookId));
  const to = shelf.sections.find((s) => s.id === sectionId);
  if (!from || !to) return shelf;
  const rest = to.bookIds.filter((id) => id !== bookId);
  const at = Math.max(0, Math.min(index, rest.length));
  if (from === to && from.bookIds.indexOf(bookId) === at) return shelf;
  const next = [...rest.slice(0, at), bookId, ...rest.slice(at)];
  return {
    ...shelf,
    sections: shelf.sections.map((s) => {
      if (s === to) return { ...s, bookIds: next };
      if (s === from) return { ...s, bookIds: s.bookIds.filter((id) => id !== bookId) };
      return s;
    }),
  };
}

export function updateBook(
  shelf: Shelf,
  bookId: string,
  patch: Partial<Pick<Book, "note" | "faceOut" | "readOn" | "title" | "author" | "pages">>,
): Shelf {
  const book = shelf.books[bookId];
  if (!book) return shelf;
  return { ...shelf, books: { ...shelf.books, [bookId]: { ...book, ...patch } } };
}

/** 빈 이름은 무시하고 원래 이름을 지킨다. */
export function renameSection(shelf: Shelf, sectionId: string, name: string): Shelf {
  const clean = name.trim().slice(0, NAME_MAX);
  if (!clean) return shelf;
  return {
    ...shelf,
    sections: shelf.sections.map((s) => (s.id === sectionId ? { ...s, name: clean } : s)),
  };
}

export function addSection(shelf: Shelf, id: string, name: string): Shelf {
  return { ...shelf, sections: [...shelf.sections, { id, name, bookIds: [] }] };
}

/** 책이 있는 칸과 하나 남은 칸은 지우지 않는다. */
export function removeEmptySection(shelf: Shelf, sectionId: string): Shelf {
  if (shelf.sections.length < 2) return shelf;
  return {
    ...shelf,
    sections: shelf.sections.filter((s) => s.id !== sectionId || s.bookIds.length > 0),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function isBook(v: unknown): v is Book {
  return (
    isRecord(v) &&
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    typeof v.author === "string" &&
    (v.pages === null || typeof v.pages === "number") &&
    (v.color === null || (typeof v.color === "string" && /^#[0-9a-f]{6}$/i.test(v.color))) &&
    typeof v.note === "string" &&
    typeof v.faceOut === "boolean"
  );
}

const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** 나중에 생긴 값이 빠진 예전 책장도 버리지 않고 기본값으로 채운다. */
const fillBook = (b: Book): Book => ({
  ...b,
  isbn: typeof b.isbn === "string" ? b.isbn : null,
  own: b.own === "wish" ? "wish" : "owned",
  reading: b.reading === "reading" || b.reading === "read" ? b.reading : "unread",
  ...(b.readOn !== undefined && { readOn: isDay(b.readOn) ? b.readOn : null }),
});

/** 저장된 글자를 책장으로 읽는다. 모양이 다르면 null. */
export function parseShelf(text: string | null): Shelf | null {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    if (!isRecord(v) || !isRecord(v.books) || !Array.isArray(v.sections)) return null;
    const books = v.books;
    if (!Object.values(books).every(isBook)) return null;
    const seen = new Set<string>();
    for (const s of v.sections as unknown[]) {
      if (!isRecord(s) || typeof s.id !== "string" || typeof s.name !== "string") return null;
      if (!Array.isArray(s.bookIds)) return null;
      for (const id of s.bookIds as unknown[]) {
        if (typeof id !== "string" || !Object.hasOwn(books, id) || seen.has(id)) return null;
        seen.add(id);
      }
    }
    const filled = Object.entries(books as Record<string, Book>).map(([id, b]) => [id, fillBook(b)]);
    return { books: Object.fromEntries(filled), sections: v.sections as Section[] };
  } catch {
    return null;
  }
}

/**
 * 온전하지 않은 책장에서 읽을 수 있는 책과 칸을 모두 건진다. 틀린 값만 기본값으로 바꾼다.
 * 건질 것이 없으면 null.
 */
export function rescueShelf(text: string): Shelf | null {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(v)) return null;
  const books: Record<string, Book> = {};
  for (const [id, b] of Object.entries(isRecord(v.books) ? v.books : {})) {
    if (!isRecord(b) || typeof b.title !== "string") continue;
    const fixed = {
      ...b,
      id,
      author: typeof b.author === "string" ? b.author : "",
      pages: Number(b.pages) || null,
      note: typeof b.note === "string" ? b.note : "",
      faceOut: b.faceOut === true,
    };
    books[id] = fillBook((isBook({ ...fixed, color: b.color }) ? fixed : { ...fixed, color: null }) as Book);
  }
  const left = new Set(Object.keys(books));
  const sections = (Array.isArray(v.sections) ? (v.sections as unknown[]) : []).flatMap((s): Section[] => {
    if (!isRecord(s) || typeof s.id !== "string") return [];
    const ids = Array.isArray(s.bookIds) ? (s.bookIds as unknown[]) : [];
    // 두 칸에 적힌 책은 앞 칸에만 둔다
    const bookIds = ids.filter((id): id is string => typeof id === "string" && left.delete(id));
    return [{ id: s.id, name: typeof s.name === "string" ? s.name : "이름 없는 칸", bookIds }];
  });
  // 어느 칸에도 없는 책이 보이지 않는 채로 남지 않게 한다
  if (left.size) sections.push({ id: `rescued-${sections.length}`, name: "되찾은 책", bookIds: [...left] });
  return sections.length ? { books, sections } : null;
}

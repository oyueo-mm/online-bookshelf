import { useRef } from "react";
import { updateBook, type Book } from "@/lib/shelf";
import { changeShelf } from "@/lib/store";

type Fields = Pick<Book, "title" | "author" | "pages">;

export function BookFields({ id, title, author, pages, autoFocus }: Fields & { id: string; autoFocus?: boolean }) {
  return (
    <>
      <label htmlFor={`${id}-title`}>제목</label>
      <input id={`${id}-title`} name="title" className="field" defaultValue={title} maxLength={100} required autoFocus={autoFocus && !title} autoComplete="off" />
      <label htmlFor={`${id}-author`}>저자</label>
      <input id={`${id}-author`} name="author" className="field" defaultValue={author} maxLength={60} autoFocus={autoFocus && title !== ""} autoComplete="off" />
      <label htmlFor={`${id}-pages`}>쪽수 (책등 두께가 돼요)</label>
      <input id={`${id}-pages`} name="pages" type="number" className="field" defaultValue={pages ?? ""} min={1} max={9999} inputMode="numeric" />
    </>
  );
}

/** 제목이 비었으면 null. */
export function readBookFields(form: HTMLFormElement): Fields | null {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name)).trim();
  if (!text("title")) return null;
  return { title: text("title"), author: text("author"), pages: Number(text("pages")) || null };
}

/** 쪽수가 없는 출처에서 담았거나 잘못 적은 책을 고친다. */
export function BookEdit({ book }: { book: Book }) {
  const details = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={details} className="book-edit">
      <summary>책 정보 고치기</summary>
      <form
        // 저장한 값으로 다시 채운다
        key={`${book.title}|${book.author}|${book.pages}`}
        className="write-form"
        onSubmit={(e) => {
          e.preventDefault();
          const fields = readBookFields(e.currentTarget);
          if (!fields) return;
          changeShelf((s) => updateBook(s, book.id, fields));
          details.current?.removeAttribute("open");
        }}
      >
        <BookFields id="edit" title={book.title} author={book.author} pages={book.pages} />
        <button type="submit" className="primary">
          저장
        </button>
      </form>
    </details>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { setStatus } from "@/lib/collect";
import { lookOf } from "@/lib/look";
import { usePhotos } from "@/lib/photos";
import { moveBook, NOTE_MAX, updateBook, type Shelf } from "@/lib/shelf";
import { changeShelf } from "@/lib/store";
import { BookEdit } from "./book-fields";
import { BookPhotos } from "./book-photos";
import { Cover } from "./cover";
import { StatusChoice } from "./status-choice";

type Props = { shelf: Shelf; bookId: string; onClose: () => void; onRemove: () => void };

export function BookDialog({ shelf, bookId, onClose, onRemove }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const photo = usePhotos().get(bookId)?.cover;
  const book = shelf.books[bookId];
  const section = shelf.sections.find((s) => s.bookIds.includes(bookId));
  if (!book || !section) return null;
  const at = section.bookIds.indexOf(bookId);
  const moveTo = (sectionId: string, index: number) =>
    changeShelf((s) => moveBook(s, bookId, sectionId, index));

  return (
    <dialog
      ref={ref}
      className="book-dialog"
      aria-labelledby="book-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="book-panel">
        <button type="button" className="close" aria-label="닫기" autoFocus onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6 18 18M18 6 6 18" />
          </svg>
        </button>
        <div className="book-cover">
          <Cover book={book} look={lookOf(book)} photo={photo} />
        </div>
        <div className="book-info">
          <h2 id="book-title">{book.title}</h2>
          <p className="book-meta">
            {book.author}
            {book.pages ? ` · ${book.pages}쪽` : ""}
          </p>
          <StatusChoice value={book} onChange={(patch) => changeShelf((s) => setStatus(s, [bookId], patch))} />
          <label htmlFor="book-note">한마디</label>
          <textarea
            id="book-note"
            rows={2}
            maxLength={NOTE_MAX}
            placeholder="이 책에 대해 한마디 남겨 보세요"
            value={book.note}
            onChange={(e) => {
              const note = e.target.value;
              changeShelf((s) => updateBook(s, bookId, { note }));
            }}
          />
          <label className="switch">
            <input
              id="book-face"
              type="checkbox"
              role="switch"
              checked={book.faceOut}
              onChange={(e) => {
                const faceOut = e.target.checked;
                changeShelf((s) => updateBook(s, bookId, { faceOut }));
              }}
            />
            표지가 보이게 세우기
          </label>
          <BookPhotos bookId={bookId} />
          <div className="place">
            <label htmlFor="book-section">꽂힌 칸</label>
            <select
              id="book-section"
              value={section.id}
              onChange={(e) => moveTo(e.target.value, Number.MAX_SAFE_INTEGER)}
            >
              {shelf.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button type="button" disabled={at === 0} onClick={() => moveTo(section.id, at - 1)}>
              왼쪽으로
            </button>
            <button
              type="button"
              disabled={at === section.bookIds.length - 1}
              onClick={() => moveTo(section.id, at + 1)}
            >
              오른쪽으로
            </button>
          </div>
          <BookEdit book={book} />
          <button type="button" className="quiet" onClick={onRemove}>
            책장에서 빼기
          </button>
        </div>
      </div>
    </dialog>
  );
}

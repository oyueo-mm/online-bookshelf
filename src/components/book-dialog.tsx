"use client";

import { useEffect, useRef, type TouchEvent } from "react";
import { setStatus, today } from "@/lib/collect";
import { usePhotos } from "@/lib/photos";
import { moveBook, NOTE_MAX, updateBook, type Shelf } from "@/lib/shelf";
import { changeShelf } from "@/lib/store";
import { BookEdit } from "./book-fields";
import { BookPhotos } from "./book-photos";
import { BookStand } from "./book-stand";
import { StatusChoice } from "./status-choice";

type Props = { shelf: Shelf; bookId: string; onOpen: (bookId: string) => void; onClose: () => void; onRemove: () => void };

export function BookDialog({ shelf, bookId, onOpen, onClose, onRemove }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
  }, []);

  const photos = usePhotos().get(bookId);
  const book = shelf.books[bookId];
  const section = shelf.sections.find((s) => s.bookIds.includes(bookId));
  if (!book || !section) return null;
  const at = section.bookIds.indexOf(bookId);
  const all = shelf.sections.flatMap((s) => s.bookIds);
  const near = (by: -1 | 1) => all[all.indexOf(bookId) + by];
  // 휴대폰에서는 책을 옆으로 밀어 넘기고 아래로 내려 닫는다
  const swipe = {
    onTouchStart: (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      touch.current = e.touches.length === 1 && ref.current?.scrollTop === 0 ? { x, y } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const from = touch.current;
      touch.current = null;
      if (!from) return;
      const x = e.changedTouches[0].clientX - from.x;
      const y = e.changedTouches[0].clientY - from.y;
      if (y > 70 && y > Math.abs(x) * 1.5) return ref.current?.close();
      const next = near(x < 0 ? 1 : -1);
      if (next && Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) onOpen(next);
    },
  };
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
        <div className="book-cover" {...swipe}>
          <button type="button" className="turn-page" aria-label="앞 책 보기" disabled={!near(-1)} onClick={() => onOpen(near(-1))}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <BookStand key={bookId} book={book} photos={photos} />
          <button type="button" className="turn-page" aria-label="다음 책 보기" disabled={!near(1)} onClick={() => onOpen(near(1))}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        <div className="book-info" key={bookId}>
          <h2 id="book-title">{book.title}</h2>
          <p className="book-meta">
            {book.author}
            {book.pages ? ` · ${book.pages}쪽` : ""}
          </p>
          <StatusChoice value={book} onChange={(patch) => changeShelf((s) => setStatus(s, [bookId], patch))} />
          {book.reading === "read" && (
            <label className="read-on">
              다 읽은 날
              <input
                id="book-read-on"
                type="date"
                max={today()}
                value={book.readOn ?? ""}
                onChange={(e) => {
                  const readOn = e.target.value || null;
                  changeShelf((s) => updateBook(s, bookId, { readOn }));
                }}
              />
            </label>
          )}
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
          <details className="book-edit">
            <summary>자리 옮기기</summary>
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
          </details>
          <BookEdit book={book} />
          <button type="button" className="quiet" onClick={onRemove}>
            책장에서 빼기
          </button>
        </div>
      </div>
    </dialog>
  );
}

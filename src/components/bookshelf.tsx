"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { sortByColor } from "@/lib/arrange";
import { lookOf } from "@/lib/look";
import { usePhotos, type BookPhotos } from "@/lib/photos";
import { SAMPLE_SHELF } from "@/lib/sample";
import {
  addSection,
  NAME_MAX,
  removeEmptySection,
  renameSection,
  type Book,
  type Section,
  type Shelf,
} from "@/lib/shelf";
import { changeShelf, saveShelf, useShelf } from "@/lib/store";
import { BookDialog } from "./book-dialog";
import { Cover, lookVars, photoVars } from "./cover";
import { useBookDrag } from "./use-book-drag";

/** 표지 사진이 있으면 그 색을 대표 색으로 쓴다. */
const lookWith = (book: Book, photos?: BookPhotos) =>
  lookOf({ ...book, color: photos?.cover?.color ?? book.color });

function BookFace({ book, photos }: { book: Book; photos?: BookPhotos }) {
  const look = lookWith(book, photos);
  if (book.faceOut) return <Cover book={book} look={look} photo={photos?.cover} />;
  if (photos?.spine) {
    const { spine } = photos;
    return (
      <span className="spine" data-photo style={{ ...lookVars(look), ...photoVars(spine, 0.06, 0.5) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={spine.url} alt="" draggable={false} />
      </span>
    );
  }
  return (
    <span className="spine" data-style={look.style} style={lookVars(look)}>
      <span className="spine-title">
        {look.lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
      <span className="spine-author">{look.author}</span>
    </span>
  );
}

function SectionName({ section }: { section: Section }) {
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <h2>
        <button type="button" className="name" onClick={() => setEditing(true)} aria-label={`${section.name}, 칸 이름 바꾸기`}>
          {section.name}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 20h4L19 9l-4-4L4 16ZM13 7l4 4" />
          </svg>
        </button>
      </h2>
    );
  }
  return (
    <input
      id={`name-${section.id}`}
      className="name-input"
      aria-label="칸 이름"
      defaultValue={section.name}
      maxLength={NAME_MAX}
      autoFocus
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        // 한글을 조합하는 중의 Enter는 글자 확정이다
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          e.currentTarget.value = section.name;
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        const name = e.target.value;
        changeShelf((s) => renameSection(s, section.id, name));
        setEditing(false);
      }}
    />
  );
}

/** 순서가 바뀐 책이 새 자리로 미끄러지게 한다. */
function useSlide(shelf: Shelf, active: boolean) {
  const root = useRef<HTMLDivElement>(null);
  const spots = useRef(new Map<string, { list: string; x: number; y: number }>());
  useLayoutEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next: typeof spots.current = new Map();
    root.current?.querySelectorAll<HTMLElement>("[data-book]").forEach((el) => {
      const list = el.closest<HTMLElement>("[data-section]")!.dataset.section!;
      const now = { list, x: el.offsetLeft, y: el.offsetTop };
      const old = spots.current.get(el.dataset.book!);
      next.set(el.dataset.book!, now);
      if (!active || still || !old || old.list !== list) return;
      if (old.x === now.x && old.y === now.y) return;
      el.animate(
        [{ transform: `translate(${old.x - now.x}px, ${old.y - now.y}px)` }, { transform: "none" }],
        { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    });
    spots.current = next;
  }, [shelf, active]);
  return root;
}

export function Bookshelf() {
  const saved = useShelf();
  const { shelf, dragging, onPointerDown } = useBookDrag(saved);
  const [open, setOpen] = useState<string | null>(null);
  const [undo, setUndo] = useState<Shelf | null>(null);
  const photos = usePhotos();
  const [sorted, setSorted] = useState<{ before: Shelf; after: Shelf } | null>(null);
  useEffect(() => {
    if (!sorted) return;
    const timer = setTimeout(() => setSorted(null), 8000);
    return () => clearTimeout(timer);
  }, [sorted]);
  // 정리한 뒤에 다른 것을 바꿨으면 되돌리기가 그 변경까지 지우므로 권하지 않는다
  const canUnsort = sorted?.after === saved;
  const root = useSlide(shelf, dragging !== null || canUnsort);
  const total = shelf.sections.reduce((n, s) => n + s.bookIds.length, 0);

  return (
    <main className="room">
      <header className="room-head">
        <h1>내 책장</h1>
        <p>{total}권</p>
      </header>

      <div ref={root} className="bookcase" data-dragging={dragging !== null || undefined}>
        {shelf.sections.map((section) => (
          <section key={section.id} aria-label={section.name}>
            <div className="section-head">
              <SectionName section={section} />
              {section.bookIds.length === 0 && shelf.sections.length > 1 && !dragging ? (
                <button type="button" className="quiet" onClick={() => changeShelf((s) => removeEmptySection(s, section.id))}>
                  빈 칸 치우기
                </button>
              ) : (
                <span className="section-tools">
                  {section.bookIds.length > 1 && (
                    <button
                      type="button"
                      className="quiet"
                      aria-label={`${section.name}, 색깔순으로 정리`}
                      onClick={() => {
                        const after = sortByColor(saved, section.id, (id) => {
                          const mine = photos.get(id);
                          return mine?.spine?.color ?? lookWith(saved.books[id], mine).color;
                        });
                        saveShelf(after);
                        setSorted({ before: saved, after });
                      }}
                    >
                      색깔순
                    </button>
                  )}
                  {section.bookIds.length}권
                </span>
              )}
            </div>
            <ul className="row" data-section={section.id}>
              {section.bookIds.map((id) => {
                const book = shelf.books[id];
                return (
                  <li key={id} data-book={id} data-held={dragging === id || undefined}>
                    <button
                      type="button"
                      className="book"
                      aria-label={`${book.title}, ${book.author}`}
                      onPointerDown={(e) => onPointerDown(e, id)}
                      onContextMenu={(e) => e.preventDefault()}
                      onDragStart={(e) => e.preventDefault()}
                      onClick={() => setOpen(id)}
                    >
                      <BookFace book={book} photos={photos.get(id)} />
                    </button>
                  </li>
                );
              })}
              {section.bookIds.length === 0 && <li className="empty">책을 이 칸으로 옮겨 보세요</li>}
            </ul>
          </section>
        ))}
        <button
          type="button"
          className="add-section"
          onClick={() => changeShelf((s) => addSection(s, crypto.randomUUID(), "새 칸"))}
        >
          칸 추가
        </button>
      </div>

      <footer className="room-foot">
        <p>책을 꾹 눌러 끌면 자리를 옮길 수 있어요. 지금 꽂힌 책은 예시이고 쪽수와 한마디는 임의로 넣었어요.</p>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setUndo(undo ? null : saved);
            saveShelf(undo ?? SAMPLE_SHELF);
          }}
        >
          {undo ? "방금 책장으로 되돌리기" : "처음 예시로 돌리기"}
        </button>
      </footer>

      {canUnsort && (
        <div className="sort-toast" role="status">
          색깔순으로 정리했어요
          <button
            type="button"
            onClick={() => {
              saveShelf(sorted.before);
              setSorted(null);
            }}
          >
            되돌리기
          </button>
        </div>
      )}

      {open && <BookDialog key={open} shelf={saved} bookId={open} onClose={() => setOpen(null)} />}
    </main>
  );
}

"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { moveSection, ORDERS, sortSection } from "@/lib/arrange";
import { moveBooks, readThisYear, removeBooks, removeSample, setStatus, tally } from "@/lib/collect";
import { changeRoom, propOf, useRoom, type Room } from "@/lib/room";
import { findMine, type View } from "@/lib/find";
import { useArt } from "@/lib/use-art";
import { removePhoto, replacePhotos, usePhotos, type PhotoRecord } from "@/lib/photos";
import { SAMPLE_SHELF } from "@/lib/sample";
import {
  addSection,
  type Book,
  NAME_MAX,
  removeEmptySection,
  renameSection,
  type Section,
  type Shelf,
} from "@/lib/shelf";
import { changeShelf, latestShelf, saveShelf, useKept, useShelf } from "@/lib/store";
import { AddBooks } from "./add-books";
import { BackupDialog } from "./backup-dialog";
import { BookDialog } from "./book-dialog";
import { BookFace, lookWith } from "./book-face";
import { BookTip } from "./book-tip";
import { FindBar } from "./find-bar";
import { ImageDialog } from "./image-dialog";
import { InstallButton } from "./install-button";
import { RoomDialog } from "./room-dialog";
import { SelectBar } from "./select-bar";
import { ShelfProp } from "./shelf-prop";
import { statusText } from "./status-choice";
import { TidyMenu } from "./tidy-menu";
import { useBookDrag } from "./use-book-drag";
import { YearDialog } from "./year-dialog";

/** 갓 만든 칸(fresh)은 바로 이름을 적을 수 있게 연다. */
function SectionName({ section, fresh }: { section: Section; fresh: boolean }) {
  const [editing, setEditing] = useState(fresh);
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

/** photos는 백업을 불러오기 전의 사진. 있으면 되돌릴 때 사진도 함께 되돌린다. */
type Notice = { text: string; before: Shelf; after: Shelf; gone: string[]; photos?: PhotoRecord[]; room?: Room };

/** 되돌릴 수 없게 된 뒤에야 뺀 책의 사진을 지운다. */
function dropPhotos({ gone }: Notice) {
  const { books } = latestShelf();
  for (const id of gone) {
    if (Object.hasOwn(books, id)) continue;
    void removePhoto(id, "cover");
    void removePhoto(id, "spine");
  }
}

/** 담기 화면을 닫으면 그동안 담은 책으로 가서 위에서 내려 꽂히는 모습을 보여 준다. */
function useArrive(root: RefObject<HTMLDivElement | null>, adding: boolean) {
  const before = useRef<Set<string> | null>(null);
  useLayoutEffect(() => {
    const books = [...(root.current?.querySelectorAll<HTMLElement>("[data-book]") ?? [])];
    if (adding) {
      before.current = new Set(books.map((el) => el.dataset.book!));
      return;
    }
    const old = before.current;
    before.current = null;
    const fresh = old ? books.filter((el) => !old.has(el.dataset.book!)) : [];
    if (!fresh.length) return;
    fresh[0].scrollIntoView({ block: "center" });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    fresh.forEach((el, i) =>
      el.animate(
        [{ transform: "translateY(-46px)", opacity: 0 }, { transform: "none", opacity: 1 }],
        { duration: 320, delay: Math.min(i, 12) * 70, easing: "cubic-bezier(.3,1.3,.5,1)", fill: "backwards" },
      ),
    );
  }, [root, adding]);
}

export function Bookshelf() {
  const saved = useShelf();
  const kept = useKept();
  useEffect(() => {
    if (kept) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [kept]);
  const [open, setOpen] = useState<string | null>(null);
  const photos = usePhotos();
  useArt(saved);
  const room = useRoom();
  const [view, setView] = useState<View | null>(null);
  const [query, setQuery] = useState("");
  const found = findMine(saved, view, query);
  const [freshSection, setFreshSection] = useState<string | null>(null);
  const showAll = () => {
    setView(null);
    setQuery("");
  };
  // 방금 담은 책이 찾기에 가려지지 않게 한다
  const openAdd = () => {
    showAll();
    setAdding(true);
  };
  // 그림은 화면에 있는 책을 옮겨 그리므로 모두 보이게 한 뒤 연다
  const openPicture = () => {
    showAll();
    setPicturing(true);
  };
  const [picturing, setPicturing] = useState(false);
  const [piling, setPiling] = useState(false);
  const [styling, setStyling] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const [adding, setAdding] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      dropPhotos(notice);
      setNotice(null);
    }, notice.photos ? 30_000 : 8000);
    return () => clearTimeout(timer);
  }, [notice]);
  // 그 뒤에 다른 것을 바꿨으면 되돌리기가 그 변경까지 지우므로 권하지 않는다
  const canUndo = notice?.after === saved;
  /** 책장을 바꾸고 잠시 되돌릴 수 있게 한다. */
  const apply = (text: string, change: (shelf: Shelf) => Shelf, gone: string[] = []) => {
    const before = latestShelf();
    const after = change(before);
    if (after === before) return;
    if (notice) dropPhotos(notice);
    saveShelf(after);
    setNotice({ text, before, after, gone });
  };

  // 누르려다 살짝 끌린 책도 바로 제자리로 돌릴 수 있게 한다
  const { shelf, dragging, onPointerDown } = useBookDrag(saved, (id, change) => apply(`‘${saved.books[id].title}’ 옮겼어요`, change));

  const openBackup = () => {
    // 뺀 책의 사진을 먼저 정리해, 곧 불러올 사진을 뒤늦게 지우는 일이 없게 한다
    if (notice) dropPhotos(notice);
    setNotice(null);
    setBackingUp(true);
  };
  /** 사진과 책장을 함께 바꾼다. 하나라도 저장하지 못하면 둘 다 원래대로 둔다. */
  const swap = async (next: Shelf, nextPhotos: PhotoRecord[]) => {
    const before = latestShelf();
    // 사진은 하나라도 못 넣으면 그대로 남으므로, 책장을 먼저 바꿔 보고 사진이 안 되면 책장만 되돌린다
    if (saveShelf(next) && (await replacePhotos(nextPhotos))) return true;
    saveShelf(before);
    return false;
  };

  /** 사진까지 반영해 지금 눈에 보이는 생김새 */
  const seenLook = (book: Book) => {
    const mine = photos.get(book.id);
    const look = lookWith(book, mine);
    return { ...look, color: mine?.spine?.color ?? look.color, width: mine?.spine ? look.height * mine.spine.ratio : look.width };
  };
  const root = useSlide(shelf, dragging !== null || canUndo);
  useArrive(root, adding);
  const count = tally(shelf);
  const thisYear = readThisYear(shelf);
  const readText = thisYear > 0 ? `올해 ${thisYear}권 읽음` : count.read > 0 ? `${count.read}권 읽음` : "";
  const summary = [`${count.owned}권`, readText].filter(Boolean).join(" · ");
  const samples = Object.keys(saved.books).filter((id) => Object.hasOwn(SAMPLE_SHELF.books, id));
  const onlySamples = samples.length > 0 && samples.length === Object.keys(saved.books).length;
  const clearSamples = () =>
    apply("예시 책을 모두 뺐어요", (s) => removeSample(s, SAMPLE_SHELF, crypto.randomUUID()), samples);
  // 고르는 사이에 다른 탭에서 사라진 책은 뺀다
  const chosen = [...(picked ?? [])].filter((id) => saved.books[id]);
  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(chosen);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    setPicked(next);
  };
  const remove = (ids: string[]) =>
    apply(ids.length > 1 ? `${ids.length}권을 뺐어요` : `‘${saved.books[ids[0]].title}’ 뺐어요`, (s) => removeBooks(s, ids), ids);

  return (
    <main className="room" data-wood={room.wood}>
      <header className="room-head">
        <div className="head-name">
          <h1>{room.name}</h1>
          <p>
            {count.owned}권
            {readText && (
              <button type="button" className="to-year" onClick={() => setPiling(true)}>
                {readText}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m9.5 6 6 6-6 6" />
                </svg>
              </button>
            )}
          </p>
        </div>
        {!picked && (
          <div className="head-tools">
            {count.owned + count.wish > 0 && (
              <button type="button" className="chip icon-chip" aria-label="이미지로 저장" onClick={openPicture}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" />
                </svg>
                <span>이미지로 저장</span>
              </button>
            )}
            <button type="button" className="chip" onClick={() => setStyling(true)}>
              꾸미기
            </button>
            {count.owned + count.wish > 0 && (
              <button type="button" className="chip" aria-label="여러 권 선택" onClick={() => setPicked(new Set())}>
                선택
              </button>
            )}
            <button type="button" className="primary head-add" onClick={openAdd}>
              책 담기
            </button>
          </div>
        )}
      </header>
      {/* 한눈에 보이는 몇 권일 때는 찾을 일이 없다. 찾던 중이면 줄어도 남겨 둔다 */}
      {(count.owned + count.wish >= 6 || found !== null) && (
        <FindBar shelf={saved} view={view} query={query} found={found?.size ?? null} onView={setView} onQuery={setQuery} />
      )}

      {samples.length > 0 && !picked && (
        <div className="welcome">
          <p>{onlySamples ? "둘러보기용 예시 책이에요." : `예시 책 ${samples.length}권이 섞여 있어요.`}</p>
          <button
            type="button"
            className={onlySamples ? "primary" : "secondary"}
            onClick={() => {
              clearSamples();
              if (onlySamples) openAdd();
            }}
          >
            {onlySamples ? "내 책으로 시작" : "예시 책 빼기"}
          </button>
        </div>
      )}

      <div
        ref={root}
        className="bookcase"
        data-dragging={dragging !== null || undefined}
        data-finding={found !== null || undefined}
        data-picking={picked !== null || undefined}
      >
        {shelf.sections.map((section, index) => {
          const shown = found ? section.bookIds.filter((id) => found.has(id)) : section.bookIds;
          const allPicked = picked !== null && shown.every((id) => picked.has(id));
          return (
            <section key={section.id} aria-label={section.name} hidden={found !== null && shown.length === 0}>
              <div className="section-head">
                <SectionName section={section} fresh={section.id === freshSection} />
                {section.bookIds.length === 0 && shelf.sections.length > 1 && !dragging ? (
                  <button type="button" className="quiet" onClick={() => changeShelf((s) => removeEmptySection(s, section.id))}>
                    빈 칸 치우기
                  </button>
                ) : picked && shown.length > 0 ? (
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`${section.name}, 모두 ${allPicked ? "선택 풀기" : "선택"}`}
                    onClick={() => toggle(shown, !allPicked)}
                  >
                    {allPicked ? "모두 풀기" : "모두 선택"}
                  </button>
                ) : (
                  <span className="section-tools">
                    {shown.length}권
                    <TidyMenu
                      name={section.name}
                      canSort={section.bookIds.length > 1}
                      canUp={index > 0}
                      canDown={index < shelf.sections.length - 1}
                      onSort={(order) => apply(`${ORDERS[order]}으로 정리했어요`, (s) => sortSection(s, section.id, order, seenLook))}
                      onMove={(by) => apply("칸을 옮겼어요", (s) => moveSection(s, section.id, by))}
                    />
                  </span>
                )}
              </div>
              <ul className="row" data-section={section.id}>
                {shown.map((id) => {
                  const book = shelf.books[id];
                  return (
                    <li
                      key={id}
                      data-book={id}
                      data-held={dragging === id || undefined}
                      data-own={book.own}
                      data-reading={book.reading}
                    >
                      <button
                        type="button"
                        className="book"
                        aria-label={[book.title, book.author, statusText(book)].filter(Boolean).join(", ")}
                        data-title={book.title}
                        data-rest={[book.author, statusText(book)].filter(Boolean).join(" · ")}
                        aria-pressed={picked ? picked.has(id) : undefined}
                        onPointerDown={(e) => !picked && !found && onPointerDown(e, id)}
                        onContextMenu={(e) => e.preventDefault()}
                        onDragStart={(e) => e.preventDefault()}
                        onClick={() => (picked ? toggle([id], !picked.has(id)) : setOpen(id))}
                      >
                        <BookFace book={book} photos={photos.get(id)} />
                      </button>
                    </li>
                  );
                })}
                {section.bookIds.length === 0 && <li className="empty">{samples.length + count.owned + count.wish > 0 ? "책을 담거나 이 칸으로 옮겨 보세요" : "첫 책을 담아 보세요"}</li>}
                {room.showProps && !found && (
                  <ShelfProp kind={propOf(room, section.id, index)} room={room} sectionId={section.id} />
                )}
              </ul>
            </section>
          );
        })}
        {found?.size === 0 && (
          <p className="none-found">
            맞는 책이 없어요
            <button type="button" className="quiet" onClick={showAll}>
              모두 보기
            </button>
          </p>
        )}
        {!found && (
          <button
            type="button"
            className="add-section"
            onClick={() => {
              const id = crypto.randomUUID();
              setFreshSection(id);
              changeShelf((s) => addSection(s, id, "새 칸"));
            }}
          >
            칸 추가
          </button>
        )}
      </div>
      <BookTip root={root} off={dragging !== null} />

      <footer className="room-foot">
        <p>
          <span className="by-touch">책을 꾹 눌러 끌면 자리를 옮길 수 있어요.</span>
          <span className="by-mouse">책을 끌면 자리를 옮길 수 있어요.</span>
          {samples.length > 0 && " 처음부터 꽂혀 있던 책은 예시이고 쪽수, 한마디, 상태는 임의로 넣었어요."}
        </p>
        {!picked && (
          <button type="button" className="quiet" onClick={openBackup}>
            책장 백업
          </button>
        )}
        <InstallButton />
      </footer>

      <div className="dock">
        {!kept && (
          <div className="notice" role="alert">
            이 브라우저에 저장하지 못하고 있어요. 닫기 전에 파일로 받아 두세요.
            <button type="button" onClick={openBackup}>
              책장 백업
            </button>
          </div>
        )}
        {canUndo && (
          <div className="notice" role="status">
            {notice.text}
            <button
              type="button"
              onClick={async () => {
                const { before, after, photos: old, room: oldRoom } = notice;
                setNotice(null);
                // 재워 둔 사이에 다른 탭에서 바뀌었으면 그 변경을 지우지 않는다
                if (latestShelf() !== after) return;
                if (!old) saveShelf(before);
                else if (!(await swap(before, old))) setNotice({ text: "되돌리지 못했어요", before, after, gone: [], photos: old, room: oldRoom });
                else if (oldRoom) changeRoom(oldRoom);
              }}
            >
              되돌리기
            </button>
          </div>
        )}
        {picked ? (
          <SelectBar
            books={chosen.map((id) => saved.books[id])}
            sections={saved.sections}
            onStatus={(patch) => apply(`${chosen.length}권을 ‘${statusText(patch)}’으로 바꿨어요`, (s) => setStatus(s, chosen, patch))}
            onMove={(to) =>
              apply(`${chosen.length}권을 ‘${to.name}’ 칸으로 옮겼어요`, (s) => moveBooks(s, chosen, to.id))
            }
            onRemove={() => {
              remove(chosen);
              setPicked(new Set());
            }}
            onDone={() => setPicked(null)}
          />
        ) : (
          <button type="button" className="primary add-books-open" onClick={openAdd}>
            책 담기
          </button>
        )}
      </div>

      {picturing && <ImageDialog shelf={saved} title={room.name} subtitle={summary} onClose={() => setPicturing(false)} />}
      {piling && <YearDialog shelf={saved} photos={photos} name={room.name} onClose={() => setPiling(false)} />}
      {styling && <RoomDialog room={room} onClose={() => setStyling(false)} />}
      {backingUp && (
        <BackupDialog
          shelf={saved}
          room={room}
          onClose={() => setBackingUp(false)}
          onRestore={async (next, before) => {
            if (!(await swap(next.shelf, next.photos))) return false;
            if (next.room) changeRoom(next.room);
            setNotice({ text: "백업을 불러왔어요", before: saved, after: next.shelf, gone: [], photos: before, room });
            return true;
          }}
        />
      )}
      {adding && <AddBooks shelf={saved} onClose={() => setAdding(false)} />}
      {open && saved.books[open] && (
        <BookDialog
          shelf={saved}
          bookId={open}
          within={found}
          onOpen={setOpen}
          onClose={() => setOpen(null)}
          onRemove={() => {
            setOpen(null);
            remove([open]);
          }}
        />
      )}
    </main>
  );
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { findBooks } from "@/lib/catalog/client";
import { QUERY_MAX, type CatalogBook } from "@/lib/catalog/types";
import { collect, DEFAULT_STATUS, findOnShelf, OWN, READING, removeBooks, toBook, type Collected, type Status } from "@/lib/collect";
import { toIsbn13 } from "@/lib/isbn";
import { lookOf } from "@/lib/look";
import type { Shelf } from "@/lib/shelf";
import { changeShelf } from "@/lib/store";
import { BookFace } from "./book-face";
import { Cover } from "./cover";
import { Scanner } from "./scanner";

const PAUSE_MS = 250;
type Draft = { isbn: string | null; title: string };
type Scan = { isbn: string; state: "looking" | "missing" | "error" | Collected["result"]; title?: string };

const SCAN_TEXT: Record<Scan["state"], string> = {
  looking: "찾는 중",
  missing: "책 정보를 찾지 못했어요",
  error: "지금은 책 정보를 가져올 수 없어요",
  added: "담았어요",
  bought: "찜한 책을 소장으로 바꿨어요",
  already: "이미 책장에 있어요",
};

export function AddBooks({ shelf, onClose }: { shelf: Shelf; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const tray = useRef<HTMLUListElement>(null);
  const [mode, setMode] = useState<"search" | "scan">("search");
  const [sectionId, setSectionId] = useState(shelf.sections[0].id);
  const [status, setStatus] = useState<Status>(DEFAULT_STATUS);
  const [added, setAdded] = useState<string[]>([]);
  const [scans, setScans] = useState<Scan[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const mine = added.filter((id) => shelf.books[id]);
  useEffect(() => {
    tray.current?.scrollTo({ left: tray.current.scrollWidth, behavior: "smooth" });
  }, [mine.length]);

  function add(entry: CatalogBook): Collected {
    const book = toBook(entry, status, crypto.randomUUID());
    let done: Collected = { result: "already", bookId: "" };
    changeShelf((s) => {
      const [next, result] = collect(s, book, sectionId);
      done = result;
      return next;
    });
    if (done.result === "added") setAdded((ids) => [...ids, done.bookId]);
    return done;
  }

  async function scan(isbn: string) {
    const show = (state: Scan["state"], title?: string) =>
      setScans((list) =>
        list.some((s) => s.isbn === isbn)
          ? list.map((s) => (s.isbn === isbn ? { isbn, state, title } : s))
          : [{ isbn, state, title }, ...list],
      );
    // 다시 비춘 책은 맨 위로 올린다
    setScans((list) => [{ isbn, state: "looking" }, ...list.filter((s) => s.isbn !== isbn)]);
    navigator.vibrate?.(40);
    // 직접 적어 담은 책은 책 정보에 없어도 책장에 있다
    const have = Object.values(shelf.books).find((b) => b.isbn === isbn);
    if (have) return show(add({ ...have, publisher: null }).result, have.title);
    try {
      const { books } = await findBooks(isbn);
      if (books[0]) show(add(books[0]).result, books[0].title);
      else show("missing");
    } catch {
      show("error");
    }
  }

  return (
    <dialog
      ref={ref}
      className="book-dialog add-dialog"
      aria-labelledby="add-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="add-panel">
        <header className="add-head">
          <h2 id="add-title">책 담기</h2>
          <button type="button" className="close" aria-label="닫기" onClick={() => ref.current?.close()}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6 18 18M18 6 6 18" />
            </svg>
          </button>
          <div className="choice" role="group" aria-label="담는 방법">
            <button type="button" aria-pressed={mode === "search"} onClick={() => setMode("search")}>
              검색
            </button>
            <button type="button" aria-pressed={mode === "scan"} onClick={() => setMode("scan")}>
              바코드
            </button>
          </div>
          <div className="add-target">
            <select id="add-section" aria-label="꽂을 칸" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {shelf.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              id="add-own"
              aria-label="소장 여부"
              value={status.own}
              onChange={(e) => setStatus({ ...status, own: e.target.value as Status["own"] })}
            >
              {Object.entries(OWN).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
            <select
              id="add-reading"
              aria-label="읽기 상태"
              value={status.reading}
              onChange={(e) => setStatus({ ...status, reading: e.target.value as Status["reading"] })}
            >
              {Object.entries(READING).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </header>

        <div className="add-body">
          {/* 직접 적는 동안에도 검색어와 결과를 지킨다 */}
          <div hidden={mode !== "search" || draft !== null}>
            <Search
              shelf={shelf}
              mine={mine}
              own={status.own}
              onAdd={add}
              onRemove={(id) => changeShelf((s) => removeBooks(s, [id]))}
              onWrite={(title) => setDraft({ isbn: toIsbn13(title), title: toIsbn13(title) ? "" : title })}
            />
          </div>
          {mode === "scan" && draft === null && (
            <>
              <Scanner note={scans[0] ? `${scans[0].title ?? scans[0].isbn} · ${SCAN_TEXT[scans[0].state]}` : null} onScan={scan} />
              <IsbnForm onSubmit={scan} />
              <ul className="scans" aria-live="polite">
                {scans.map((s) => (
                  <li key={s.isbn} data-state={s.state}>
                    <p>
                      <strong>{s.title ?? s.isbn}</strong>
                      <span>{SCAN_TEXT[s.state]}</span>
                    </p>
                    {s.state === "missing" && (
                      <button type="button" className="secondary" onClick={() => setDraft({ isbn: s.isbn, title: "" })}>
                        직접 적기
                      </button>
                    )}
                    {s.state === "error" && (
                      <button type="button" className="secondary" onClick={() => scan(s.isbn)}>
                        다시 찾기
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {draft && (
            <WriteForm
              draft={draft}
              onCancel={() => setDraft(null)}
              onSubmit={(entry) => {
                const { result } = add(entry);
                if (entry.isbn)
                  setScans((list) => list.map((s) => (s.isbn === entry.isbn ? { ...s, state: result, title: entry.title } : s)));
                setDraft(null);
              }}
            />
          )}
        </div>

        <footer className="add-foot">
          {mine.length > 0 && (
            <ul ref={tray} className="tray" aria-label="이번에 담은 책">
              {mine.map((id) => (
                <li key={id} data-own={shelf.books[id].own}>
                  <span role="img" aria-label={shelf.books[id].title}>
                    <BookFace book={shelf.books[id]} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={mine.length ? "primary" : "secondary"} onClick={() => ref.current?.close()}>
            {mine.length ? `담은 ${mine.length}권 책장에서 보기` : "책장으로 돌아가기"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

type Found = { query: string; sample: boolean; books: CatalogBook[] } | { query: string; failed: true };

function Search({ shelf, mine, own, onAdd, onRemove, onWrite }: {
  shelf: Shelf;
  mine: string[];
  own: Status["own"];
  onAdd: (entry: CatalogBook) => void;
  onRemove: (id: string) => void;
  onWrite: (title: string) => void;
}) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [attempt, setAttempt] = useState(0);
  const query = text.trim();

  useEffect(() => {
    if (!query) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await findBooks(query, stop.signal);
        if (!stop.signal.aborted) setFound({ query, ...result });
      } catch {
        if (!stop.signal.aborted) setFound({ query, failed: true });
      }
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [query, attempt]);

  // 다음 결과가 올 때까지 앞 결과를 그대로 두어 화면이 깜빡이지 않게 한다
  const books = query && found && !("failed" in found) ? found.books : [];
  const settled = query !== "" && found?.query === query;
  return (
    <>
      <input
        id="add-query"
        type="search"
        className="field"
        aria-label="책 찾기"
        placeholder="제목, 저자, ISBN"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={QUERY_MAX}
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        // 검색은 이미 되어 있으니 Enter는 휴대폰 키보드를 내리는 데 쓴다
        onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.currentTarget.blur()}
      />
      <ul className="found">
        {books.map((entry) => {
          const have = findOnShelf(shelf, entry);
          const isMine = have !== null && mine.includes(have.id);
          const canBuy = have?.own === "wish" && own === "owned" && !isMine;
          const preview = toBook(entry, DEFAULT_STATUS, "preview");
          return (
            <li key={entry.isbn ?? `${entry.title}|${entry.author}|${entry.publisher}`}>
              <span aria-hidden="true">
                <Cover book={preview} look={lookOf(preview)} />
              </span>
              <p>
                <strong>{entry.title}</strong>
                <span>{[entry.author, entry.publisher, entry.pages && `${entry.pages}쪽`].filter(Boolean).join(" · ")}</span>
              </p>
              {isMine ? (
                <button type="button" className="secondary" aria-label={`${entry.title} 도로 빼기`} onClick={() => onRemove(have.id)}>
                  담음
                </button>
              ) : have && !canBuy ? (
                <span className="have">{have.own === "wish" ? "찜한 책" : "있는 책"}</span>
              ) : (
                <button
                  type="button"
                  className="primary"
                  aria-label={canBuy ? `찜한 ${entry.title} 소장으로 바꾸기` : `${entry.title} 담기`}
                  onClick={() => onAdd(entry)}
                >
                  {canBuy ? "소장으로" : "담기"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="search-note" role="status">
        {!query && <p>담기를 눌러도 이 화면은 그대로예요. 이어서 찾아 담으세요.</p>}
        {settled && "failed" in found && (
          <>
            <p>지금은 책 정보를 가져올 수 없어요.</p>
            <button type="button" className="secondary" onClick={() => setAttempt((n) => n + 1)}>
              다시 찾기
            </button>
          </>
        )}
        {settled && !("failed" in found) && books.length === 0 && <p>‘{query}’ 검색 결과가 없어요.</p>}
        {settled && !("failed" in found) && found.sample && <p>아직 책 정보를 연결하기 전이라 예시 책 몇십 권에서만 찾아요.</p>}
        {settled && (
          <button type="button" className="secondary" onClick={() => onWrite(query)}>
            찾는 책이 없으면 직접 적기
          </button>
        )}
      </div>
    </>
  );
}

function IsbnForm({ onSubmit }: { onSubmit: (isbn: string) => void }) {
  const [bad, setBad] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const isbn = toIsbn13(String(new FormData(form).get("isbn")));
    setBad(!isbn);
    if (!isbn) return;
    onSubmit(isbn);
    form.reset();
  };
  return (
    <form className="isbn-form" onSubmit={submit}>
      <input
        id="scan-isbn"
        name="isbn"
        className="field"
        aria-label="바코드 아래 ISBN 숫자"
        aria-invalid={bad}
        aria-describedby={bad ? "scan-isbn-bad" : undefined}
        placeholder="바코드 아래 숫자로 담기"
        inputMode="numeric"
        autoComplete="off"
      />
      <button type="submit" className="secondary">
        담기
      </button>
      {bad && (
        <p id="scan-isbn-bad" role="alert">
          978이나 979로 시작하는 13자리 숫자인지 확인해 주세요.
        </p>
      )}
    </form>
  );
}

function WriteForm({ draft, onSubmit, onCancel }: {
  draft: Draft;
  onSubmit: (entry: CatalogBook) => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="write-form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const text = (name: string) => String(data.get(name)).trim();
        if (!text("title")) return;
        onSubmit({
          isbn: draft.isbn,
          title: text("title"),
          author: text("author"),
          publisher: null,
          pages: Number(text("pages")) || null,
          color: null,
        });
      }}
    >
      {draft.isbn && <p>ISBN {draft.isbn}</p>}
      <label htmlFor="write-title">제목</label>
      <input id="write-title" name="title" className="field" defaultValue={draft.title} maxLength={100} required autoFocus autoComplete="off" />
      <label htmlFor="write-author">저자</label>
      <input id="write-author" name="author" className="field" maxLength={60} autoComplete="off" />
      <label htmlFor="write-pages">쪽수 (책등 두께가 돼요)</label>
      <input id="write-pages" name="pages" type="number" className="field" min={1} max={9999} inputMode="numeric" />
      <div className="write-actions">
        <button type="button" className="secondary" onClick={onCancel}>
          취소
        </button>
        <button type="submit" className="primary">
          담기
        </button>
      </div>
    </form>
  );
}

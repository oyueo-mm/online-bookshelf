"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { isBlank, storeCover } from "@/lib/art";
import { findBooks } from "@/lib/catalog/client";
import { entryKey } from "@/lib/catalog/distinct";
import { QUERY_MAX, type CatalogBook, type CatalogResult } from "@/lib/catalog/types";
import {
  collect,
  DEFAULT_STATUS,
  findOnShelf,
  LIST_MAX,
  OWN,
  parseList,
  READING,
  removeBooks,
  restOfList,
  toBook,
  type Collected,
  type Entry,
  type Status,
} from "@/lib/collect";
import { toIsbn13 } from "@/lib/isbn";
import { lookOf } from "@/lib/look";
import type { Shelf } from "@/lib/shelf";
import { changeShelf } from "@/lib/store";
import { BookFace } from "./book-face";
import { BookFields, readBookFields } from "./book-fields";
import { Cover } from "./cover";
import { Scanner } from "./scanner";

const PAUSE_MS = 250;
type Draft = { isbn: string | null; title: string };
type Scan = { isbn: string; state: "looking" | "missing" | "error" | Collected["result"]; title?: string; bookId?: string };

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
    // 창이 열리면 브라우저가 첫 단추를 고르므로 그 뒤에 찾기 칸으로 옮긴다
    dialog?.querySelector<HTMLElement>("#add-query")?.focus();
    return () => dialog?.close();
  }, []);
  const mine = added.filter((id) => shelf.books[id]);
  useEffect(() => {
    tray.current?.scrollTo({ left: tray.current.scrollWidth, behavior: "smooth" });
  }, [mine.length]);

  function addAll(entries: Entry[]): Collected[] {
    const books = entries.map((entry) => toBook(entry, status, crypto.randomUUID()));
    const done: Collected[] = [];
    changeShelf((s) =>
      books.reduce((now, book) => {
        const [next, result] = collect(now, book, sectionId);
        done.push(result);
        return next;
      }, s),
    );
    setAdded((ids) => [...ids, ...done.filter((d) => d.result === "added").map((d) => d.bookId)]);
    return done;
  }
  const add = (entry: Entry) => addAll([entry])[0];

  async function scan(isbn: string) {
    const show = (state: Scan["state"], title?: string, bookId?: string) =>
      setScans((list) => list.map((s) => (s.isbn === isbn ? { isbn, state, title, bookId } : s)));
    const put = (entry: Entry) => {
      const { result, bookId } = add(entry);
      show(result, entry.title, bookId);
    };
    // 다시 비춘 책은 맨 위로 올린다
    setScans((list) => [{ isbn, state: "looking" }, ...list.filter((s) => s.isbn !== isbn)]);
    navigator.vibrate?.(40);
    // 직접 적어 담은 책은 책 정보에 없어도 책장에 있다
    const have = Object.values(shelf.books).find((b) => b.isbn === isbn);
    if (have) return put(have);
    try {
      const { books } = await findBooks(isbn);
      if (books[0]) put(books[0]);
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
                    {s.state === "added" && s.bookId && shelf.books[s.bookId] && (
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`${s.title} 도로 빼기`}
                        onClick={() => {
                          changeShelf((now) => removeBooks(now, [s.bookId!]));
                          setScans((list) => list.filter((other) => other !== s));
                        }}
                      >
                        빼기
                      </button>
                    )}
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
              onClose={() => setDraft(null)}
              onList={addAll}
              onSubmit={(entry) => {
                const { result, bookId } = add(entry);
                if (entry.isbn)
                  setScans((list) =>
                    list.map((s) => (s.isbn === entry.isbn ? { isbn: s.isbn, state: result, title: entry.title, bookId } : s)),
                  );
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

type Found = ({ query: string; page: number } & CatalogResult) | { query: string; failed: true };

/** 검색 결과의 표지. 받은 그림은 저장하지 않고, 없거나 안 열리면 직접 그린 표지를 보여 준다. */
/** 서점에 표지가 없는 책이면 한 가지 색 그림이 온다. */
function looksBlank(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 12;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, 12, 12);
  return isBlank(context.getImageData(0, 0, 12, 12).data);
}

function FoundCover({ entry }: { entry: CatalogBook }) {
  const [broken, setBroken] = useState(false);
  const src = entry.thumbnail ?? (entry.isbn && storeCover(entry.isbn, 200));
  if (src && !broken) {
    return (
      // 외부 그림을 우리 서버에 저장하지 않으려고 next/image를 쓰지 않는다
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        loading="lazy"
        crossOrigin={entry.thumbnail ? undefined : "anonymous"}
        referrerPolicy="no-referrer"
        onLoad={(e) => !entry.thumbnail && looksBlank(e.currentTarget) && setBroken(true)}
        onError={() => setBroken(true)}
      />
    );
  }
  const book = toBook(entry, DEFAULT_STATUS, "preview");
  return <Cover book={book} look={lookOf(book)} />;
}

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
  const [loadingMore, setLoadingMore] = useState(false);
  const query = text.trim();

  useEffect(() => {
    if (!query) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await findBooks(query, 1, stop.signal);
        if (!stop.signal.aborted) setFound({ query, page: 1, ...result });
      } catch {
        if (!stop.signal.aborted) setFound({ query, failed: true });
      }
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [query, attempt]);

  async function loadMore(from: Extract<Found, CatalogResult>) {
    setLoadingMore(true);
    try {
      const next = await findBooks(from.query, from.page + 1);
      const had = new Set(from.books.map(entryKey));
      const books = [...from.books, ...next.books.filter((b) => !had.has(entryKey(b)))];
      // 기다리는 사이에 검색어가 바뀌었으면 버린다
      setFound((now) => (now === from ? { ...from, page: from.page + 1, books, more: next.more } : now));
    } catch {
      // 단추가 그대로 남아 다시 누를 수 있다
    } finally {
      setLoadingMore(false);
    }
  }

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
        value={text}
        onChange={(e) => setText(e.target.value)}
        // 검색은 이미 되어 있으니 Enter는 휴대폰 키보드를 내리는 데 쓴다
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") e.currentTarget.blur();
          // 검색 칸의 Esc는 글자만 지우므로, 한 번에 닫히게 한다
          if (e.key === "Escape") {
            e.preventDefault();
            e.currentTarget.closest("dialog")?.close();
          }
        }}
      />
      <ul className="found">
        {books.map((entry) => {
          const have = findOnShelf(shelf, entry);
          const isMine = have !== null && mine.includes(have.id);
          const canBuy = have?.own === "wish" && own === "owned" && !isMine;
          return (
            <li key={entryKey(entry)}>
              <span aria-hidden="true">
                <FoundCover entry={entry} />
              </span>
              <p>
                <strong>{entry.title}</strong>
                <span>{[entry.author, entry.publisher, entry.year, entry.pages && `${entry.pages}쪽`].filter(Boolean).join(" · ")}</span>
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
        {!query && (
          <>
            <p>담기를 눌러도 이 화면은 그대로예요. 이어서 찾아 담으세요.</p>
            <button type="button" className="secondary" onClick={() => onWrite("")}>
              직접 적거나 목록 붙여넣기
            </button>
          </>
        )}
        {settled && !("failed" in found) && found.more && (
          <button type="button" className="secondary" disabled={loadingMore} onClick={() => loadMore(found)}>
            {loadingMore ? "가져오는 중" : "결과 더 보기"}
          </button>
        )}
        {settled && "failed" in found && (
          <>
            <p>지금은 책 정보를 가져올 수 없어요.</p>
            <button type="button" className="secondary" onClick={() => setAttempt((n) => n + 1)}>
              다시 찾기
            </button>
          </>
        )}
        {settled && !("failed" in found) && books.length === 0 && (
          <p>
            ‘{query}’ 검색 결과가 없어요.
            {found.exact && " 제목 전체나 지은이 이름을 띄어쓰기까지 똑같이 적으면 찾아져요."}
          </p>
        )}
        {settled && !("failed" in found) && books.length > 0 && found.credit && <p>책 정보: {found.credit}</p>}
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

function WriteForm({ draft, onSubmit, onList, onClose }: {
  draft: Draft;
  onSubmit: (entry: Entry) => void;
  onList: (entries: Entry[]) => Collected[];
  onClose: () => void;
}) {
  const [many, setMany] = useState(false);
  return (
    <div className="write">
      {draft.isbn ? (
        <p>ISBN {draft.isbn}</p>
      ) : (
        <div className="choice" role="group" aria-label="적는 방법">
          <button type="button" aria-pressed={!many} onClick={() => setMany(false)}>
            한 권
          </button>
          <button type="button" aria-pressed={many} onClick={() => setMany(true)}>
            여러 권
          </button>
        </div>
      )}
      {many ? <ListForm onList={onList} onClose={onClose} /> : <OneForm draft={draft} onSubmit={onSubmit} onClose={onClose} />}
    </div>
  );
}

function OneForm({ draft, onSubmit, onClose }: { draft: Draft; onSubmit: (entry: Entry) => void; onClose: () => void }) {
  return (
    <form
      className="write-form"
      onSubmit={(e) => {
        e.preventDefault();
        const fields = readBookFields(e.currentTarget);
        if (fields) onSubmit({ isbn: draft.isbn, color: null, ...fields });
      }}
    >
      <BookFields id="write" title={draft.title} author="" pages={null} autoFocus />
      <div className="write-actions">
        <button type="button" className="secondary" onClick={onClose}>
          취소
        </button>
        <button type="submit" className="primary">
          담기
        </button>
      </div>
    </form>
  );
}

function ListForm({ onList, onClose }: { onList: (entries: Entry[]) => Collected[]; onClose: () => void }) {
  const [text, setText] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const entries = parseList(text);
  return (
    <form
      className="write-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!entries.length) return;
        const results = onList(entries);
        const rest = restOfList(text);
        const count = (kind: Collected["result"]) => results.filter((r) => r.result === kind).length;
        setDone(
          [
            count("added") > 0 && `${count("added")}권을 담았어요.`,
            count("bought") > 0 && `찜한 ${count("bought")}권을 소장으로 바꿨어요.`,
            count("already") > 0 && `${count("already")}권은 이미 책장에 있어요.`,
            rest && "남은 줄도 이어서 담아 주세요.",
          ]
            .filter(Boolean)
            .join(" "),
        );
        setText(rest);
      }}
    >
      <label htmlFor="write-list">한 줄에 한 권씩 적거나 붙여넣으세요. 저자와 쪽수는 /로 나눠 적어요.</label>
      <textarea
        id="write-list"
        className="field"
        rows={5}
        placeholder={"데미안 / 헤르만 헤세 / 240\n어린 왕자"}
        value={text}
        autoFocus
        onChange={(e) => {
          setText(e.target.value);
          setDone(null);
        }}
      />
      <p role="status">{done ?? (entries.length === LIST_MAX ? `한 번에 ${LIST_MAX}권까지 담아요.` : "")}</p>
      <div className="write-actions">
        <button type="button" className="secondary" onClick={onClose}>
          {done ? "검색으로" : "취소"}
        </button>
        <button type="submit" className="primary" disabled={!entries.length}>
          {entries.length ? `${entries.length}권 담기` : "담기"}
        </button>
      </div>
    </form>
  );
}

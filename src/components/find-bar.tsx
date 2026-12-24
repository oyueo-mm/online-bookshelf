import { useEffect, useState } from "react";
import { countView, VIEWS, type View } from "@/lib/find";
import type { Shelf } from "@/lib/shelf";

/** 칸이 이만큼 되면 한 화면에 다 보이지 않아 바로 가는 단추를 둔다. */
const JUMP_FROM = 4;

/** 상태별로 보기와 내 책 찾기. 단추에 붙은 표시가 책장 위 표시의 뜻도 알려 준다. */
export function FindBar({ shelf, view, query, found, onView, onQuery }: {
  shelf: Shelf;
  view: View | null;
  query: string;
  /** 맞는 책 수. 찾는 중이 아니면 null */
  found: number | null;
  onView: (view: View | null) => void;
  onQuery: (query: string) => void;
}) {
  const [searching, setSearching] = useState(false);
  // 맞는 첫 책이 화면 밖에 있으면 보이는 곳까지 데려간다
  useEffect(() => {
    if (!view && !query.trim()) return;
    const timer = setTimeout(() => {
      const books = [...document.querySelectorAll<HTMLElement>("[data-found]")];
      const seen = (el: HTMLElement) => {
        const { top, bottom } = el.getBoundingClientRect();
        return top >= 0 && bottom <= window.innerHeight;
      };
      if (!books.length || books.some(seen)) return;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      books[0].scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    }, 250);
    return () => clearTimeout(timer);
  }, [view, query]);

  const close = () => {
    setSearching(false);
    onQuery("");
  };
  return (
    <div className="find-bar" role="search">
      {searching ? (
        <div className="find-text">
          <input
            type="search"
            className="field"
            aria-label="내 책 찾기"
            placeholder="제목, 저자, 한마디"
            autoComplete="off"
            enterKeyHint="search"
            autoFocus
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") close();
            }}
          />
          <button type="button" className="chip" onClick={close}>
            닫기
          </button>
        </div>
      ) : (
        <div className="find-views">
          <button type="button" className="chip find-open" aria-label="내 책 찾기" onClick={() => setSearching(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21" />
            </svg>
          </button>
          {shelf.sections.length >= JUMP_FROM && (
            <select
              className="chip"
              aria-label="칸으로 바로 가기"
              value=""
              onChange={(e) => {
                const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
                document
                  .querySelector(`[data-section="${CSS.escape(e.target.value)}"]`)
                  ?.closest("section")
                  ?.scrollIntoView({ behavior: still ? "auto" : "smooth" });
              }}
            >
              <option value="" disabled hidden>
                칸 {shelf.sections.length}
              </option>
              {shelf.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {(Object.keys(VIEWS) as View[]).map((key) => {
            const count = countView(shelf, key);
            if (!count && view !== key) return null;
            return (
              <button
                key={key}
                type="button"
                className="chip"
                data-view={key}
                aria-pressed={view === key}
                onClick={() => onView(view === key ? null : key)}
              >
                {VIEWS[key]} {count}
              </button>
            );
          })}
        </div>
      )}
      <p className="find-count" role="status">
        {found !== null && (query.trim() || found === 0) && (found ? `${found}권 찾았어요` : "맞는 책이 없어요")}
      </p>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { today } from "@/lib/collect";
import type { BookPhotos } from "@/lib/photos";
import type { Shelf } from "@/lib/shelf";
import { booksRead, favoriteAuthor, readYears, stackCm } from "@/lib/year";
import { playPoster, POSTER, type Poster } from "@/lib/year-image";
import { lookWith } from "./book-face";
import { ImageActions } from "./image-actions";
import { PropArt } from "./shelf-prop";

function posterOf(shelf: Shelf, photos: ReadonlyMap<string, BookPhotos>, year: string | null, name: string): Poster {
  const books = booksRead(shelf, year);
  const pages = books.reduce((n, b) => n + (b.pages ?? 0), 0);
  const author = favoriteAuthor(books);
  const tall = stackCm(books);
  return {
    heading: year ? `${year}년에 읽은 책` : "지금까지 읽은 책",
    big: `${books.length}권`,
    lines: [
      author && `${author.name} ${author.count}권`,
      pages > 0 && `모두 ${pages.toLocaleString("ko-KR")}쪽`,
      books.length > 1 && `쌓으면 약 ${tall < 100 ? `${tall}cm` : `${(tall / 100).toFixed(1)}m`}`,
    ].filter((line) => line !== null && line !== false),
    footer: name,
    books: books.map((book) => {
      const mine = photos.get(book.id);
      const look = lookWith(book, mine);
      // 책등 사진은 책장에서처럼 찍힌 비율대로 두께를 정한다
      if (mine?.spine) look.width = look.height * mine.spine.ratio;
      return { id: book.id, title: book.title, look, spine: mine?.spine?.url ?? null };
    }),
  };
}

/** 읽은 책을 한 해씩 쌓아 보고 그림으로 저장한다. */
export function YearDialog({ shelf, photos, name, onClose }: { shelf: Shelf; photos: ReadonlyMap<string, BookPhotos>; name: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const years = readYears(shelf);
  const [year, setYear] = useState(() => (years.includes(today().slice(0, 4)) ? today().slice(0, 4) : ""));
  const [made, setMade] = useState<{ year: string; url: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  // 보는 동안 책장은 바뀌지 않으므로 연 때의 모습으로 그린다
  const [posters] = useState(() => new Map(["", ...years].map((y) => [y, posterOf(shelf, photos, y || null, name)])));
  const poster = posters.get(year)!;
  const undated = booksRead(shelf, null).filter((b) => !b.readOn).length;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
  }, []);
  useEffect(() => {
    let url = "";
    const { done, stop } = playPoster(canvas.current!, poster, ref.current!.querySelector<SVGElement>(".prop-art")!);
    done.then(
      (blob) => {
        if (!blob) return;
        url = URL.createObjectURL(blob);
        setMade({ year, url, file: new File([blob], `books-${year || "all"}.png`, { type: "image/png" }) });
      },
      () => setFailed(true),
    );
    return () => {
      stop();
      if (url) URL.revokeObjectURL(url);
    };
  }, [poster, year]);

  const ready = made?.year === year ? made : null;
  return (
    <dialog
      ref={ref}
      className="book-dialog image-dialog"
      aria-labelledby="year-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="image-panel">
        <h2 id="year-title">읽은 책 쌓아 보기</h2>
        <button type="button" className="close" aria-label="닫기" autoFocus onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6 18 18M18 6 6 18" />
          </svg>
        </button>
        {years.length > 0 && (
          <select id="year-pick" aria-label="돌아볼 해" value={year} onChange={(e) => setYear(e.target.value)}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
            <option value="">지금까지</option>
          </select>
        )}
        <canvas
          ref={canvas}
          className="year-poster"
          width={POSTER.w}
          height={POSTER.h}
          role="img"
          aria-label={[poster.heading, poster.big, ...poster.lines].join(", ")}
        />
        <PropArt kind="cat" />
        {failed && <p role="alert">그림을 만들지 못했어요. 닫고 다시 열어 보세요.</p>}
        {undated > 0 && (
          <p className="year-hint">
            {year ? `다 읽은 날이 없는 ${undated}권은 빠져 있어요.` : "책을 눌러 다 읽은 날을 적으면 해마다 따로 볼 수 있어요."}
          </p>
        )}
        <ImageActions url={ready?.url} file={ready?.file} />
      </div>
    </dialog>
  );
}

import { useState, type CSSProperties } from "react";
import type { BookPhotos } from "@/lib/photos";
import type { Book } from "@/lib/shelf";
import { BookFace } from "./book-face";

/** 선반에서 꺼낸 책. 책등이 보이는 채로 나와 표지로 돌아서고, 누르면 다시 돈다. */
export function BookStand({ book, photos }: { book: Book; photos?: BookPhotos }) {
  const [turned, setTurned] = useState(false);
  const ratio = photos?.cover ? Math.max(0.5, Math.min(1.2, photos.cover.ratio)) : 2 / 3;
  return (
    <button
      type="button"
      className="book-stand"
      aria-label={turned ? "표지 보기" : "책등 보기"}
      data-turned={turned || undefined}
      style={{ "--cover-ratio": ratio } as CSSProperties}
      onClick={() => setTurned(!turned)}
    >
      <span className="book-solid">
        <BookFace book={{ ...book, faceOut: true }} photos={photos} />
        <BookFace book={{ ...book, faceOut: false }} photos={photos} />
      </span>
    </button>
  );
}

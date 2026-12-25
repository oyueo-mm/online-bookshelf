import { contrast, lookOf } from "@/lib/look";
import type { BookPhotos } from "@/lib/photos";
import type { Book } from "@/lib/shelf";
import { Cover, lookVars, photoVars } from "./cover";

/** 표지 사진이 있으면 책등을 그 왼쪽 끝 색으로 잇고, 표지에서 가장 넓은 색을 곁들인다. */
export function lookWith(book: Book, photos?: BookPhotos) {
  const cover = photos?.cover;
  const look = lookOf({ ...book, color: cover?.edge ?? cover?.color ?? book.color });
  return cover?.edge && contrast(cover.edge, cover.color) >= 1.8 ? { ...look, accent: cover.color } : look;
}

export function BookFace({ book, photos }: { book: Book; photos?: BookPhotos }) {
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

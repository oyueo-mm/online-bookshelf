import { lookOf } from "@/lib/look";
import type { BookPhotos } from "@/lib/photos";
import type { Book } from "@/lib/shelf";
import { Cover, lookVars, photoVars } from "./cover";

/** 표지 사진이 있으면 그 색을 대표 색으로 쓴다. */
export const lookWith = (book: Book, photos?: BookPhotos) =>
  lookOf({ ...book, color: photos?.cover?.color ?? book.color });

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

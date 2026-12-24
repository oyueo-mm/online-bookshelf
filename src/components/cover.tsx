import type { CSSProperties, ReactNode } from "react";
import type { Look } from "@/lib/look";
import type { Photo } from "@/lib/photos";
import type { Book } from "@/lib/shelf";

// 직접 찍은 사진이 없으면 표지는 책등과 같은 색·글꼴로 직접 그린다.
const c = "var(--accent)";
const ART: Record<Look["motif"], ReactNode> = {
  sun: (
    <>
      <circle cx="50" cy="92" r="27" fill={c} />
      <path d="M0 104H100V150H0Z" fill="var(--color)" />
      <path d="M8 111H92M16 119H84M26 127H74M37 135H63" stroke={c} strokeWidth="2.6" />
    </>
  ),
  arches: (
    <g fill="none" stroke={c} strokeWidth="5">
      <path d="M10 150V108a40 40 0 0 1 80 0V150M21 150V108a29 29 0 0 1 58 0V150M32 150V108a18 18 0 0 1 36 0V150" />
      <path d="M43 150V109a7 7 0 0 1 14 0V150" fill={c} stroke="none" />
    </g>
  ),
  stripes: (
    <path d="M0 84 100 58V70L0 96ZM0 104 100 78V84L0 110ZM0 118 100 92V112L0 138ZM0 146 100 120V124L0 150Z" fill={c} />
  ),
  waves: (
    <g fill="none" stroke={c} strokeWidth="3.4">
      {[78, 89, 100, 111, 122, 133, 144].map((y, i) => (
        <path key={y} d={`M-10 ${y}q15 ${-6 - i * 1.6} 30 0t30 0 30 0 30 0`} />
      ))}
    </g>
  ),
  tiles: (
    <path
      d="M0 75H25A25 25 0 0 1 0 100ZM50 75V100H25A25 25 0 0 1 50 75ZM50 75H75A25 25 0 0 1 50 100ZM100 75V100H75A25 25 0 0 1 100 75ZM0 100H25V125A25 25 0 0 1 0 100ZM50 125H25A25 25 0 0 1 50 100ZM50 100H75V125A25 25 0 0 1 50 100ZM100 125H75A25 25 0 0 1 100 100ZM0 125H25A25 25 0 0 1 0 150ZM50 125V150H25A25 25 0 0 1 50 125ZM50 125H75A25 25 0 0 1 50 150ZM100 125V150H75A25 25 0 0 1 100 125Z"
      fill={c}
    />
  ),
  moon: (
    <>
      <path d="M64 78a24 24 0 1 0 14 37 27 27 0 0 1-14-37Z" fill={c} />
      <path d="M0 150V138q22-13 46-4t54-8V150Z" fill={c} opacity=".55" />
      <g fill={c}>
        <circle cx="18" cy="82" r="1.6" />
        <circle cx="84" cy="88" r="1.6" />
        <circle cx="26" cy="108" r="1.1" />
        <circle cx="90" cy="112" r="1.1" />
      </g>
    </>
  ),
  steps: (
    <>
      <path d="M0 150V136H20V122H40V108H60V94H80V80H100V150Z" fill={c} />
      <circle cx="26" cy="92" r="9" fill="none" stroke={c} strokeWidth="3" />
    </>
  ),
};

export const lookVars = (look: Look) =>
  ({
    "--color": look.color,
    "--accent": look.accent,
    "--ink": look.ink,
    "--w": look.width,
    "--h": look.height,
    "--size": look.size,
    "--face": `var(--font-${look.face})`,
  }) as CSSProperties;

/** 아주 길쭉하거나 넓은 사진이 책장을 깨지 않게 비율에 한계를 둔다. */
export const photoVars = (photo: Photo, min: number, max: number) =>
  ({ "--ratio": Math.max(min, Math.min(max, photo.ratio)) }) as CSSProperties;

export function Cover({ book, look, photo }: { book: Book; look: Look; photo?: Photo }) {
  if (photo) {
    return (
      <span className="cover" data-photo style={photoVars(photo, 0.5, 1.2)}>
        {/* 브라우저 안의 사진이라 next/image로 줄일 것이 없다 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.url} alt="" draggable={false} />
      </span>
    );
  }
  const length = [...book.title].length;
  const longest = Math.max(...book.title.split(" ").map((word) => [...word].length));
  const size = Math.min(length <= 5 ? 17 : length <= 9 ? 14 : 11.5, 80 / longest);
  return (
    <span className="cover" style={{ ...lookVars(look), "--title": size } as CSSProperties}>
      <svg viewBox="0 0 100 150" aria-hidden="true">
        {ART[look.motif]}
      </svg>
      <span className="cover-text">
        <span className="cover-title">{book.title}</span>
        <span className="cover-author">{book.author}</span>
      </span>
    </span>
  );
}

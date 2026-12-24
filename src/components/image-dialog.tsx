"use client";

import { useEffect, useRef, useState } from "react";
import { shelfImage } from "@/lib/shelf-image";
import type { Shelf } from "@/lib/shelf";

type Made = { target: string; url: string; file: File } | { target: string; failed: true };

/** 책장 전체나 한 칸을 그림으로 보여 주고 저장하거나 보낸다. */
export function ImageDialog({ shelf, title, subtitle, onClose }: {
  shelf: Shelf;
  title: string;
  subtitle: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState("");
  const [made, setMade] = useState<Made | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
  }, []);

  useEffect(() => {
    let live = true;
    let url = "";
    shelfImage(target || null, title, subtitle).then(
      (blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setMade({ target, url, file: new File([blob], "bookshelf.png", { type: "image/png" }) });
      },
      () => live && setMade({ target, failed: true }),
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [target, title, subtitle]);

  const ready = made?.target === target ? made : null;
  const image = ready && "url" in ready ? ready : null;
  const canShare = image !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [image.file] });
  return (
    <dialog
      ref={ref}
      className="book-dialog image-dialog"
      aria-labelledby="image-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="image-panel">
        <h2 id="image-title">이미지로 저장</h2>
        <button type="button" className="close" aria-label="닫기" autoFocus onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6 18 18M18 6 6 18" />
          </svg>
        </button>
        <select id="image-target" aria-label="저장할 곳" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">책장 전체</option>
          {shelf.sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <div className="image-view" aria-busy={!ready}>
          {/* 방금 만든 그림이라 next/image로 줄일 것이 없다 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image && <img src={image.url} alt="저장할 책장 이미지" />}
          {!ready && <p role="status">그리는 중</p>}
          {ready && !image && <p role="alert">이미지를 만들지 못했어요. 한 칸만 골라 다시 해 보세요.</p>}
        </div>
        <div className="image-actions">
          {canShare && (
            <button
              type="button"
              className="secondary"
              // 보내기를 그만두어도 오류로 알리지 않는다
              onClick={() => void navigator.share({ files: [image.file] }).catch(() => {})}
            >
              보내기
            </button>
          )}
          <a className="primary" aria-disabled={!image} href={image?.url} download="bookshelf.png">
            저장
          </a>
        </div>
      </div>
    </dialog>
  );
}

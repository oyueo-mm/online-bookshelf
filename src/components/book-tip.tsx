"use client";

import { useEffect, useState, type RefObject } from "react";

const HALF = 158;

/** 마우스를 올린 책의 제목, 저자, 상태를 책 위에 띄운다. 손가락과 끄는 동안에는 보이지 않는다. */
export function BookTip({ root, off }: { root: RefObject<HTMLElement | null>; off: boolean }) {
  const [tip, setTip] = useState<{ title: string; rest: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const hide = () => setTip(null);
    const show = (e: PointerEvent) => {
      const book = e.pointerType === "mouse" && !e.buttons ? (e.target as Element).closest<HTMLElement>("[data-book] .book") : null;
      if (!book) return hide();
      const box = book.closest("li")!.getBoundingClientRect();
      const face = book.getBoundingClientRect();
      setTip({
        title: book.dataset.title!,
        rest: book.dataset.rest!,
        x: Math.max(HALF, Math.min(box.left + box.width / 2, document.documentElement.clientWidth - HALF)),
        y: Math.max(70, face.top - 16),
      });
    };
    el.addEventListener("pointerover", show);
    el.addEventListener("pointerleave", hide);
    window.addEventListener("pointerdown", hide);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      el.removeEventListener("pointerover", show);
      el.removeEventListener("pointerleave", hide);
      window.removeEventListener("pointerdown", hide);
      window.removeEventListener("scroll", hide);
    };
  }, [root]);
  if (!tip || off) return null;
  return (
    <div className="book-tip" aria-hidden="true" style={{ left: tip.x, top: tip.y }}>
      <strong>{tip.title}</strong>
      {tip.rest}
    </div>
  );
}

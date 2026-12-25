"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { moveBook, type Shelf } from "@/lib/shelf";

const HOLD_MS = 280;
const SLOP = 8;
const EDGE = 72;

/** 포인터 위치가 가리키는 칸과 자리. 끌고 있는 책 자신 위에 있으면 null(그대로 둔다). */
function findSpot(x: number, y: number, bookId: string) {
  const lists = [...document.querySelectorAll<HTMLElement>("[data-section]")];
  const gap = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return Math.max(r.top - y, y - r.bottom, 0);
  };
  if (!lists.length) return null;
  const list = lists.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  const box = list.getBoundingClientRect();
  const px = x - box.left;
  const py = Math.max(0, Math.min(y - box.top, box.height - 1));
  // 움직이는 중인 책에 흔들리지 않도록 화면 좌표가 아니라 배치 좌표로 잰다
  let index = 0;
  let found = -1;
  for (const el of list.querySelectorAll<HTMLElement>("[data-book]")) {
    const below = el.offsetTop > py;
    const sameRow = !below && py < el.offsetTop + el.offsetHeight;
    if (el.dataset.book === bookId) {
      if (sameRow && px >= el.offsetLeft && px < el.offsetLeft + el.offsetWidth) return null;
      continue;
    }
    if (found < 0 && (below || (sameRow && px < el.offsetLeft + el.offsetWidth / 2))) found = index;
    index++;
  }
  return { sectionId: list.dataset.section!, index: found < 0 ? index : found };
}

/**
 * 책 끌어 옮기기. 마우스는 바로, 손가락은 잠깐 누르고 있으면 시작한다(그 전에 움직이면 화면 스크롤).
 * 끄는 동안의 배치는 draft로만 보여 주고, 놓을 때 onDrop에 한 번 넘긴다.
 */
export function useBookDrag(shelf: Shelf, onDrop: (bookId: string, change: (shelf: Shelf) => Shelf) => void) {
  const [drag, setDrag] = useState<{ bookId: string; draft: Shelf } | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  function onPointerDown(e: ReactPointerEvent<HTMLElement>, bookId: string) {
    if (e.button !== 0 || !e.isPrimary) return;
    stop.current?.();
    const el = e.currentTarget;
    const pointerId = e.pointerId;
    const touch = e.pointerType !== "mouse";
    const start = { x: e.clientX, y: e.clientY };
    let at = start;
    let draft = shelf;
    let ghost: HTMLElement | null = null;
    let frame = 0;

    const place = () => {
      if (ghost) ghost.style.translate = `${at.x - start.x}px ${at.y - start.y}px`;
      const spot = findSpot(at.x, at.y, bookId);
      if (!spot) return;
      const next = moveBook(draft, bookId, spot.sectionId, spot.index);
      if (next === draft) return;
      draft = next;
      setDrag({ bookId, draft });
    };

    const scroll = () => {
      const up = at.y - EDGE;
      const down = at.y - (window.innerHeight - EDGE);
      const by = up < 0 ? up : down > 0 ? down : 0;
      if (by) {
        const before = window.scrollY;
        window.scrollBy(0, by / 6);
        if (window.scrollY !== before) place();
      }
      frame = requestAnimationFrame(scroll);
    };

    const begin = () => {
      const box = el.getBoundingClientRect();
      ghost = el.cloneNode(true) as HTMLElement;
      ghost.removeAttribute("data-book");
      ghost.classList.add("ghost");
      Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px` });
      // 책 크기를 정하는 CSS 변수가 책장 안에만 있어서 그 안에 붙인다
      (el.closest(".bookcase") ?? document.body).append(ghost);
      if (touch) navigator.vibrate?.(12);
      setDrag({ bookId, draft });
      frame = requestAnimationFrame(scroll);
    };

    const end = (save: boolean) => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      el.removeEventListener("touchmove", onTouchMove);
      stop.current = null;
      if (!ghost) return;
      ghost.remove();
      const spot = draft.sections.find((s) => s.bookIds.includes(bookId));
      // 끄는 사이에 다른 탭에서 바뀐 것까지 덮어쓰지 않도록 이 책의 자리만 옮긴다
      if (save && spot && draft !== shelf) onDrop(bookId, (s) => moveBook(s, bookId, spot.id, spot.bookIds.indexOf(bookId)));
      setDrag(null);
      // 놓는 순간의 클릭이 책을 여는 것을 막는다
      const block = (ev: Event) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      window.addEventListener("click", block, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", block, { capture: true }), 50);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      at = { x: ev.clientX, y: ev.clientY };
      if (!ghost) {
        if (Math.hypot(at.x - start.x, at.y - start.y) < SLOP) return;
        if (touch) return end(false);
        begin();
      }
      place();
    };
    const onUp = (ev: PointerEvent) => ev.pointerId === pointerId && end(true);
    const onCancel = (ev: PointerEvent) => ev.pointerId === pointerId && end(false);
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && end(false);
    // 책을 든 뒤에는 화면이 스크롤되지 않게 한다
    const onTouchMove = (ev: TouchEvent) => {
      if (ghost && ev.cancelable) ev.preventDefault();
    };

    const timer = touch ? setTimeout(begin, HOLD_MS) : undefined;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    stop.current = () => end(false);
  }

  return { shelf: drag?.draft ?? shelf, dragging: drag?.bookId ?? null, onPointerDown };
}

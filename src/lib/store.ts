// 책장을 이 브라우저에만 저장한다. Supabase를 붙이면 이 파일만 바꾼다.
"use client";

import { useSyncExternalStore } from "react";
import { SAMPLE_SHELF } from "./sample";
import { parseShelf, type Shelf } from "./shelf";

const KEY = "online-bookshelf:v1";
let current: Shelf | null = null;
const listeners = new Set<() => void>();

function read(): Shelf {
  if (current) return current;
  try {
    current = parseShelf(localStorage.getItem(KEY));
  } catch {
    // 저장소를 막아 둔 브라우저에서도 책장은 보여야 한다
  }
  return (current ??= SAMPLE_SHELF);
}

/** 화면에는 바로 반영하고, 브라우저에 저장까지 됐는지를 돌려준다. */
export function saveShelf(next: Shelf): boolean {
  if (next === current) return true;
  let kept = true;
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장은 못 해도 지금 화면에서는 계속 쓸 수 있다
    kept = false;
  }
  listeners.forEach((f) => f());
  return kept;
}

export const changeShelf = (change: (shelf: Shelf) => Shelf) => saveShelf(change(read()));

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    current = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useShelf = () => useSyncExternalStore(subscribe, read, () => SAMPLE_SHELF);

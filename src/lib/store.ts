// 책장을 이 브라우저에만 저장한다. Supabase를 붙이면 이 파일만 바꾼다.
"use client";

import { useSyncExternalStore } from "react";
import { askToKeep } from "./keep";
import { SAMPLE_SHELF } from "./sample";
import { parseShelf, rescueShelf, type Shelf } from "./shelf";

const KEY = "online-bookshelf:v1";
/** 온전히 읽지 못한 책장의 원본. 고쳐 읽은 것으로 덮어쓰기 전에 남겨 둔다 */
const BROKEN_KEY = "online-bookshelf:unreadable";
let current: Shelf | null = null;
/** current와 같은 내용으로 저장소에 있는 글자 */
let savedText: string | null = null;
/** 거짓이면 저장하지 못한 변경이 이 화면에만 있다 */
let kept = true;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

function parse(text: string): Shelf | null {
  const shelf = parseShelf(text);
  if (shelf?.sections.length) return shelf;
  try {
    localStorage.setItem(BROKEN_KEY, text);
  } catch {
    // 원본을 남길 자리가 없어도 읽을 수 있는 책은 보여 준다
  }
  return rescueShelf(text);
}

function read(): Shelf {
  if (current) return current;
  try {
    savedText = localStorage.getItem(KEY);
    if (savedText) current = parse(savedText);
  } catch {
    // 저장소를 막아 둔 브라우저에서도 책장은 보여야 한다
  }
  return (current ??= SAMPLE_SHELF);
}

/**
 * 저장소에 있는 최신 책장. 휴대폰이 재워 둔 탭은 다른 탭이 바꿨다는 알림을 놓칠 수 있어,
 * 바꾸기 직전과 화면으로 돌아왔을 때 다시 확인한다.
 */
export function latestShelf(): Shelf {
  const now = read();
  // 저장하지 못한 변경이 있으면 이 화면의 책장이 가장 새것이다
  if (!kept) return now;
  try {
    const text = localStorage.getItem(KEY);
    // 저장소가 통째로 비워졌으면 예시로 돌아가지 않고 들고 있는 책장을 지킨다
    if (!text || text === savedText) return now;
    const next = parse(text);
    if (!next) return now;
    current = next;
    savedText = text;
  } catch {
    return now;
  }
  tell();
  return current;
}

/** 화면에는 바로 반영하고, 브라우저에 저장까지 됐는지를 돌려준다. */
export function saveShelf(next: Shelf): boolean {
  if (next === current && kept) return true;
  current = next;
  try {
    const text = JSON.stringify(next);
    if (text !== savedText) localStorage.setItem(KEY, text);
    savedText = text;
    kept = true;
    askToKeep();
  } catch {
    // 저장은 못 해도 지금 화면에서는 계속 쓸 수 있다
    kept = false;
  }
  tell();
  return kept;
}

export const changeShelf = (change: (shelf: Shelf) => Shelf) => saveShelf(change(latestShelf()));

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", latestShelf);
  window.addEventListener("pageshow", latestShelf);
  document.addEventListener("visibilitychange", latestShelf);
  return () => {
    listeners.delete(listener);
    // 책장을 보는 곳이 여럿이어도 듣는 함수는 하나라, 마지막에만 뗀다
    if (listeners.size) return;
    window.removeEventListener("storage", latestShelf);
    window.removeEventListener("pageshow", latestShelf);
    document.removeEventListener("visibilitychange", latestShelf);
  };
}

export const useShelf = () => useSyncExternalStore(subscribe, read, () => SAMPLE_SHELF);
/** 지금 보이는 책장이 브라우저에 저장돼 있는지 */
export const useKept = () => useSyncExternalStore(subscribe, () => kept, () => true);

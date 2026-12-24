// 직접 찍은 책 사진. 책 데이터와 따로, 책 id로 이 브라우저의 IndexedDB에 둔다.
// Supabase를 붙이면 이 파일을 Storage로 바꾼다.
"use client";

import { useSyncExternalStore } from "react";
import { askToKeep } from "./keep";

export type PhotoKind = "cover" | "spine";
export type PhotoRecord = {
  bookId: string;
  kind: PhotoKind;
  blob: Blob;
  /** 가로 ÷ 세로 */
  ratio: number;
  color: string;
};
export type Photo = PhotoRecord & { url: string };
export type BookPhotos = Partial<Record<PhotoKind, Photo>>;
type Photos = ReadonlyMap<string, BookPhotos>;

const EMPTY: Photos = new Map();
let photos = EMPTY;
let loading = false;
const listeners = new Set<() => void>();
const keyOf = (bookId: string, kind: PhotoKind) => `${bookId}/${kind}`;

let opened: Promise<IDBDatabase> | null = null;
function open() {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("online-bookshelf", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photos");
    request.onsuccess = () => {
      request.result.onclose = () => (opened = null);
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
  return opened;
}

type Work<T> = (store: IDBObjectStore) => IDBRequest<T>;

async function runOnce<T>(mode: IDBTransactionMode, work: Work<T>): Promise<T> {
  const tx = (await open()).transaction("photos", mode);
  return new Promise((resolve, reject) => {
    tx.onabort = () => reject(tx.error);
    try {
      const request = work(tx.objectStore("photos"));
      tx.oncomplete = () => resolve(request.result);
    } catch (error) {
      // 중간에 멈춘 일이 반만 저장되지 않게 모두 물린다
      tx.abort();
      reject(error);
    }
  });
}

/** 아이폰은 앱을 오래 내려 두면 저장소 연결을 끊기도 한다. 그럴 때는 새로 열어 한 번 더 한다. */
async function run<T>(mode: IDBTransactionMode, work: Work<T>): Promise<T> {
  try {
    return await runOnce(mode, work);
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") throw error;
    opened = null;
    return runOnce(mode, work);
  }
}

function show(change: (next: Map<string, BookPhotos>) => void) {
  const next = new Map(photos);
  change(next);
  photos = next;
  listeners.forEach((f) => f());
}

function put(next: Map<string, BookPhotos>, record: PhotoRecord) {
  const old = next.get(record.bookId);
  const oldUrl = old?.[record.kind]?.url;
  if (oldUrl) URL.revokeObjectURL(oldUrl);
  next.set(record.bookId, {
    ...old,
    [record.kind]: { ...record, url: URL.createObjectURL(record.blob) },
  });
}

async function load() {
  try {
    const records = (await run("readonly", (s) => s.getAll())) as PhotoRecord[];
    show((next) => {
      for (const r of records) {
        // 읽는 사이에 새로 올린 사진이 있으면 그것을 지킨다
        if (!next.get(r.bookId)?.[r.kind]) put(next, r);
      }
    });
  } catch {
    // 저장소를 막아 둔 브라우저에서는 이번 화면에서만 사진을 쓴다
  }
}

/** 화면에는 바로 보여 주고, 저장까지 됐는지를 돌려준다. */
export async function savePhoto(record: PhotoRecord): Promise<boolean> {
  show((next) => put(next, record));
  try {
    await run("readwrite", (s) => s.put(record, keyOf(record.bookId, record.kind)));
    askToKeep();
    return true;
  } catch {
    return false;
  }
}

export async function removePhoto(bookId: string, kind: PhotoKind): Promise<boolean> {
  show((next) => {
    const rest = { ...next.get(bookId) };
    if (rest[kind]) URL.revokeObjectURL(rest[kind].url);
    delete rest[kind];
    next.set(bookId, rest);
  });
  try {
    await run("readwrite", (s) => s.delete(keyOf(bookId, kind)));
    return true;
  } catch {
    return false;
  }
}

const plain = ({ bookId, kind, blob, ratio, color }: PhotoRecord): PhotoRecord => ({ bookId, kind, blob, ratio, color });

/** 저장된 사진 전부. 저장소를 못 쓰면 지금 화면에 있는 것. */
export async function allPhotos(): Promise<PhotoRecord[]> {
  try {
    return (await run("readonly", (s) => s.getAll())) as PhotoRecord[];
  } catch {
    return [...photos.values()].flatMap((mine) => Object.values(mine).map(plain));
  }
}

/** 사진을 통째로 바꾼다. 하나라도 저장하지 못하면 아무것도 바꾸지 않고 false. */
export async function replacePhotos(records: PhotoRecord[]): Promise<boolean> {
  try {
    await run("readwrite", (s) => {
      const cleared = s.clear();
      for (const r of records) s.put(plain(r), keyOf(r.bookId, r.kind));
      return cleared;
    });
  } catch {
    return false;
  }
  show((next) => {
    for (const mine of next.values()) for (const p of Object.values(mine)) URL.revokeObjectURL(p.url);
    next.clear();
    for (const r of records) put(next, r);
  });
  askToKeep();
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loading) {
    loading = true;
    void load();
  }
  return () => void listeners.delete(listener);
}

export const usePhotos = () => useSyncExternalStore(subscribe, () => photos, () => EMPTY);

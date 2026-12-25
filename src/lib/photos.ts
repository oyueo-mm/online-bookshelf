// 책 사진. 직접 찍은 사진(PhotoRecord)과 자동으로 찾은 실제 표지·책등(Face)을 책 id로 이 브라우저의 IndexedDB에 둔다.
// 직접 찍은 사진이 있으면 그것이 먼저 보인다. 자동으로 찾은 것은 다시 찾으면 되므로 백업에 넣지 않는다.
// Supabase를 붙이면 이 파일을 Storage로 바꾼다.
"use client";

import { useSyncExternalStore } from "react";
import type { Art } from "./art";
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
/** edge는 표지 왼쪽 끝의 색, auto는 자동으로 찾은 사진 */
export type Photo = PhotoRecord & { url: string; edge?: string; auto?: true };
/** sign은 어느 책으로 찾았는지, at은 찾은 때, hide는 쓰지 않기로 한 것 */
export type Face = Omit<Art, "sure"> & { bookId: string; sign: string; at: number; hide?: PhotoKind[] };
export type BookPhotos = Partial<Record<PhotoKind, Photo>>;
type Photos = ReadonlyMap<string, BookPhotos>;

const EMPTY: Photos = new Map();
/** 직접 찍은 사진 */
let own = EMPTY;
/** 자동으로 찾은 사진 */
const faces = new Map<string, Face>();
const autos = new Map<string, BookPhotos>();
/** 둘을 합쳐 화면에 보이는 것 */
let photos = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const keyOf = (bookId: string, kind: PhotoKind) => `${bookId}/${kind}`;
const faceKey = (bookId: string) => `auto/${bookId}`;
const KINDS = ["cover", "spine"] as const;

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
  const next = new Map(own);
  change(next);
  own = next;
  refresh();
}

function refresh() {
  const next = new Map(autos);
  for (const [id, mine] of own) next.set(id, { ...autos.get(id), ...mine });
  photos = next;
  listeners.forEach((f) => f());
}

/** 실제 책등은 책장에서 읽고 누르기에 너무 얇아 조금 넓혀 꽂는다. */
const shelfRatio = (kind: PhotoKind, ratio: number) => (kind === "spine" ? Math.max(0.085, ratio * 1.25) : ratio);

function putFace(face: Face) {
  const old = autos.get(face.bookId);
  const next: BookPhotos = {};
  for (const kind of KINDS) {
    const shot = face[kind];
    if (!shot || face.hide?.includes(kind)) continue;
    const same = old?.[kind]?.blob === shot.blob ? old[kind] : undefined;
    next[kind] = same ?? { ...shot, bookId: face.bookId, kind, ratio: shelfRatio(kind, shot.ratio), auto: true, url: URL.createObjectURL(shot.blob) };
  }
  for (const kind of KINDS) if (old?.[kind] && old[kind] !== next[kind]) URL.revokeObjectURL(old[kind].url);
  faces.set(face.bookId, face);
  autos.set(face.bookId, next);
}

export const faceOf = (bookId: string) => faces.get(bookId);

export async function saveFace(face: Face): Promise<void> {
  putFace(face);
  refresh();
  try {
    await run("readwrite", (s) => s.put(face, faceKey(face.bookId)));
  } catch {
    // 저장하지 못하면 다음에 열 때 다시 찾는다
  }
}

/** 책장에서 뺀 책의 사진을 치운다. */
export function sweepFaces(keep: (bookId: string) => boolean) {
  const gone = [...faces.keys()].filter((id) => !keep(id));
  for (const id of gone) {
    putFace({ bookId: id, sign: "", at: 0 });
    faces.delete(id);
    autos.delete(id);
    run("readwrite", (s) => s.delete(faceKey(id))).catch(() => {});
  }
  if (gone.length) refresh();
}

/** 자동으로 찾은 사진을 쓰지 않거나 다시 쓴다. */
export async function hideFace(bookId: string, kind: PhotoKind, hidden: boolean): Promise<void> {
  const face = faces.get(bookId);
  if (!face) return;
  const rest = (face.hide ?? []).filter((k) => k !== kind);
  await saveFace({ ...face, hide: hidden ? [...rest, kind] : rest });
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

const isOwn = (r: PhotoRecord | Face): r is PhotoRecord => "kind" in r;

async function load() {
  try {
    const all = (await run("readonly", (s) => s.getAll())) as (PhotoRecord | Face)[];
    const records = all.filter(isOwn);
    for (const face of all) if (!isOwn(face) && !faces.has(face.bookId)) putFace(face);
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

/** 직접 찍은 사진 전부. 저장소를 못 쓰면 지금 화면에 있는 것. */
export async function allPhotos(): Promise<PhotoRecord[]> {
  try {
    return ((await run("readonly", (s) => s.getAll())) as (PhotoRecord | Face)[]).filter(isOwn);
  } catch {
    return [...own.values()].flatMap((mine) => Object.values(mine).map(plain));
  }
}

/** 직접 찍은 사진을 통째로 바꾼다. 하나라도 저장하지 못하면 아무것도 바꾸지 않고 false. */
export async function replacePhotos(records: PhotoRecord[]): Promise<boolean> {
  try {
    await run("readwrite", (s) => {
      const cleared = s.clear();
      for (const r of records) s.put(plain(r), keyOf(r.bookId, r.kind));
      for (const face of faces.values()) s.put(face, faceKey(face.bookId));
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

/** 저장해 둔 사진을 다 읽은 때 */
export const photosReady = () => (loading ??= load());

function subscribe(listener: () => void) {
  listeners.add(listener);
  void photosReady();
  return () => void listeners.delete(listener);
}

export const usePhotos = () => useSyncExternalStore(subscribe, () => photos, () => EMPTY);

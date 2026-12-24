// 책장 이름, 나무, 소품처럼 책과 상관없는 꾸미기. 책장 데이터를 건드리지 않게 따로 저장한다.
"use client";

import { useSyncExternalStore } from "react";
import { NAME_MAX } from "./shelf";

export const WOODS = { birch: "자작나무", walnut: "호두나무", white: "흰 페인트", green: "초록 페인트" } as const;
export const PROPS = { plant: "화분", cat: "고양이", globe: "지구본", lamp: "스탠드", mug: "머그잔" } as const;
export type Wood = keyof typeof WOODS;
export type PropKind = keyof typeof PROPS;

export type Room = {
  name: string;
  wood: Wood;
  showProps: boolean;
  /** 칸마다 놓은 소품. 없으면 칸 순서대로 정한다 */
  props: Record<string, PropKind>;
};

export const DEFAULT_ROOM: Room = { name: "내 책장", wood: "birch", showProps: true, props: {} };

const KEY = "online-bookshelf:room";
const kinds = Object.keys(PROPS) as PropKind[];

/** 모르는 값은 하나씩 기본값으로 돌린다. */
export function parseRoom(text: string | null): Room {
  try {
    const v = JSON.parse(text ?? "null") as Partial<Record<keyof Room, unknown>> | null;
    if (typeof v !== "object" || v === null) return DEFAULT_ROOM;
    const props = typeof v.props === "object" && v.props !== null ? Object.entries(v.props) : [];
    return {
      name: cleanName(typeof v.name === "string" ? v.name : ""),
      wood: typeof v.wood === "string" && Object.hasOwn(WOODS, v.wood) ? (v.wood as Wood) : DEFAULT_ROOM.wood,
      showProps: v.showProps !== false,
      props: Object.fromEntries(props.filter(([, kind]) => kinds.includes(kind as PropKind))),
    };
  } catch {
    return DEFAULT_ROOM;
  }
}

export const cleanName = (name: string) => name.trim().slice(0, NAME_MAX) || DEFAULT_ROOM.name;

export const propOf = (room: Room, sectionId: string, index: number): PropKind =>
  room.props[sectionId] ?? kinds[index % kinds.length];

export const nextProp = (kind: PropKind): PropKind => kinds[(kinds.indexOf(kind) + 1) % kinds.length];

let current: Room | null = null;
const listeners = new Set<() => void>();

function read(): Room {
  if (current) return current;
  try {
    current = parseRoom(localStorage.getItem(KEY));
  } catch {
    // 저장소를 막아 둔 브라우저에서는 기본 모습으로 보인다
  }
  return (current ??= DEFAULT_ROOM);
}

export function changeRoom(patch: Partial<Room>) {
  current = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // 저장은 못 해도 지금 화면에는 보인다
  }
  listeners.forEach((f) => f());
}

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

export const useRoom = () => useSyncExternalStore(subscribe, read, () => DEFAULT_ROOM);

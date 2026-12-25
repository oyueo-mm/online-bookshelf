// 책의 생김새를 정한다. 같은 책은 언제나 같은 모습이어야 하므로 난수 대신 제목·저자에서 뽑는다.
import type { Book } from "./shelf";

/** 색을 모르는 책에 쓰는 [바탕, 곁들임] 색 */
const PALETTE = [
  ["#c93c27", "#f6d9c4"],
  ["#2a48a5", "#f2b8bd"],
  ["#e4ab2d", "#23365e"],
  ["#24272d", "#e2583c"],
  ["#ece6da", "#2a48a5"],
  ["#1d5a4c", "#e9c65b"],
  ["#eeb1b7", "#a32c3c"],
  ["#8bbcd6", "#1f3a5f"],
  ["#5a2b4b", "#e9a27c"],
  ["#8d9299", "#23262c"],
  ["#e87b38", "#3a2350"],
  ["#6a6a32", "#f0e3b2"],
] as const;

export const SPINE_STYLES = ["plain", "cap", "label", "rules"] as const;
export const FACES = ["myeongjo", "gothic", "black", "batang", "song"] as const;
export const MOTIFS = ["sun", "arches", "stripes", "waves", "tiles", "moon", "steps"] as const;

export type Look = {
  color: string;
  accent: string;
  ink: string;
  style: (typeof SPINE_STYLES)[number];
  face: (typeof FACES)[number];
  motif: (typeof MOTIFS)[number];
  /** 책등에 넣을 짧은 저자 이름 */
  author: string;
  /** 선반 한 단 높이를 200으로 본 크기 */
  width: number;
  height: number;
  /** 제목 글자 크기와 줄 */
  size: number;
  lines: string[];
};

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  // 끝 글자만 다른 제목도 고르게 흩어지도록 한 번 더 섞는다
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const DARK = "#1b1c20";
const LIGHT = "#fffdf8";
/** 바탕색 위에서 더 잘 읽히는 글자색 */
export const inkOn = (color: string) =>
  contrast(color, DARK) >= contrast(color, LIGHT) ? DARK : LIGHT;

/** 쪽수를 모르면 250쪽쯤으로 본다. */
export function spineWidth(pages: number | null): number {
  const p = pages && pages > 0 ? pages : 250;
  return Math.round(Math.max(21, Math.min(62, 13 + p * 0.044)));
}

/** 세로로 썼을 때의 길이. 한글은 한 글자가 한 칸, 로마자·숫자·빈칸은 그 절반쯤이다. */
const columnLength = (text: string) =>
  [...text].reduce((n, ch) => n + (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af]/.test(ch) ? 1 : 0.55), 0);

/** 낱말을 끊지 않고 두 줄로 나눌 때 긴 줄이 가장 짧아지는 곳을 찾는다. */
function splitTitle(title: string): [string, string] | null {
  const words = title.split(" ");
  let best: [string, string] | null = null;
  const longer = (pair: [string, string]) => Math.max(...pair.map(columnLength));
  for (let i = 1; i < words.length; i++) {
    const pair: [string, string] = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (!best || longer(pair) < longer(best)) best = pair;
  }
  return best;
}

function fitTitle(title: string, width: number, room: number): Pick<Look, "size" | "lines"> {
  const fit = (lines: string[], max: number) =>
    Math.min(max, (room * 0.95) / Math.max(1, ...lines.map(columnLength)));
  const one = fit([title], Math.min(width * 0.58, 25));
  const pair = splitTitle(title);
  const two = pair && one < 11.5 ? fit(pair, Math.min(width * 0.38, 16)) : 0;
  const lines = pair && two > one ? pair : [title];
  return { size: Math.floor(Math.max(8.5, one, two) * 10) / 10, lines };
}

export function lookOf(book: Pick<Book, "title" | "author" | "pages" | "color">): Look {
  const h = hash(`${book.title}|${book.author}`);
  const pick = <T,>(list: readonly T[], shift: number) => list[(h >>> shift) % list.length];
  const [autoColor, autoAccent] = pick(PALETTE, 0);
  const color = book.color ?? autoColor;
  // 색을 받은 책은 가장 비슷한 바탕의 곁들임 색을 빌리되, 묻히면 글자색을 쓴다
  const borrowed = book.color ? nearestAccent(book.color) : autoAccent;
  const ink = inkOn(color);
  const accent = contrast(color, borrowed) >= 1.8 ? borrowed : ink;
  const width = spineWidth(book.pages);
  const style = pick(SPINE_STYLES, 5);
  const height = 150 + ((h >>> 9) % 6) * 7;
  const author = [...(book.author.split(",")[0].trim().split(" ").at(-1) ?? "")].slice(0, 6).join("");
  const room =
    height - { plain: 27, cap: 45, label: 43, rules: 45 }[style] - columnLength(author) * 9 - 4;
  return {
    color,
    accent,
    ink,
    style,
    face: pick(FACES, 13),
    motif: pick(MOTIFS, 11),
    author,
    width,
    height,
    ...fitTitle(book.title, width, room),
  };
}

function nearestAccent(color: string): string {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const c = rgb(color);
  const distance = (hex: string) => rgb(hex).reduce((n, v, i) => n + (v - c[i]) ** 2, 0);
  return PALETTE.reduce((a, b) => (distance(b[0]) < distance(a[0]) ? b : a))[1];
}

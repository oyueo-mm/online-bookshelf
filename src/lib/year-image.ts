// 읽은 책을 눕혀 쌓은 그림. 한 권씩 떨어져 쌓이는 모습을 보여 주고, 끝난 모습을 그대로 저장한다.
"use client";

import type { Look } from "./look";
import { colorReader, load, loadGrain, loadSvg } from "./shelf-image";
import { planPiles } from "./year";

export const POSTER = { w: 1080, h: 1350 };
const FLOOR = 1230;
const SIDE = 84;
const DROP_MS = 420;
/** 책 한 권이 차지하는 너비. 가장 키 큰 책(185)에 옆 더미와의 틈을 더했다 */
const BOOK_W = 197;
const CAT = { w: 104, h: 60 };
/** 글꼴마다 실제로 있는 굵기 */
const WEIGHT: Record<Look["face"], number> = { myeongjo: 800, gothic: 700, black: 400, batang: 700, song: 400 };

export type Lying = { id: string; title: string; look: Look; spine: string | null };
export type Poster = { heading: string; big: string; lines: string[]; footer: string; books: Lying[] };

type Placed = Lying & { x: number; y: number; w: number; h: number; photo: HTMLImageElement | null };

/** 자리를 넘는 글자는 조금 줄이고, 그래도 넘으면 줄임표를 붙인다. */
function fitText(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, room: number) {
  ctx.font = font(size);
  const wide = ctx.measureText(text).width;
  const small = Math.max(size * 0.6, Math.min(size, (size * room) / wide));
  ctx.font = font(small);
  if (ctx.measureText(text).width <= room + 0.5) return text;
  const letters = [...text];
  while (letters.length > 1 && ctx.measureText(`${letters.join("")}…`).width > room) letters.pop();
  return `${letters.join("")}…`;
}

function drawBook(ctx: CanvasRenderingContext2D, book: Placed, u: number, family: (face: string) => string) {
  const { x, y, w, h, look, photo } = book;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(4, h / 6));
  ctx.clip();
  if (photo) {
    // 책등 사진은 위쪽이 왼쪽으로 가게 눕힌다
    ctx.translate(x, y + h);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(photo, 0, 0, h, w);
    ctx.rotate(Math.PI / 2);
    ctx.translate(-x, -y - h);
  } else {
    ctx.fillStyle = look.color;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = look.accent;
    if (look.style === "cap") ctx.fillRect(x, y, 21 * u, h);
    if (look.style === "rules") for (const at of [9, 12.6]) for (const left of [x + at * u, x + w - (at + 1.4) * u]) ctx.fillRect(left, y, 1.4 * u, h);
    const from = x + { plain: 12, cap: 30, label: 18, rules: 22 }[look.style] * u;
    const to = x + w - (look.style === "rules" ? 21 : 10) * u;
    const middle = y + h / 2;
    ctx.textBaseline = "middle";
    // 너무 작아 읽을 수 없는 글자는 그리지 않는다
    if (h > 13) {
      const small = Math.min(8.5 * u, h * 0.42);
      ctx.fillStyle = look.ink;
      ctx.font = `400 ${small}px ${family("gothic")}`;
      ctx.textAlign = "right";
      ctx.fillText(look.author, to, middle);
      const room = to - from - ctx.measureText(look.author).width - (look.style === "label" ? 18 : 10) * u;
      const size = Math.min(h * 0.56, 22 * u);
      const title = fitText(ctx, book.title, (s) => `${WEIGHT[look.face]} ${s}px ${family(look.face)}`, size, room);
      ctx.textAlign = "left";
      if (look.style === "label") {
        ctx.fillStyle = "#fbf8f0";
        ctx.fillRect(from - 8 * u, y + h * 0.12, ctx.measureText(title).width + 16 * u, h * 0.76);
        ctx.fillStyle = "#1b1c20";
      }
      ctx.fillText(title, from, middle + h * 0.03);
    }
  }
  const round = ctx.createLinearGradient(0, y, 0, y + h);
  for (const [at, color] of [[0, "rgba(255,255,255,.12)"], [0.16, "rgba(255,255,255,.2)"], [0.42, "rgba(255,255,255,0)"], [0.7, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.3)"]] as const)
    round.addColorStop(at, color);
  ctx.fillStyle = round;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** 캔버스에 쌓기 시작한다. done은 다 쌓였을 때 끝나고, stop을 부르면 그만둔다. */
export function playPoster(canvas: HTMLCanvasElement, poster: Poster, cat: SVGElement): { done: Promise<Blob | null>; stop: () => void } {
  let stopped = false;
  const run = async () => {
    const room = document.querySelector<HTMLElement>(".room")!;
    const style = getComputedStyle(room);
    const family = (face: string) => `${style.getPropertyValue(`--font-${face}`).trim()}, sans-serif`;
    // 글꼴이 글자 조각으로 나뉘어 있어, 그릴 글자를 알려 주고 받아 둔다
    const words = new Map<Look["face"], string>([["black", poster.big], ["gothic", ""]]);
    for (const { look, title, spine } of poster.books) {
      if (spine) continue;
      words.set(look.face, (words.get(look.face) ?? "") + title);
      words.set("gothic", words.get("gothic")! + look.author);
    }
    const plain = poster.heading + poster.footer + poster.lines.join("");
    const fonts = [...words].map(([face, text]) => document.fonts.load(`${WEIGHT[face]} 40px ${family(face)}`, text || "가"));
    fonts.push(document.fonts.load(`400 40px ${family("gothic")}`, plain + words.get("gothic")), document.fonts.load(`700 40px ${family("gothic")}`, plain));
    await Promise.allSettled(fonts);

    // 고양이가 앉을 자리를 남기고 쌓는다
    const top = 400;
    const seat = 110;
    const { scale: u, piles } = planPiles(
      poster.books.map((b) => b.look.width),
      { w: POSTER.w - SIDE * 2, h: FLOOR - top - seat },
      { w: BOOK_W, max: 2.9 },
    );
    const left = (POSTER.w - piles.length * BOOK_W * u) / 2;
    const placed: Placed[] = [];
    const tops: number[] = [];
    for (const [p, ids] of piles.entries()) {
      let y = FLOOR;
      for (const i of ids) {
        const book = poster.books[i];
        const [w, h] = [book.look.height * u, book.look.width * u];
        y -= h;
        // 손으로 쌓은 것처럼 조금씩 어긋나되, 같은 책은 늘 같은 자리에 놓인다
        const off = (([...book.id].reduce((n, ch) => (n * 31 + ch.codePointAt(0)!) % 997, 7) % 11) - 5) * u;
        const x = left + (p + 0.5) * BOOK_W * u - w / 2 + off * 0.8;
        placed.push({ ...book, x, y, w, h, photo: book.spine ? await load(book.spine) : null });
      }
      tops.push(y);
    }

    // 배경: 벽, 선반, 글
    const base = document.createElement("canvas");
    base.width = canvas.width = POSTER.w;
    base.height = canvas.height = POSTER.h;
    const paint = base.getContext("2d")!;
    const { read, close } = colorReader(room);
    const text = read("--text");
    const soft = read("--soft");
    const wall = paint.createLinearGradient(0, 0, 0, FLOOR);
    wall.addColorStop(0, read("--inside-top"));
    wall.addColorStop(0.3, read("--inside"));
    paint.fillStyle = wall;
    paint.fillRect(0, 0, POSTER.w, FLOOR);
    paint.fillStyle = read("--ply");
    paint.fillRect(0, FLOOR, POSTER.w, POSTER.h - FLOOR);
    const texture = await loadGrain(room.querySelector(".bookcase")!);
    if (texture) {
      paint.save();
      paint.beginPath();
      paint.rect(0, FLOOR, POSTER.w, POSTER.h - FLOOR);
      paint.clip();
      paint.drawImage(texture, 0, FLOOR, 1440, 480);
      paint.restore();
    }
    paint.fillStyle = read("--ply-light");
    paint.fillRect(0, FLOOR, POSTER.w, 5);
    const label = read("--label");
    close();

    paint.fillStyle = text;
    paint.font = `700 46px ${family("gothic")}`;
    paint.fillText(poster.heading, SIDE, 128);
    paint.font = `400 176px ${family("black")}`;
    paint.fillText(poster.big, SIDE - 6, 296);
    const after = SIDE + paint.measureText(poster.big).width + 34;
    paint.fillStyle = soft;
    poster.lines.forEach((line, i) => {
      const shown = fitText(paint, line, (s) => `400 ${s}px ${family("gothic")}`, 34, POSTER.w - after - SIDE);
      paint.fillText(shown, after, 288 - (poster.lines.length - 1 - i) * 50);
    });
    paint.fillStyle = label;
    paint.textAlign = "right";
    paint.fillText(fitText(paint, poster.footer, (s) => `700 ${s}px ${family("gothic")}`, 34, POSTER.w - SIDE * 2), POSTER.w - SIDE, 1306);
    // 더미마다 바닥 그림자
    paint.save();
    paint.filter = "blur(10px)";
    paint.fillStyle = "rgba(30, 18, 6, .4)";
    piles.forEach((_, p) => paint.fillRect(left + (p * BOOK_W + 12) * u, FLOOR - 6, (BOOK_W - 24) * u, 14));
    paint.restore();

    const last = piles.length - 1;
    const catU = Math.min(1.75, (150 * u) / CAT.w);
    const catArt = piles.length ? await loadSvg(cat, CAT.w * catU, CAT.h * catU) : null;
    const catX = left + (last + 0.5) * BOOK_W * u - (CAT.w * catU) / 2;
    const catY = tops[last] - CAT.h * catU + 1;

    const ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gap = Math.min(130, 1900 / placed.length);
    let landed = 0;
    const land = () => drawBook(paint, placed[landed++], u, family);
    await new Promise<void>((finish) => {
      let start = 0;
      const frame = (now: number) => {
        if (stopped) return finish();
        start ||= now;
        const time = still ? Infinity : now - start;
        while (landed < placed.length && time >= landed * gap + DROP_MS) land();
        ctx.drawImage(base, 0, 0);
        for (let i = landed; i < placed.length && time > i * gap; i++) {
          const t = (time - i * gap) / DROP_MS;
          ctx.globalAlpha = Math.min(1, t * 3);
          drawBook(ctx, { ...placed[i], y: placed[i].y - 220 * (1 - t * t) }, u, family);
        }
        ctx.globalAlpha = 1;
        const catTime = (time - (placed.length - 1) * gap - DROP_MS) / DROP_MS;
        if (catArt && catTime > 0) {
          const t = Math.min(1, catTime);
          ctx.globalAlpha = t;
          ctx.drawImage(catArt, catX, catY - 60 * (1 - t) ** 2, CAT.w * catU, CAT.h * catU);
          ctx.globalAlpha = 1;
        }
        if (catTime >= 1) finish();
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    return stopped ? null : new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  };
  return { done: run(), stop: () => void (stopped = true) };
}

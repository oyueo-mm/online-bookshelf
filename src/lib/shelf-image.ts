// 화면에 보이는 책장을 그림 파일로 옮겨 그린다. 자리와 글자는 화면에서 재고, 단추는 빼고 그린다.
"use client";

import { pickColumns } from "./columns";

const WIDTH = 1080;
/** 아이폰 사파리가 그릴 수 있는 캔버스 넓이 */
const MAX_AREA = 16_000_000;
const DARK = "30, 18, 6";

type Box = { x: number; y: number; w: number; h: number };
type Pen = { ctx: CanvasRenderingContext2D; box: (el: Element) => Box; color: (name: string) => string };

export function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

/** 화면의 SVG를 CSS 변수까지 풀어 그림으로 만든다. */
export function loadSvg(svg: SVGElement, w: number, h: number, viewBox = svg.getAttribute("viewBox")!) {
  const vars = getComputedStyle(svg);
  const copy = svg.cloneNode(true) as SVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.removeAttribute("style");
  copy.setAttribute("viewBox", viewBox);
  copy.setAttribute("width", String(w));
  copy.setAttribute("height", String(h));
  const text = copy.outerHTML.replace(/var\((--[a-z]+)\)/g, (_, name) => vars.getPropertyValue(name).trim());
  return load(`data:image/svg+xml,${encodeURIComponent(text)}`);
}

/** 나뭇결. 칠한 책장이면 null */
export function loadGrain(bookcase: Element) {
  const grain = /url\("(.+)"\)/.exec(getComputedStyle(bookcase).getPropertyValue("--grain"));
  return grain ? load(grain[1]) : Promise.resolve(null);
}

/** light-dark()까지 풀린 변수 색을 얻는다. 다 쓰면 close로 치운다. */
export function colorReader(room: Element) {
  const probe = room.appendChild(document.createElement("i"));
  const colors = new Map<string, string>();
  const read = (name: string) => {
    if (!colors.has(name)) {
      probe.style.color = `var(${name})`;
      colors.set(name, getComputedStyle(probe).color);
    }
    return colors.get(name)!;
  };
  return { read, close: () => probe.remove() };
}

const fill = ({ ctx }: Pen, style: string | CanvasGradient, { x, y, w, h }: Box) => {
  ctx.fillStyle = style;
  ctx.fillRect(x, y, w, h);
};

/** [위치, 색] 목록으로 그러데이션을 덮는다. */
function shade(pen: Pen, box: Box, stops: [number, string][], down = false) {
  const { x, y, w, h } = box;
  const g = pen.ctx.createLinearGradient(x, y, down ? x : x + w, down ? y + h : y);
  for (const [at, color] of stops) g.addColorStop(at, color);
  fill(pen, g, box);
}

/** 굵은 꼴이 없는 글꼴을 억지로 굵게 그리지 않게, 그 글꼴이 가진 굵기를 쓴다. */
function weightOf({ fontFamily, fontWeight }: CSSStyleDeclaration): string {
  const bare = (name: string) => name.trim().replace(/^["']|["']$/g, "");
  const family = bare(fontFamily.split(",")[0]);
  const weights = [...document.fonts].filter((f) => bare(f.family) === family).map((f) => f.weight.split(" ").map(Number));
  const has = weights.some(([low, high = low]) => low <= Number(fontWeight) && Number(fontWeight) <= high);
  return has || !weights.length ? fontWeight : String(weights[0][0]);
}

/** 화면에 놓인 글자를 한 자씩 같은 자리에 그린다. 세로쓰기의 로마자는 화면처럼 눕힌다. */
function letters({ ctx, box }: Pen, el: Element) {
  const style = getComputedStyle(el);
  const vertical = style.writingMode.startsWith("vertical");
  const range = document.createRange();
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  ctx.save();
  ctx.fillStyle = style.color;
  ctx.font = `${weightOf(style)} ${style.fontSize} ${style.fontFamily}`;
  ctx.textAlign = "center";
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: low } = ctx.measureText("가");
  while (walk.nextNode()) {
    const node = walk.currentNode as Text;
    let at = 0;
    for (const letter of node.data) {
      range.setStart(node, at);
      range.setEnd(node, (at += letter.length));
      if (!letter.trim()) continue;
      const { x, y, w, h } = box(range as unknown as Element);
      if (!w || !h) continue;
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      if (vertical && !/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af]/.test(letter)) ctx.rotate(Math.PI / 2);
      ctx.fillText(letter, 0, (up - low) / 2);
      ctx.restore();
    }
  }
  ctx.restore();
}

async function drawBook(pen: Pen, li: HTMLElement) {
  const { ctx, box } = pen;
  const face = li.querySelector<HTMLElement>(".spine, .cover")!;
  const at = box(face);
  const vars = getComputedStyle(face);
  const u = parseFloat(vars.width) / (Number(vars.getPropertyValue("--w")) || 1);
  const color = (name: string) => vars.getPropertyValue(name).trim();
  const photo = face.querySelector("img");
  const wish = li.dataset.own === "wish";
  const isCover = face.classList.contains("cover");

  ctx.save();
  if (isCover) {
    ctx.save();
    ctx.shadowColor = `rgba(${DARK}, 0.45)`;
    ctx.shadowBlur = 14;
    fill(pen, `rgba(${DARK}, ${wish ? 0.2 : 1})`, at);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.roundRect(at.x, at.y, at.w, at.h, 2);
  ctx.clip();
  if (wish) ctx.globalAlpha = 0.45;
  if (photo) {
    if (photo.complete && photo.naturalWidth) ctx.drawImage(photo, at.x, at.y, at.w, at.h);
  } else {
    fill(pen, color("--color"), at);
  }
  if (isCover) {
    const art = face.querySelector("svg");
    const drawn = art && (await loadSvg(art, at.w, at.h));
    if (drawn) ctx.drawImage(drawn, at.x, at.y, at.w, at.h);
    shade(pen, at, [[0, "rgba(0,0,0,.2)"], [0.025, "rgba(255,255,255,.22)"], [0.05, "rgba(0,0,0,.14)"], [0.09, "rgba(0,0,0,0)"]]);
    face.querySelectorAll(".cover-title, .cover-author").forEach((el) => letters(pen, el));
  } else {
    const kind = photo ? "photo" : face.dataset.style;
    if (kind === "cap") fill(pen, color("--accent"), { ...at, h: 21 * u });
    if (kind === "rules") {
      for (const top of [at.y + 9 * u, at.y + at.h - 12 * u]) {
        fill(pen, color("--accent"), { ...at, y: top, h: 1.4 * u });
        fill(pen, color("--accent"), { ...at, y: top + 3.6 * u, h: 1.4 * u });
      }
    }
    const title = face.querySelector(".spine-title");
    if (kind === "label" && title) fill(pen, getComputedStyle(title).backgroundColor, box(title));
    shade(pen, at, [[0, "rgba(0,0,0,.22)"], [0.14, "rgba(255,255,255,.18)"], [0.38, "rgba(255,255,255,0)"], [0.7, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.24)"]]);
    face.querySelectorAll(".spine-title, .spine-author").forEach((el) => letters(pen, el));
  }
  ctx.restore();

  if (wish) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = pen.color("--soft");
    ctx.strokeRect(at.x + 1, at.y + 1, at.w - 2, at.h - 2);
    ctx.restore();
  }
  if (li.dataset.reading === "reading") {
    const [x, y, w, h] = [at.x + at.w - 14, at.y - 12, 9, 17];
    ctx.fillStyle = "#e0392b";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w / 2, y + h * 0.78);
    ctx.lineTo(x, y + h);
    ctx.fill();
  }
}

/** 칸 이름과 선반 몇 단, 그 위의 책과 소품 */
async function drawSection(pen: Pen, section: Element) {
  const { ctx, box, color } = pen;
  const row = section.querySelector(".row")!;
  const name = section.querySelector(".name");
  if (name) {
    // 칸 이름은 스크롤을 따라다니므로 원래 자리로 돌려놓고 그린다
    const moved = section.querySelector(".section-head")!.getBoundingClientRect().top - section.getBoundingClientRect().top;
    ctx.save();
    ctx.translate(0, -moved);
    letters(pen, name);
    ctx.restore();
  }

  const at = box(row);
  const board = parseFloat(getComputedStyle(row.closest(".bookcase")!).borderLeftWidth);
  const books = [...row.querySelectorAll<HTMLElement>("[data-book]")];
  const step = books.length ? books[0].offsetHeight : at.h;
  for (let y = at.y; y < at.y + at.h - 1; y += step) {
    const inside = { ...at, y, h: step - board };
    fill(pen, color("--inside"), inside);
    shade(pen, inside, [[0, color("--inside-top")], [0.23, color("--inside")], [0.88, color("--inside")]], true);
    shade(pen, inside, [[0, `rgba(${DARK}, 0)`], [0.85, `rgba(${DARK}, 0)`], [1, `rgba(${DARK}, .18)`]], true);
    const edge = 9 / at.w;
    shade(pen, inside, [[0, `rgba(${DARK}, .3)`], [edge, `rgba(${DARK}, 0)`], [1 - edge, `rgba(${DARK}, 0)`], [1, `rgba(${DARK}, .3)`]]);
    fill(pen, color("--ply-light"), { ...at, y: y + step - board, h: 2 });
    fill(pen, `rgba(${DARK}, .25)`, { ...at, y: y + step - 1, h: 1 });
  }
  const prop = row.querySelector<HTMLElement>(".prop");
  const art = prop?.querySelector("svg");
  if (art && prop!.style.visibility !== "hidden") {
    const spot = box(art);
    // 스탠드 불빛처럼 그림 밖으로 나가는 부분까지 넉넉히 그린다
    const [, , w, h] = art.getAttribute("viewBox")!.split(" ").map(Number);
    const more = 40;
    const u = spot.w / w;
    const wide = { w: (w + more * 2) * u, h: (h + more) * u };
    const drawn = await loadSvg(art, wide.w, wide.h, `${-more} ${-more} ${w + more * 2} ${h + more}`);
    if (drawn) ctx.drawImage(drawn, spot.x - more * u, spot.y - more * u, wide.w, wide.h);
  }
  for (const li of books) {
    await drawBook(pen, li);
    if (li.dataset.reading !== "read") continue;
    const spot = box(li);
    ctx.fillStyle = "#d9a53a";
    ctx.strokeStyle = "rgba(60, 36, 8, .7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(spot.x + spot.w / 2, spot.y + spot.h - board / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** 책장 전체(sectionId가 null)나 한 칸을 PNG로 만든다. */
export async function shelfImage(sectionId: string | null, title: string, subtitle: string): Promise<Blob> {
  const room = document.querySelector<HTMLElement>(".room")!;
  const bookcase = room.querySelector<HTMLElement>(".bookcase")!;
  await document.fonts.ready;
  const sections = [...bookcase.querySelectorAll(":scope > section")].filter(
    (el) => !sectionId || el.querySelector<HTMLElement>(".row")!.dataset.section === sectionId,
  );

  const pad = 24;
  const head = 78;
  const foot = 26;
  const frame = bookcase.offsetWidth;
  const border = parseFloat(getComputedStyle(bookcase).borderLeftWidth);
  const heights = sections.map((el) => el.getBoundingClientRect().height);
  const columns = pickColumns(heights, frame);
  const tall = columns.map((ids) => ids.reduce((n, i) => n + heights[i], foot));
  const total = { w: (frame + pad) * columns.length + pad, h: head + Math.max(...tall) + pad * 1.4 };
  const scale = Math.min((WIDTH * Math.min(columns.length, 2)) / total.w, Math.sqrt(MAX_AREA / (total.w * total.h)));

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(total.w * scale);
  canvas.height = Math.round(total.h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / total.w, canvas.height / total.h);

  const { read: color, close } = colorReader(room);
  const penAt = (left: number, top: number): Pen => ({
    ctx,
    color,
    box: (el) => {
      const r = el.getBoundingClientRect();
      const from = origin.getBoundingClientRect();
      return { x: r.left - from.left + left, y: r.top - from.top + top, w: r.width, h: r.height };
    },
  });
  let origin: Element = bookcase;
  const pen = penAt(pad, head);

  try {
    fill(pen, color("--wall"), { x: 0, y: 0, ...total });
    const font = getComputedStyle(document.body).fontFamily;
    ctx.fillStyle = color("--text");
    ctx.font = `700 25px ${font}`;
    ctx.fillText(title, pad + 2, 37, frame - 4);
    ctx.fillStyle = color("--soft");
    ctx.font = `400 15px ${font}`;
    ctx.fillText(subtitle, pad + 2, 61, frame - 4);

    const texture = await loadGrain(bookcase);
    for (const [c, ids] of columns.entries()) {
      const wood = { x: pad + c * (frame + pad), y: head, w: frame, h: tall[c] };
      ctx.save();
      ctx.shadowColor = `rgba(${DARK}, 0.4)`;
      ctx.shadowBlur = 24 * scale;
      ctx.shadowOffsetY = 8 * scale;
      fill(pen, color("--ply"), wood);
      ctx.restore();
      if (texture) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(wood.x, wood.y, wood.w, wood.h);
        ctx.clip();
        for (let y = wood.y; y < wood.y + wood.h; y += 320) ctx.drawImage(texture, wood.x, y, 960, 320);
        ctx.restore();
      }
      ctx.strokeStyle = color("--ply-dark");
      ctx.lineWidth = 1;
      ctx.strokeRect(wood.x - 0.5, wood.y - 0.5, wood.w + 1, wood.h + 1);

      let top = head;
      for (const i of ids) {
        origin = sections[i];
        await drawSection(penAt(wood.x + border, top), sections[i]);
        top += heights[i];
      }
    }
  } finally {
    close();
  }
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no image"))), "image/png"));
}

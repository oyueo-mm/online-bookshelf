// 리드미 그림을 다시 만든다. 화면이나 책 모습이 바뀌면 이 명령만 돌리면 된다.
//   npm run readme:images            →  docs/readme/*.svg 전부
//   npm run readme:images hero spine →  고른 그림만
// Playwright는 이 명령에만 필요해 의존성에 넣지 않았다: npm i --no-save playwright && npx playwright install chromium
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const OUT = at("../../docs/readme/");

/** 휴대폰에서 따로 그리는 그림 */
const NARROW = /^(hero|screens|spine|out|woods|h-.+)$/;
const NAMES = ["hero", "button", "screens", "h-spine", "spine", "h-out", "out", "h-shelf", "card-face", "card-color", "card-status", "card-add", "card-find", "card-image", "woods", "h-next", "h-run"];
const only = process.argv.slice(2);

const server = await createServer({
  configFile: false,
  logLevel: "error",
  root: at(".."),
  resolve: {
    alias: {
      "@/lib/catalog/client": at("../preview/client.ts"),
      "@/lib/barcode-reader": at("../site/barcode-reader.ts"),
      "@": at("../../src"),
    },
  },
  server: { port: 0, fs: { allow: [at("../..")] } },
});
await server.listen();
const base = `http://localhost:${server.httpServer.address().port}`;
const browser = await chromium.launch({ args: ["--lang=ko-KR"], env: { ...process.env, LANGUAGE: "ko" } });

/** 예시 책이 꽂힌 실제 서비스 화면을 찍는다. */
async function shoot(theme) {
  const shots = {};
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: "reduce", locale: "ko-KR" });
  const take = async (name, clip) => {
    await page.evaluate(() => document.fonts.ready);
    shots[name] = await page.screenshot({ clip });
  };
  const open = async () => {
    await page.goto(`${base}/site/index.html`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "책 담기" }).waitFor();
    // 처음 온 사람에게만 보이는 안내는 그림에서 뺀다
    await page.addStyleTag({ content: ".welcome{display:none!important}" });
  };
  await open();
  await take("shelf");
  await page.getByRole("button", { name: /^이상한 나라의 앨리스/ }).click();
  await page.getByRole("dialog").waitFor();
  await page.getByLabel("다 읽은 날").fill("2026-12-20");
  await page.getByLabel("다 읽은 날").blur();
  await take("book");
  await open();
  await page.getByRole("button", { name: "책 담기" }).click();
  await page.getByRole("searchbox").fill("헤세");
  await page.getByRole("button", { name: "수레바퀴 아래서 담기" }).click();
  await page.getByRole("searchbox").blur();
  await take("add");
  const box = await page.getByRole("searchbox").boundingBox();
  await take("found", { x: 0, y: box.y - 14, width: 390, height: 250 });
  // 넓게 찍어 칩과 책이 한 그림에 들어오게 한다
  await page.setViewportSize({ width: 520, height: 800 });
  await open();
  await page.getByRole("button", { name: /^읽음/ }).click();
  const chip = await page.getByRole("button", { name: /^읽음/ }).boundingBox();
  await take("find", { x: 0, y: chip.y - 14, width: 520, height: 324 });
  await page.getByRole("button", { name: /^읽음/ }).click();
  await page.getByRole("button", { name: "이미지로 저장" }).click();
  const picture = page.getByAltText("저장할 책장 이미지");
  for (const [name, label] of [["image-all", "책장 전체"], ["image-one", "아끼는 책"]]) {
    const before = await picture.getAttribute("src", { timeout: 10_000 });
    if (label !== "책장 전체") {
      await page.getByLabel("저장할 곳").selectOption({ label });
      await page.waitForFunction((old) => {
        const now = document.querySelector('img[alt="저장할 책장 이미지"]')?.getAttribute("src");
        return now && now !== old;
      }, before);
    }
    const data = await picture.evaluate(async (img) => {
      const reader = new FileReader();
      reader.readAsDataURL(await (await fetch(img.src)).blob());
      await new Promise((done) => (reader.onload = done));
      return reader.result;
    });
    shots[name] = Buffer.from(data.split(",")[1], "base64");
  }
  await page.close();
  return shots;
}

// 끝난 모습이 기본값이라, 움직임을 끈 사람과 움직이지 않는 곳에서도 완성된 그림이 보인다
const CSS = {
  drop: "@keyframes drop{from{transform:translateY(-70px);opacity:0}}.drop{animation:drop .5s cubic-bezier(.3,1.35,.5,1) backwards}",
  shift: "@keyframes shift{0%,28%,100%{transform:translateX(var(--dx))}40%,90%{transform:none}}.shift{animation:shift 7s cubic-bezier(.4,0,.2,1) infinite}",
  first: "@keyframes first{0%,30%,98%,100%{opacity:1}36%,91%{opacity:0}}.first{opacity:0;animation:first 7s infinite}",
  last: "@keyframes last{0%,30%,98%,100%{opacity:0}36%,91%{opacity:1}}.last{animation:last 7s infinite}",
  cycle: "@keyframes cycle{0%,30%{opacity:1}34%,96%{opacity:0}100%{opacity:1}}.cycle{animation:cycle 10.5s infinite backwards}.cycle+.cycle{opacity:0}",
};

/** 책이 도는 모습은 각도마다 찍은 그림을 넘겨서 만든다. 책등에서 표지로 돌았다가 다시 돌아간다. */
function turn(i, n) {
  const step = 1 / n; // 도는 데 쓰는 1초를 나눈 것(전체 8초)
  const at = (sec) => `${((sec / 8) * 100).toFixed(2)}%`;
  const go = 1 + i * step;
  const back = 7 + (n - 1 - i) * step;
  const shown =
    i === n - 1 ? [[go, back + step]]
    : i === 0 ? [[0, go + step], [back, 8]]
    : [[go, go + step], [back, back + step]];
  const frames = shown.flatMap(([from, to]) => [`${at(from)}{opacity:1}`, to < 8 ? `${at(to)}{opacity:0}` : ""]);
  return `@keyframes t${i}{${i ? "0%{opacity:0}" : ""}${frames.join("")}}`;
}

/** 움직이는 것을 한 겹씩 떼어 찍고, 자리와 움직임을 적은 SVG 하나로 합친다. */
async function draw(page, name, narrow, theme) {
  await page.goto(`${base}/readme/index.html?scene=${name}${narrow ? "&narrow" : ""}`, { waitUntil: "networkidle" });
  await page.locator("#scene > *").first().waitFor();
  await page.evaluate(async (theme) => {
    document.documentElement.dataset.theme = theme;
    await document.fonts.ready;
    const style = document.createElement("style");
    style.textContent = `[data-solo] *{visibility:hidden!important}[data-solo] .solo,[data-solo] .solo *{visibility:visible!important}
      [data-ground] [data-layer],[data-ground] [data-layer] *{visibility:hidden!important}`;
    document.head.append(style);
  }, theme);

  const { size, layers } = await page.evaluate(() => {
    const scene = document.querySelector("#scene").getBoundingClientRect();
    const rect = (r, pad) => ({ x: Math.floor(r.x) - pad, y: Math.floor(r.y) - pad, width: Math.ceil(r.width) + 2 * pad + 1, height: Math.ceil(r.height) + 2 * pad + 1 });
    return {
      size: { x: 0, y: 0, width: Math.ceil(scene.width), height: Math.ceil(scene.height) },
      layers: [...document.querySelectorAll("[data-layer]")].map((el) => ({ ...el.dataset, box: rect((el.matches(".turning > *") ? el.firstElementChild : el).getBoundingClientRect(), el.tagName === "IMG" ? 0 : 6) })),
    };
  });

  // 화면 밖으로 나간 여백은 찍을 수 없으므로 장면 안으로 자른다
  const inside = (b) => {
    const x = Math.max(0, b.x), y = Math.max(0, b.y);
    return { x, y, width: Math.min(size.width, b.x + b.width) - x, height: Math.min(size.height, b.y + b.height) - y };
  };
  const image = async (box, attrs = "") => {
    const png = await page.screenshot({ clip: box, omitBackground: true });
    const webp = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
      canvas.getContext("2d").drawImage(img, 0, 0);
      return canvas.toDataURL("image/webp", 0.9);
    }, `data:image/png;base64,${png.toString("base64")}`);
    return `<image x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"${attrs} href="${webp}"/>`;
  };

  const root = page.locator("html");
  await root.evaluate((el) => (el.dataset.ground = ""));
  const parts = [await image(size)];
  await root.evaluate((el) => { delete el.dataset.ground; el.dataset.solo = ""; });
  for (const [i, { layer, dx, box, ...data }] of layers.entries()) {
    const [at, of] = [Number(data.at ?? 0), Number(data.of)];
    await page.evaluate((i) => document.querySelectorAll("[data-layer]").forEach((el, n) => el.classList.toggle("solo", n === i)), i);
    const u = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#scene")).getPropertyValue("--u")));
    const style =
      layer === "drop" ? `animation-delay:${at}ms`
      : layer === "shift" ? `--dx:${(dx * u).toFixed(1)}px`
      : layer === "cycle" ? `animation-delay:${(at * 10.5) / of - (at ? 10.5 : 0)}s`
      : layer === "turn" ? `animation:t${at} 8s step-end infinite${at < of - 1 ? ";opacity:0" : ""}`
      : "";
    parts.push(await image(inside(box), ` class="${layer}"${style && ` style="${style}"`}`));
  }
  const css = [...new Set(layers.map((l) => l.layer))].map((l) => CSS[l] ?? "").join("") +
    layers.filter((l) => l.layer === "turn").map((l) => turn(Number(l.at), Number(l.of))).join("");
  const file = [name, narrow && "m", theme].filter(Boolean).join("-") + ".svg";
  writeFileSync(
    OUT + file,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}">` +
      (css && `<style>${css}@media(prefers-reduced-motion:reduce){image{animation:none!important}}</style>`) +
      parts.join("") +
      "</svg>\n",
  );
}

try {
  mkdirSync(OUT, { recursive: true });
  const names = only.length ? only : NAMES;
  await Promise.all(
    ["light", "dark"].map(async (theme) => {
      const shots = await shoot(theme);
      const page = await browser.newPage({ viewport: { width: 834, height: 900 }, deviceScaleFactor: 2 });
      await page.route("**/shots/*.png", (route) =>
        route.fulfill({ contentType: "image/png", body: shots[route.request().url().match(/([\w-]+)\.png/)[1]] }),
      );
      for (const name of names) for (const narrow of NARROW.test(name) ? [false, true] : [false]) await draw(page, name, narrow, theme);
    }),
  );
  console.log(`ok: docs/readme/ (그림 ${names.length}종)`);
} finally {
  await browser.close();
  await server.close();
}

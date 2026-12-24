// 배포한 책장을 인터넷 없이도 연다. 화면은 늘 새것을 먼저 찾고, 끊겼을 때만 저장한 것을 쓴다.
// 책장과 사진은 여기서 다루지 않는다(localStorage와 IndexedDB에 있다).
const CACHE = "bookshelf-v1";
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

/** 처음 연 뒤 곧바로 인터넷이 끊겨도 열리게 화면과 그 파일을 미리 받아 둔다. */
async function prepare() {
  const cache = await caches.open(CACHE);
  await cache.add(new Request("./", { cache: "reload" }));
  const html = await (await cache.match("./")).text();
  await cache.addAll(html.match(/\.\/assets\/[^"]+/g) ?? []);
  await self.skipWaiting();
}

self.addEventListener("install", (event) => event.waitUntil(prepare()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const keep = async (request, response) => {
  // 글꼴 파일은 내용을 볼 수 없는 응답으로 올 수도 있다
  if (response.ok || response.type === "opaque") {
    try {
      await (await caches.open(CACHE)).put(request, response.clone());
    } catch {
      // 저장 공간이 꽉 차 담아 두지 못해도 받은 화면은 그대로 보여 준다
    }
  }
  return response;
};

/** 새 화면이 쓰지 않는 예전 파일을 치운다. */
async function sweep(page) {
  const html = await page.text();
  const cache = await caches.open(CACHE);
  for (const request of await cache.keys()) {
    const { origin, pathname } = new URL(request.url);
    const name = pathname.split("/").pop();
    // 바코드 판독기처럼 나중에 부르는 파일도 있어 화면 스크립트와 스타일만 견준다
    if (origin === location.origin && /^index-.+\.(js|css)$/.test(name) && !html.includes(name)) await cache.delete(request);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    event.respondWith(
      // 배포 직후 10분 동안 브라우저가 옛 화면을 그대로 쓰지 않게 서버에 새것이 있는지 묻는다
      fetch(request.url, { cache: "no-cache" }).then(
        async (response) => {
          if (response.ok) event.waitUntil(sweep(response.clone()));
          return keep(request, response);
        },
        async () => (await caches.match(request, { ignoreSearch: true })) ?? Response.error(),
      ),
    );
    return;
  }
  const mine = url.origin === location.origin && url.pathname.includes("/assets/");
  if (!mine && !FONT_HOSTS.includes(url.hostname)) return;
  // 이름에 내용 표시가 붙은 파일이라 한 번 받으면 바뀌지 않는다
  event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request).then((response) => keep(request, response))));
});

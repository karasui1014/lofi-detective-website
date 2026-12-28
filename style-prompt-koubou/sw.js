/* スタイルプロンプト工房 Service Worker
   ファイルを変えたら、CACHE の版と index.html の ?v= を上げること。 */
const PREFIX = "style-koubou-";
const CACHE = PREFIX + "v10";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./data.js",
  "./style-dictionary.js",
  "./instrument-techniques.js",
  "./prompt-words.js",
  "./prompt-core.js",
  "./wish-words.js",
  "./wish-sound.js",
  "./wish-core.js",
  "./picks-core.js",
  "./compare-core.js",
  "./lyrics-core.js",
  "./ai-core.js",
  "./app.js",
  "./techniques.js",
  "./start.js",
  "./provenance.js",
  "./manifest.webmanifest",
  "./favicon-32.png",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "../shared/ai-facts.js"
];

self.addEventListener("install", (e) => {
  // ブラウザの手元の古い控えではなく、必ず公開中のものを取りに行く
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});

/* 同じ場所（karasui1014.github.io）には、ほかのツールの控えもある。
   消してよいのは、自分の名前で始まる古い版だけ。 */
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* ネットワーク優先: 更新がすぐ届き、オフラインのときだけ控えで動く */
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const page = req.mode === "navigate";
  e.respondWith(
    (page ? fetch(req) : fetch(req, { cache: "no-cache" }))
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
        }
        return res;
      })
      .catch(async () => {
        const c = await caches.open(CACHE);
        // ?v= が違っても、同じファイルとして探す
        const hit = await c.match(req, { ignoreSearch: true }) || (page && await c.match("./index.html"));
        return hit || Response.error();
      })
  );
});

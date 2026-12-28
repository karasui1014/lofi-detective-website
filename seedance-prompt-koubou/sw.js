/* Service Worker ── 電波のない所でも開けるようにする(PWA) */
"use strict";

/* 中身を変えたらここの数字を必ず上げること（data.js の APP_VERSION、index.html の ?v= も一緒に）。
   名前の先頭は変えない。同じサイトのほかのツールの控えと見分けるための目印になっている。 */
const CACHE_PREFIX = "seedance-koubou-";
const CACHE_NAME = CACHE_PREFIX + "v11";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./data.js",
  "./words.js",
  "./core.js",
  "./store.js",
  "./builder.js",
  "./validator.js",
  "./check.js",
  "./explain.js",
  "./ai.js",
  "./app.js",
  "./provenance.js",
  "./manifest.webmanifest",
  "./favicon.svg"
];
/* 全ツール共通の事実。無くても画面は動くので、取れなくても入れ替えは止めない */
const SHARED = ["../shared/ai-facts.js"];

/* ブラウザ自身も10分ほどファイルをため込む（GitHub Pages の max-age）。
   それを飛ばして、必ず新しいものを取る */
const fresh = u => new Request(u, { cache: "reload" });

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS.map(fresh)).then(() => cache.addAll(SHARED.map(fresh)).catch(() => {})))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  /* 消すのは、この工房の古い版だけ。ほかのツールの控えには触らない */
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const key = url.origin + url.pathname;      /* ?v= や ?fresh= が付いていても、同じファイルとして扱う */

  /* ネットを先に見る。更新したファイルが、次に開いたときに必ず届くように */
  event.respondWith(
    fetch(req, { cache: "no-cache" }).then(res => {
      if (res && res.status === 200 && res.type === "basic") {
        const copy = res.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(c => c.put(key, copy)).catch(() => {}));
      }
      return res;
    }).catch(() => caches.open(CACHE_NAME).then(c =>
      c.match(key).then(hit => {
        if (hit) return hit;
        /* 画面の移動だけは入口に案内する。部品（JSやCSS）に HTML を返すと、画面が壊れて理由も分からなくなる */
        return req.mode === "navigate" ? c.match("./index.html").then(h => h || Response.error()) : Response.error();
      })
    ))
  );
});

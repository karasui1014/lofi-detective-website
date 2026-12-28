/*
 * 絵コンテツール（storyboard.html）だけのための Service Worker。
 * この sw.js の届く範囲はホームページ全体なので、絵コンテのファイル以外には手を出さない。
 * 絵コンテのファイルを1つでも変えたら、CACHE の数字を上げること。
 */
const CACHE = 'sb-gen-v10';
const ASSETS = [
  './storyboard.html',
  './storyboard-words.js',
  './storyboard-timing.js',
  './storyboard-engine.js',
  './storyboard-send.js',
  './storyboard-sketch.js',
  './storyboard-edit.js',
  './storyboard-board.js',
  './storyboard-desk.js',
  './shared/ai-facts.js',
  './manifest.json?v=4',
  './favicon.ico?v=4',
  './favicon.svg?v=4',
  './favicon-16.png?v=4',
  './favicon-32.png?v=4',
  './apple-touch-icon.png?v=4',
  './icon-192.png?v=4',
  './icon-512.png?v=4',
];
const MINE = new Set(ASSETS.map(a => new URL(a, self.location).href));

// cache: 'reload' を付けて、ブラウザが持っている古いファイルではなく、いまのファイルをためる
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// 同じドメインに、ほかのツールのキャッシュもある。自分の古い版（sb-gen-）だけを消す
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('sb-gen-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// いつもネットワークを先に見て、つながらないときだけ、ためておいたものを出す（新しい版が必ず届くように）。
// cache: 'no-cache' は「手元のファイルを使う前に、変わっていないか確かめる」という意味。
// 画面と .js の版がずれると動かなくなるので、どちらも同じように確かめる
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const page = e.request.url.replace(/[?#].*$/, '');
  const key = MINE.has(e.request.url) ? e.request.url : e.request.mode === 'navigate' && MINE.has(page) ? page : '';
  if (!key) return;
  e.respondWith(
    fetch(key, { cache: 'no-cache' }).then(res => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)));
      }
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match(key)).then(hit => hit || Response.error()))
  );
});

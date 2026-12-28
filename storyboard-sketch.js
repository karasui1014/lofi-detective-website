/*
 * 絵コンテツール：カットの下絵（鉛筆の線画）を描く。
 * 「何を・どこで・どの大きさで撮るか」が、文を読まなくても見分けられるようにする。
 * storyboard-engine.js の1カットを受け取り、SVG の中身（文字列）を返す。画面には触らない。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SB_SKETCH = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const W = 320; const H = 180;
const INK = '#2a1c0c';
const f = (n) => Number(n).toFixed(1).replace(/\.0$/, '');
const P = (d, w, o, fill) => `<path d="${d}" fill="${fill || 'none'}" stroke="${INK}" stroke-width="${w || 1.4}" opacity="${o || 0.75}" stroke-linecap="round" stroke-linejoin="round"/>`;
const L = (a, b, c, d, w, o) => P(`M${f(a)} ${f(b)}L${f(c)} ${f(d)}`, w, o);
const R = (x, y, w, h, s, o, fill) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill || 'none'}" stroke="${INK}" stroke-width="${s || 1.4}" opacity="${o || 0.75}"/>`;
const C = (x, y, r, s, o, fill) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill || 'none'}" stroke="${INK}" stroke-width="${s == null ? 1.4 : s}" opacity="${o || 0.75}"/>`;
const E = (x, y, a, b, s, o, fill) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(a)}" ry="${f(b)}" fill="${fill || 'none'}" stroke="${INK}" stroke-width="${s == null ? 1.4 : s}" opacity="${o || 0.75}"/>`;
const wash = (o, y, h) => `<rect x="0" y="${y || 0}" width="${W}" height="${h || H}" fill="${INK}" opacity="${o}"/>`;
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
/** 同じカットなら、いつも同じ場所に点や線を置く */
const spread = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/* ════ 場所 ════ */
const PLACES = {
  platform: (h) => L(0, h + 26, W, h + 26, 1.8) + L(0, h + 34, W, h + 34, 1, 0.5) + L(0, h - 48, W, h - 40, 2) + many(3, (i) => L(50 + i * 105, h - 46, 50 + i * 105, h + 26, 2)) + many(9, (i) => L(i * 38, H, 40 + i * 32, h + 40, 0.8, 0.35)),
  station: (h) => PLACES.platform(h) + R(120, h - 26, 80, 15, 1.2, 0.6) + C(228, h - 20, 9, 1.4),
  train: (h) => R(18, h - 42, 78, 44, 1.8) + R(121, h - 42, 78, 44, 1.8) + R(224, h - 42, 78, 44, 1.8) + L(0, h + 18, W, h + 18, 2) + many(5, (i) => C(40 + i * 60, h - 56, 5, 1.2, 0.6) + L(40 + i * 60, 0, 40 + i * 60, h - 61, 1, 0.5)),
  sea: (h) => L(0, h, W, h, 1.8) + many(6, (i) => P(`M${20 + i * 50} ${h + 12 + (i % 3) * 14}q12 -5 24 0t24 0`, 1.1, 0.5)),
  beach: (h) => PLACES.sea(h - 6) + P(`M0 ${h + 42}Q90 ${h + 24} 180 ${h + 40}T320 ${h + 34}`, 1.6),
  road: (h) => L(0, h, W, h, 1.2, 0.5) + P(`M20 ${H}L152 ${h}M300 ${H}L168 ${h}`, 1.8) + many(4, (i) => L(160, h + 8 + i * i * 6 + i * 6, 160, h + 14 + i * i * 7 + i * 7, 1 + i * 0.6, 0.6)) + L(262, h - 52, 262, h + 22, 1.8) + L(262, h - 52, 246, h - 50, 1.6),
  highway: (h) => PLACES.road(h) + L(0, h + 12, 128, h + 2, 1.2, 0.6) + L(W, h + 12, 192, h + 2, 1.2, 0.6),
  city: (h) => many(9, (i) => { const x = i * 37 - 6; const t = 26 + spread(i, 3) * 48; return R(x, h - t, 30, t + 6, 1.3, 0.6) + many(4, (k) => (spread(i, k + 7) > 0.4 ? R(x + 6 + (k % 2) * 12, h - t + 8 + Math.floor(k / 2) * 14, 5, 6, 0.8, 0.5) : '')); }) + L(0, h + 6, W, h + 6, 1.6),
  alley: () => P(`M0 0L112 62L112 128L0 ${H}M320 0L208 62L208 128L320 ${H}M112 128L208 128`, 1.6) + R(30, 40, 34, 34, 1.2, 0.5) + R(262, 46, 30, 30, 1.2, 0.5) + L(208, 78, 190, 78, 1.4),
  room: () => P(`M0 0L64 34L64 128L0 ${H}M320 0L256 34L256 128L320 ${H}M64 128L256 128M64 34L256 34`, 1.4, 0.6) + R(172, 50, 58, 46, 1.6) + L(201, 50, 201, 96, 1) + L(172, 73, 230, 73, 1),
  window: () => R(96, 18, 128, 104, 2) + L(160, 18, 160, 122, 1.4) + L(96, 70, 224, 70, 1.4) + L(84, 124, 236, 124, 2) + P('M96 14Q82 70 92 126M224 14Q238 70 228 126', 1.4, 0.6),
  classroom: () => R(74, 22, 172, 50, 1.8) + L(0, 98, W, 98, 1.2, 0.5) + many(3, (i) => R(34 + i * 92, 112, 58, 7, 1.6) + L(40 + i * 92, 119, 40 + i * 92, 146, 1.4) + L(86 + i * 92, 119, 86 + i * 92, 146, 1.4)),
  stage: () => P(`M70 0L30 ${H - 34}M100 0L120 ${H - 34}M250 0L290 ${H - 34}M220 0L200 ${H - 34}`, 1.1, 0.4) + L(0, H - 34, W, H - 34, 2) + many(12, (i) => C(12 + i * 27, H - 12 - (i % 2) * 6, 8, 1.3, 0.55)) + many(4, (i) => R(62 + i * 60, 0, 16, 9, 1.4)),
  mountain: (h) => P(`M0 ${h}L62 ${h - 50}L104 ${h - 16}L168 ${h - 72}L232 ${h - 10}L268 ${h - 38}L320 ${h}`, 1.6) + P(`M150 ${h - 56}l10 8l8 -7l10 8`, 1.1, 0.6) + L(0, h, W, h, 1.4),
  desert: (h) => P(`M0 ${h + 6}Q60 ${h - 26} 118 ${h - 4}Q176 ${h - 38} 246 ${h - 2}Q284 ${h - 16} 320 ${h - 6}`, 1.7) + P(`M118 ${h - 4}Q150 ${h + 14} 128 ${h + 40}M0 ${h + 46}Q110 ${h + 14} 214 ${h + 38}T320 ${h + 26}`, 1.4, 0.6) + many(4, (i) => P(`M${196 + i * 24} ${h + 50 + (i % 2) * 7}q9 -5 18 0`, 1, 0.45)),
  lake: (h) => P(`M0 ${h}L58 ${h - 34}L96 ${h - 12}L150 ${h - 46}L214 ${h - 8}L262 ${h - 26}L320 ${h}`, 1.4, 0.6) + L(0, h, W, h, 1.8) + P(`M58 ${h + 6}L74 ${h + 26}M150 ${h + 6}L170 ${h + 34}M262 ${h + 5}L250 ${h + 20}`, 1, 0.35) + many(4, (i) => E(160, h + 50, 26 + i * 26, 4 + i * 4, 1, 0.45 - i * 0.07)),
  ruins: (h) => L(0, h + 24, W, h + 24, 1.6) + P(`M40 ${h + 24}V${h - 40}L52 ${h - 50}L60 ${h - 36}V${h + 24}M112 ${h + 24}V${h - 8}L122 ${h - 16}L134 ${h - 4}V${h + 24}M206 ${h + 24}V${h - 52}H266V${h - 34}L256 ${h - 24}L262 ${h - 10}V${h + 24}M222 ${h + 24}V${h - 12}Q234 ${h - 28} 246 ${h - 12}V${h + 24}`, 1.8) + many(7, (i) => P(`M${20 + i * 44} ${h + 38 + (i % 3) * 9}l7 -7l9 3l3 6z`, 1.1, 0.5)),
  castle: (h) => L(0, h + 24, W, h + 24, 1.6) + P(`M70 ${h + 24}V${h - 24}H250V${h + 24}M70 ${h - 24}V${h - 32}h14v8h14v-8h14v8h14v-8h14v8h14v-8h14v8h14v-8h14v8h14v-8h14v8h26M48 ${h + 24}V${h - 54}H84V${h - 32}M236 ${h - 24}V${h - 54}H272V${h + 24}M44 ${h - 54}L66 ${h - 78}L88 ${h - 54}ZM232 ${h - 54}L254 ${h - 78}L276 ${h - 54}Z`, 1.6) + P(`M142 ${h + 24}V${h + 2}Q160 ${h - 16} 178 ${h + 2}V${h + 24}`, 1.8),
  hall: () => P(`M0 0L52 26L52 122L0 ${H}M320 0L268 26L268 122L320 ${H}M52 122L268 122M52 26L268 26`, 1.4, 0.6) + many(5, (i) => R(76 + i * 38, 30, 20, 5, 1.2, 0.6) + P(`M${80 + i * 38} 35L${70 + i * 38} 122M${92 + i * 38} 35L${102 + i * 38} 122`, 0.8, 0.16)) + many(4, (i) => L(52 - i * 15, 122 + i * 17, 268 + i * 15, 122 + i * 17, 0.9, 0.3)),
  forest: (h) => many(8, (i) => { const x = 14 + i * 42; const t = 60 + spread(i, 5) * 34; return P(`M${x} ${h + 22}L${x} ${h - t + 24}M${x - 18} ${h - 10}L${x} ${h - t}L${x + 18} ${h - 10}`, 1.4, 0.6); }) + L(0, h + 22, W, h + 22, 1.4),
  field: (h) => P(`M0 ${h + 4}Q90 ${h - 12} 170 ${h}T320 ${h - 4}`, 1.5) + many(26, (i) => P(`M${6 + i * 12.4} ${h + 34 + (i % 3) * 13}q2 -10 5 -14`, 1, 0.5)),
  park: (h) => PLACES.field(h) + P(`M262 ${h + 22}L262 ${h - 26}`, 2.4) + C(262, h - 42, 24, 1.5, 0.65),
  bridge: (h) => L(0, h + 20, W, h + 8, 2) + L(0, h - 6, W, h - 16, 1.6) + many(12, (i) => L(8 + i * 28, h + 20 - i * 1.05, 8 + i * 28, h - 6 - i * 0.9, 1.1, 0.6)) + many(4, (i) => P(`M${30 + i * 76} ${h + 48}q12 -4 24 0`, 1, 0.45)),
  rooftop: (h) => PLACES.city(h - 14) + wash(0, 0, 0) + many(17, (i) => L(i * 20, h + 2, i * 20, h + 34, 1, 0.6)) + L(0, h + 2, W, h + 2, 1.8) + L(0, h + 34, W, h + 34, 1.8),
  shop: (h) => R(60, h - 54, 200, 80, 1.8) + R(60, h - 54, 200, 14, 1.4) + R(76, h - 30, 70, 50, 1.2, 0.6) + R(166, h - 30, 34, 56, 1.4) + L(0, h + 26, W, h + 26, 1.6),
  shrine: (h) => P(`M96 ${h + 26}L102 ${h - 40}M224 ${h + 26}L218 ${h - 40}M76 ${h - 44}Q160 ${h - 34} 244 ${h - 44}M90 ${h - 22}L230 ${h - 22}`, 2.6) + L(0, h + 26, W, h + 26, 1.4) + many(5, (i) => L(130 - i * 8, h + 30 + i * 7, 190 + i * 8, h + 30 + i * 7, 1, 0.5)),
  car: () => P(`M0 118Q160 92 320 118L320 ${H}L0 ${H}Z`, 1.8, 0.8) + P('M34 0L58 100M286 0L262 100', 2) + E(96, 142, 38, 24, 2.4) + R(130, 6, 60, 16, 1.6) + P('M160 100L150 60M160 100L170 60', 1, 0.5),
  space: () => many(46, (i) => C(spread(i, 1) * W, spread(i, 2) * H, 0.7 + spread(i, 3), 0, 0.7, INK)) + C(246, 52, 22, 1.6) + E(246, 52, 36, 7, 1.2, 0.6),
  sky: (h) => many(3, (i) => P(`M${34 + i * 96} ${46 + (i % 2) * 30}q8 -16 24 -10q10 -12 24 0q16 0 14 12z`, 1.3, 0.55)) + L(0, h + 60, W, h + 60, 1.2, 0.5),
};
const PLACE_OF = [
  [/^platform/, 'platform'], [/station/, 'station'], [/train|bus$/, 'train'], [/free-(?:band|studio)/, 'hall'], [/desert|oasis/, 'desert'], [/^lake$/, 'lake'], [/ruins|battlefield/, 'ruins'], [/castle/, 'castle'],
  [/beach|island|tropics/, 'beach'], [/sea|breakwater|lighthouse|river|port|harbor|ship|pool|underwater|sunken|waterfall|aquarium/, 'sea'],
  [/drive|car$|taxi/, 'car'], [/highway/, 'highway'], [/alley/, 'alley'], [/rooftop/, 'rooftop'], [/city|crossing|neon|tower|suburb|town/, 'city'], [/bridge/, 'bridge'], [/road|street|slope|hill|stairs/, 'road'],
  [/window/, 'window'], [/class|school(?!yard)|library/, 'classroom'], [/livehouse|club|theater|karaoke|circus|studio/, 'stage'], [/deepforest|forest/, 'forest'], [/mountain|snowfield|northland/, 'mountain'],
  [/meadow|flowerfield|ricefield|schoolyard|field|garden/, 'field'], [/park|zoo|amusement/, 'park'], [/konbini|cafe|bar$|shop|market|restaurant|diner/, 'shop'], [/shrine|temple|church/, 'shrine'],
  [/space|moonland|mars/, 'space'], [/abovecloud|sky/, 'sky'],
];
const placeKind = (c) => { const hit = PLACE_OF.find(([re]) => re.test(c.placeId)); return hit ? hit[1] : /部屋|室|家|館|店|屋/.test(c.place.ja) ? 'room' : 'road'; };
const INSIDE = { train: 1, room: 1, window: 1, classroom: 1, stage: 1, hall: 1, car: 1 };

/** 空の様子。夜は暗く塗り、星は点で打つ */
function skyOf(c, kind, h) {
  if (INSIDE[kind]) return c.time === 'night' ? wash(0.13) : '';
  if (kind === 'space') return wash(0.2);
  if (c.time === 'night') return wash(0.2) + many(12, (i) => C(spread(i, c.i + 1) * W, spread(i, c.i + 9) * h * 0.6, 0.9, 0, 0.55, INK)) + (c.weather ? '' : `<path d="M58 22a13 13 0 1 0 10 21a10.5 10.5 0 0 1 -10 -21z" fill="#fdf8ec" stroke="${INK}" stroke-width="1.2" opacity=".9"/>`);
  if (c.weather) return many(7, (i) => L(i * 52 - 10, 14 + (i % 3) * 9, i * 52 + 34, 14 + (i % 3) * 9, 1, 0.3));
  if (c.time === 'noon') return C(276, 28, 11, 1.4, 0.6) + many(8, (i) => { const a = (i * Math.PI) / 4; return L(276 + Math.cos(a) * 15, 28 + Math.sin(a) * 15, 276 + Math.cos(a) * 21, 28 + Math.sin(a) * 21, 1.1, 0.5); });
  if (c.time === 'morning') return C(276, 46, 10, 1.4, 0.55) + many(3, (i) => L(262 - i * 8, 58 + i * 9, 232 - i * 12, 74 + i * 15, 1, 0.35));
  // 夜明けと夕方は、地平線に半分だけ出た太陽
  return P(`M${c.time === 'dawn' ? 236 : 84} ${h}a22 22 0 0 1 44 0`, 1.6, 0.7) + many(4, (i) => L(0, h - 12 - i * 11, W, h - 12 - i * 11, 0.9, 0.16 + (c.time === 'dusk' ? 0.1 : 0)));
}
function weatherOf(c) {
  if (c.weather === 'rain') return many(34, (i) => { const x = spread(i, 4) * (W + 20); const y = spread(i, 6) * H; return L(x, y, x - 5, y + 15, 1, 0.42); });
  if (c.weather === 'snow') return many(34, (i) => C(spread(i, 4) * W, spread(i, 6) * H, 1.2 + spread(i, 8) * 1.3, 1, 0.5, '#fdf8ec'));
  return '';
}

/* ════ 人物 ════ */
const SKIN = '#fdf8ec';
const body = (d, w) => P(d, w || 2, 0.9, SKIN);
function pose(ja) {
  if (/走/.test(ja)) return 'run';
  if (/跳ね|とび|跳ぶ|ジャンプ/.test(ja)) return 'jump';
  if (/おど|踊|回る|ふみこみ|腕を大きく|両手を広げ|両腕/.test(ja)) return 'open';
  if (/座|腰かけ|しゃがみ|しゃがん|うずくま|ひざを/.test(ja)) return 'sit';
  if (/歩/.test(ja)) return 'walk';
  if (/のばす|伸ばす|上げ|ふる|振|かざす|呼び/.test(ja)) return 'reach';
  return 'stand';
}
/** 全身。x は中心、y は足もと、s は背の高さ */
function person(x, y, s, how, fill) {
  const u = s / 8; const hd = (hx, hy) => C(hx, hy, u * 0.95, 2, 0.92, fill || SKIN) + P(`M${f(hx - u)} ${f(hy - u * 0.2)}Q${f(hx - u * 0.7)} ${f(hy - u * 1.5)} ${f(hx + u * 0.3)} ${f(hy - u * 1.1)}Q${f(hx + u * 1.2)} ${f(hy - u)} ${f(hx + u)} ${f(hy)}`, 1.8, 0.9, INK);
  const top = y - s;
  const line = (d) => P(d, Math.max(1.6, u * 0.42), 0.9);
  const torso = (cx, ty, by, lean) => P(`M${f(cx - u * 0.9 + (lean || 0))} ${f(ty)}L${f(cx + u * 0.9 + (lean || 0))} ${f(ty)}L${f(cx + u * 0.8)} ${f(by)}L${f(cx - u * 0.8)} ${f(by)}Z`, 1.8, 0.92, fill || SKIN);
  const ty = top + u * 2.1; const by = top + u * 4.9;
  if (how === 'run') return line(`M${f(x)} ${f(by)}L${f(x + u * 2)} ${f(by + u * 0.9)}L${f(x + u * 1.6)} ${f(y - u * 0.4)}M${f(x)} ${f(by)}L${f(x - u * 1.2)} ${f(by + u * 1.6)}L${f(x - u * 3)} ${f(by + u * 1.4)}M${f(x + u * 0.8)} ${f(ty + u * 0.3)}L${f(x + u * 2.3)} ${f(ty + u * 1.7)}L${f(x + u * 3.2)} ${f(ty + u * 0.6)}M${f(x + u * 0.3)} ${f(ty + u * 0.3)}L${f(x - u * 1.5)} ${f(ty + u * 1.4)}L${f(x - u * 1.3)} ${f(ty + u * 2.7)}`) + torso(x, ty, by, u * 0.6) + hd(x + u * 0.9, top + u) + many(3, (i) => L(x - u * (4 + i * 0.6), ty + u * i * 1.4, x - u * (6 + i * 0.6), ty + u * i * 1.4, 1, 0.4));
  if (how === 'sit') return line(`M${f(x)} ${f(by + u)}L${f(x + u * 2.3)} ${f(by + u * 0.9)}L${f(x + u * 2.3)} ${f(y)}M${f(x + u * 0.7)} ${f(ty + u * 1.3)}L${f(x + u * 1.9)} ${f(by + u * 0.6)}`) + torso(x, ty + u, by + u) + hd(x + u * 0.1, top + u * 1.9) + L(x - u * 2.2, by + u * 1.5, x + u * 2, by + u * 1.5, 1.4, 0.6);
  const legs = how === 'walk' ? `M${f(x)} ${f(by)}L${f(x + u * 1.2)} ${f(y)}M${f(x)} ${f(by)}L${f(x - u * 1.2)} ${f(y)}` : how === 'jump' ? `M${f(x - u * 0.3)} ${f(by)}L${f(x - u * 1.6)} ${f(by + u * 1.2)}L${f(x - u * 1.1)} ${f(y - u * 0.7)}M${f(x + u * 0.3)} ${f(by)}L${f(x + u * 1.6)} ${f(by + u * 1.2)}L${f(x + u * 1.2)} ${f(y - u * 0.7)}` : how === 'open' ? `M${f(x - u * 0.3)} ${f(by)}L${f(x - u * 1.4)} ${f(y)}M${f(x + u * 0.3)} ${f(by)}L${f(x + u * 1.4)} ${f(y)}` : `M${f(x - u * 0.4)} ${f(by)}L${f(x - u * 0.5)} ${f(y)}M${f(x + u * 0.4)} ${f(by)}L${f(x + u * 0.5)} ${f(y)}`;
  const arms = how === 'open' || how === 'jump' ? `M${f(x - u * 0.8)} ${f(ty + u * 0.3)}L${f(x - u * 3.1)} ${f(ty - u * 0.9)}M${f(x + u * 0.8)} ${f(ty + u * 0.3)}L${f(x + u * 3.1)} ${f(ty - u * 0.9)}` : how === 'reach' ? `M${f(x - u * 0.8)} ${f(ty + u * 0.3)}L${f(x - u * 1.2)} ${f(by)}M${f(x + u * 0.8)} ${f(ty + u * 0.3)}L${f(x + u * 3)} ${f(ty - u * 1.2)}` : `M${f(x - u * 0.8)} ${f(ty + u * 0.3)}L${f(x - u * 1.3)} ${f(by + u * 0.2)}M${f(x + u * 0.8)} ${f(ty + u * 0.3)}L${f(x + u * 1.3)} ${f(by + u * 0.2)}`;
  return line(legs) + line(arms) + torso(x, ty, by) + hd(x, top + u);
}
/** 上半身。r は頭の半径 */
function bust(x, y, r, o) {
  const back = o.back; const closed = /目を閉じ|ふせ|うつむ|眠/.test(o.ja); const up = /見上げ|上げる|空を/.test(o.ja); const smile = /笑|ほほえ/.test(o.ja); const sing = o.sing || /歌|呼び|叫/.test(o.ja);
  const dy = up ? -r * 0.14 : /うつむ|ふせ/.test(o.ja) ? r * 0.18 : 0;
  let s = body(`M${f(x - r * 2.5)} ${H + 6}Q${f(x - r * 2.3)} ${f(y + r * 1.75)} ${f(x - r * 0.45)} ${f(y + r * 1.4)}L${f(x + r * 0.45)} ${f(y + r * 1.4)}Q${f(x + r * 2.3)} ${f(y + r * 1.75)} ${f(x + r * 2.5)} ${H + 6}Z`, 2.4) + body(`M${f(x - r * 0.4)} ${f(y + r * 0.8)}L${f(x - r * 0.4)} ${f(y + r * 1.5)}L${f(x + r * 0.4)} ${f(y + r * 1.5)}L${f(x + r * 0.4)} ${f(y + r * 0.8)}Z`, 1.8);
  s += E(x, y, r * 0.86, r * 1.05, 2.4, 0.92, SKIN);
  if (back) return s + P(`M${f(x - r * 0.98)} ${f(y + r * 0.75)}Q${f(x - r * 1.25)} ${f(y - r * 1.25)} ${f(x)} ${f(y - r * 1.25)}Q${f(x + r * 1.25)} ${f(y - r * 1.25)} ${f(x + r * 0.98)} ${f(y + r * 0.75)}Q${f(x)} ${f(y + r * 1.05)} ${f(x - r * 0.98)} ${f(y + r * 0.75)}Z`, 2, 0.88, INK);
  s += P(`M${f(x - r * 0.95)} ${f(y + r * 0.35)}Q${f(x - r * 1.25)} ${f(y - r * 1.3)} ${f(x)} ${f(y - r * 1.25)}Q${f(x + r * 1.25)} ${f(y - r * 1.3)} ${f(x + r * 0.95)} ${f(y + r * 0.35)}Q${f(x + r * 0.85)} ${f(y - r * 0.45)} ${f(x + r * 0.3)} ${f(y - r * 0.62)}Q${f(x - r * 0.3)} ${f(y - r * 0.2)} ${f(x - r * 0.8)} ${f(y - r * 0.4)}Z`, 1.8, 0.88, INK);
  const ey = y + r * 0.08 + dy;
  s += closed ? P(`M${f(x - r * 0.52)} ${f(ey)}q${f(r * 0.17)} ${f(r * 0.13)} ${f(r * 0.34)} 0M${f(x + r * 0.18)} ${f(ey)}q${f(r * 0.17)} ${f(r * 0.13)} ${f(r * 0.34)} 0`, 2) : E(x - r * 0.35, ey, r * 0.1, r * 0.16, 1, 0.92, INK) + E(x + r * 0.35, ey, r * 0.1, r * 0.16, 1, 0.92, INK);
  s += sing ? E(x, y + r * 0.6 + dy, r * 0.17, r * 0.2, 1.8, 0.9, '#8a7760') : P(`M${f(x - r * 0.2)} ${f(y + r * 0.6 + dy)}q${f(r * 0.2)} ${f(smile ? r * 0.2 : r * 0.03)} ${f(r * 0.4)} 0`, 1.8);
  return s;
}
function profile(x, y, r) {
  return body(`M${f(x - r * 2.1)} ${H + 6}Q${f(x - r * 1.7)} ${f(y + r * 1.7)} ${f(x - r * 0.5)} ${f(y + r * 1.35)}L${f(x + r * 0.2)} ${f(y + r * 1.3)}Q${f(x + r * 1.1)} ${f(y + r * 1.9)} ${f(x + r * 1.2)} ${H + 6}Z`, 2.4)
    + body(`M${f(x - r * 0.4)} ${f(y - r)}Q${f(x + r * 0.7)} ${f(y - r * 1.05)} ${f(x + r * 0.76)} ${f(y - r * 0.2)}L${f(x + r * 1.02)} ${f(y + r * 0.2)}L${f(x + r * 0.78)} ${f(y + r * 0.32)}L${f(x + r * 0.76)} ${f(y + r * 0.72)}Q${f(x + r * 0.6)} ${f(y + r * 1.02)} ${f(x + r * 0.15)} ${f(y + r * 0.92)}L${f(x + r * 0.15)} ${f(y + r * 1.4)}L${f(x - r * 0.6)} ${f(y + r * 1.45)}Z`, 2.2)
    + P(`M${f(x + r * 0.66)} ${f(y - r * 0.52)}Q${f(x + r * 0.5)} ${f(y - r * 1.35)} ${f(x - r * 0.4)} ${f(y - r * 1.22)}Q${f(x - r * 1.5)} ${f(y - r)} ${f(x - r * 1.05)} ${f(y + r * 0.9)}Q${f(x - r * 0.5)} ${f(y + r * 0.95)} ${f(x - r * 0.35)} ${f(y + r * 0.2)}Q${f(x + r * 0.1)} ${f(y - r * 0.5)} ${f(x + r * 0.66)} ${f(y - r * 0.52)}Z`, 1.8, 0.88, INK) + L(x + r * 0.46, y - r * 0.02, x + r * 0.66, y + r * 0.02, 2.2, 0.9);
}
const hand = (x, y, s, flip) => { const k = flip ? -1 : 1; const X = (n) => f(x + n * s * k); const Y = (n) => f(y + n * s); return body(`M${X(-3.4)} ${Y(1.5)}L${X(-1.2)} ${Y(0.8)}Q${X(-0.4)} ${Y(-0.6)} ${X(0.9)} ${Y(-0.7)}L${X(2.4)} ${Y(-0.5)}Q${X(2.8)} ${Y(-0.2)} ${X(2.4)} ${Y(0)}L${X(1.4)} ${Y(0.1)}L${X(2.2)} ${Y(0.4)}Q${X(2.4)} ${Y(0.8)} ${X(1.9)} ${Y(0.9)}L${X(1.2)} ${Y(0.8)}Q${X(1.6)} ${Y(1.5)} ${X(0.8)} ${Y(1.5)}Q${X(-0.6)} ${Y(2.1)} ${X(-1.4)} ${Y(1.9)}L${X(-3.4)} ${Y(3)}Z`, 2.2); };

/* ════ 小道具（中心 0,0・大きさ 1 で描き、あとで拡大する） ════ */
/** 翼を広げた影の形。竜だと分かるように、長い首と尾をつける */
const DRAGON = () => P('M-6 8Q-34 -34 -74 -30Q-62 -18 -60 -4Q-48 -10 -40 4Q-28 -2 -18 14Q-40 26 -58 46Q-26 36 -4 22Q10 30 26 20Q40 8 44 -12L58 -10L70 -20L58 -30L44 -32Q34 -30 32 -14Q26 -2 14 2Q26 -34 66 -46Q34 -56 4 -34Q-4 -20 -6 8Z', 2, 0.88, '#6d5a41') + C(56, -22, 1.6, 1, 1, SKIN);
/** 四本足の動物。耳と尾の形だけを変える */
const BEAST = (ears, tail, coat) => P('M-34 34V8Q-34 -8 -14 -8H12Q14 -22 26 -26L40 -20L46 -10L34 -4Q30 6 28 10V34H20V14H-22V34Z', 2.2, 0.9, coat || SKIN) + P(ears, 2, 0.9, coat || SKIN) + P(tail, 2.4, 0.9) + C(32, -17, 1.6, 1, 0.9, INK);
const THINGS = [
  [/恐竜/, () => P('M-60 26Q-34 20 -22 0Q-14 -14 4 -18Q8 -44 26 -46H48L52 -34L32 -30Q28 -10 18 6L20 34H10L6 16H-4L-6 34H-16L-18 14Q-34 28 -60 26Z', 2.2, 0.9, SKIN) + P('M20 -10L32 -6L30 0', 2) + C(34, -40, 1.8, 1, 0.9, INK)],
  [/竜|ドラゴン|龍/, DRAGON],
  [/剣|刃|刀/, () => `<g transform="rotate(24)">${P('M-5 14L-4 -44L0 -56L4 -44L5 14Z', 2.2, 0.9, SKIN)}${L(0, 10, 0, -46, 1, 0.5)}${P('M-20 14H20V20H-20ZM-4 20H4V40H-4Z', 2.2, 0.9, SKIN)}${C(0, 44, 5, 2, 0.9, SKIN)}</g>`],
  [/羽根|羽毛|翼/, () => `<g transform="rotate(28)">${P('M0 46Q-26 14 -16 -18Q-8 -44 6 -52Q24 -20 14 14Q10 32 0 46Z', 2, 0.9, SKIN)}${L(0, 58, 4, -44, 1.6, 0.8)}${P('M2 -20L-13 -10M2 -4L-16 8M2 12L-13 24M3 -26L15 -16M3 -8L17 2M2 8L13 18', 1, 0.5)}</g>`],
  [/旗/, () => L(-34, -48, -34, 52, 3, 0.9) + P('M-34 -46Q-10 -58 10 -44T48 -46V-6Q28 6 8 -6T-34 -6Z', 2.2, 0.9, SKIN) + P('M-24 -30Q-6 -40 12 -28T40 -30', 1, 0.45)],
  [/ペンギン/, () => P('M0 -40Q22 -38 20 -8Q28 10 18 34H-18Q-28 10 -20 -8Q-22 -38 0 -40Z', 2.2, 0.9, '#6d5a41') + P('M0 -14Q14 -8 12 14Q12 32 0 34Q-12 32 -12 14Q-14 -8 0 -14Z', 1.4, 0.9, SKIN) + C(-6, -26, 2, 1, 1, SKIN) + C(6, -26, 2, 1, 1, SKIN) + P('M-4 -20H4L0 -13ZM-14 38H-4M4 38H14', 2)],
  [/竹とんぼ/, () => P('M-44 -22Q-20 -34 0 -22Q20 -10 44 -22', 5, 0.8) + L(0, -22, 0, 44, 3, 0.9)],
  [/とんぼ/, () => `<g transform="rotate(-24)">${P('M-4 -34H4L3 44H-3Z', 1.8, 0.9, '#a8977c')}${C(0, -38, 6, 2, 0.9, SKIN)}${E(-28, -20, 26, 6, 1.6, 0.8, SKIN)}${E(28, -20, 26, 6, 1.6, 0.8, SKIN)}${E(-24, -4, 22, 5, 1.6, 0.8, SKIN)}${E(24, -4, 22, 5, 1.6, 0.8, SKIN)}</g>`],
  [/ロボット/, () => R(-20, -8, 40, 36, 2.2, 0.9, SKIN) + R(-15, -40, 30, 26, 2.2, 0.9, SKIN) + L(0, -40, 0, -50, 2) + C(0, -53, 3, 2, 0.9, SKIN) + C(-6, -28, 3, 2, 1, SKIN) + C(6, -28, 3, 2, 1, SKIN) + L(0, -14, 0, -8, 3) + P('M-20 -2L-34 14M20 -2L34 14M-10 28V46H-18M10 28V46H18', 2.6) + C(0, 8, 4, 1.8, 0.9)],
  [/狼|オオカミ/, () => BEAST('M20 -24L20 -44L31 -27M32 -25L38 -43L42 -21', 'M-34 6Q-58 18 -56 36Q-42 32 -34 18', '#a8977c')],
  [/犬|いぬ/, () => BEAST('M22 -25Q12 -22 14 -8M32 -25', 'M-34 6Q-52 2 -50 -18')],
  [/きつね|キツネ/, () => BEAST('M20 -24L20 -42L30 -27M32 -24L38 -40L41 -20', 'M-34 8Q-62 10 -60 -16Q-46 -14 -34 8')],
  [/うさぎ|ウサギ/, () => P('M-26 34Q-32 4 0 2Q26 2 26 34Z', 2.2, 0.9, SKIN) + C(18, -8, 14, 2.2, 0.9, SKIN) + E(12, -34, 5, 16, 2, 0.9, SKIN) + E(24, -34, 5, 16, 2, 0.9, SKIN) + C(22, -10, 1.8, 1, 0.9, INK) + C(-28, 24, 6, 1.8, 0.9, SKIN)],
  [/くま|クマ|熊/, () => E(0, 14, 28, 26, 2.2, 0.9, SKIN) + C(0, -22, 18, 2.2, 0.9, SKIN) + C(-14, -36, 6, 2, 0.9, SKIN) + C(14, -36, 6, 2, 0.9, SKIN) + C(-6, -24, 1.8, 1, 0.9, INK) + C(6, -24, 1.8, 1, 0.9, INK) + E(0, -15, 6, 4, 1.4)],
  [/魚|金魚/, () => P('M-34 0Q-8 -26 26 0Q-8 26 -34 0ZM24 0L46 -16L42 0L46 16Z', 2.2, 0.9, SKIN) + C(-20, -3, 2, 1, 0.9, INK) + P('M-6 -10Q0 0 -6 10', 1.2, 0.6)],
  [/シンバル|小太鼓|ドラム(?!缶)/, () => E(0, 14, 34, 9, 2.2, 0.9, SKIN) + P('M-34 14V34Q0 50 34 34V14', 2.2, 0.9, SKIN) + E(24, -28, 26, 5, 2.2, 0.9, SKIN) + L(24, -24, 24, 12, 2) + P('M-40 -26L-8 8', 3, 0.8)],
  [/切符|チケット/, () => R(-34, -16, 68, 32, 1.8, 0.9, SKIN) + L(-14, -16, -14, 16, 1, 0.5) + L(-6, -5, 24, -5, 1.4, 0.6) + L(-6, 5, 14, 5, 1.2, 0.5)],
  [/砂時計/, () => P('M-16 -34L16 -34M-16 34L16 34M-13 -34Q-13 -10 0 0Q13 -10 13 -34M-13 34Q-13 10 0 0Q13 10 13 34', 2, 0.9) + L(0, 0, 0, 24, 1.2) + P('M-10 32Q0 18 10 32Z', 1, 0.8, INK)],
  [/時計|秒針|針/, () => C(0, 0, 34, 2.2, 0.9, SKIN) + many(12, (i) => { const a = (i * Math.PI) / 6; return L(Math.cos(a) * 28, Math.sin(a) * 28, Math.cos(a) * 32, Math.sin(a) * 32, 1.4, 0.7); }) + L(0, 0, 0, -22, 2.2, 0.9) + L(0, 0, 15, 8, 2.4, 0.9)],
  [/缶/, () => [-17, 17].map((x) => R(x - 12, -26, 24, 50, 2, 0.9, SKIN) + E(x, -26, 12, 4, 1.6, 0.9, SKIN) + L(x - 12, -8, x + 12, -8, 1, 0.5) + L(x - 12, 10, x + 12, 10, 1, 0.5)).join('') + P('M17 -34q-5 -7 0 -13t0 -13', 1.4, 0.5)],
  [/コップ|カップ|コーヒー|マグ|湯気/, () => P('M-22 -14L-18 24L18 24L22 -14Z', 2.2, 0.9, SKIN) + E(0, -14, 22, 6, 2, 0.9, SKIN) + P('M21 -6Q38 -4 32 10Q28 18 18 15', 2) + P('M-7 -26q-5 -7 0 -14M7 -28q-5 -7 0 -14', 1.3, 0.5)],
  [/グラス|びん|ソーダ|泡|ラムネ|サイダー/, () => P('M-15 -34L-12 32L12 32L15 -34Z', 2, 0.9, SKIN) + L(-14, -16, 14, -16, 1.2, 0.6) + many(9, (i) => C(-8 + spread(i, 2) * 16, -10 + spread(i, 5) * 36, 1.4 + spread(i, 3) * 1.6, 1.1, 0.7))],
  [/手紙|便せん|封筒|ペン/, () => R(-36, -24, 72, 48, 2, 0.9, SKIN) + many(4, (i) => L(-26, -13 + i * 9, i === 3 ? 0 : 24, -13 + i * 9, 1.1, 0.5)) + L(14, 26, 36, -12, 3, 0.8)],
  [/写真/, () => R(-30, -32, 60, 64, 2, 0.9, SKIN) + R(-23, -25, 46, 40, 1.4, 0.7) + P('M-23 9L-8 -8L4 4L12 -4L23 9', 1.3, 0.6)],
  [/スマホ|携帯|画面|メッセージ/, () => `<g transform="rotate(-10)">${R(-20, -36, 40, 72, 2.2, 0.9, SKIN)}${R(-15, -28, 30, 54, 1.2, 0.6)}${P('M-9 -16h16M-9 -6h10', 2, 0.6)}</g>`],
  [/自動販売機|自販機/, () => R(-24, -42, 48, 84, 2.2, 0.9, SKIN) + many(9, (i) => R(-18 + (i % 3) * 13, -35 + Math.floor(i / 3) * 14, 9, 10, 1.1, 0.7)) + R(-17, 22, 34, 12, 1.6)],
  [/ベンチ/, () => P('M-46 0H46M-46 -14H46M-46 -24H46M-36 0V24M36 0V24M-36 -26V0M36 -26V0', 2.4, 0.9)],
  [/足跡/, () => many(6, (i) => E(-8 + (i % 2) * 18 + i * 2, 40 - i * 16, 7 - i * 0.8, 4.2 - i * 0.4, 1.4, 0.8, '#b5a58c'))],
  [/電車|列車|テールランプ|赤い灯り/, () => P('M-26 34L-26 -24Q-26 -38 0 -38Q26 -38 26 -24L26 34Z', 2.4, 0.92, SKIN) + R(-19, -26, 38, 24, 1.8) + C(-15, 14, 5, 1.8, 0.9, '#fff') + C(15, 14, 5, 1.8, 0.9, '#fff') + P('M-26 34L-52 54M26 34L52 54', 1.6, 0.6)],
  [/表示|標識|看板/, () => R(-46, -20, 92, 34, 2.2, 0.9, SKIN) + many(3, (i) => E(-26 + i * 26, -3, 9, 5, 0, 0.3, INK)) + L(-34, -20, -34, -46, 1.6) + L(34, -20, 34, -46, 1.6)],
  [/傘/, () => P('M-38 4Q0 -58 38 4Q25 -5 13 4Q0 -5 -13 4Q-25 -5 -38 4Z', 2.2, 0.9, SKIN) + P('M0 0V34Q0 42 8 40', 2.2)],
  [/スニーカー|くつ|靴/, () => P('M-40 14Q-40 -14 -28 -16L-14 -12Q0 6 28 6Q40 8 40 16L-40 16Z', 2.2, 0.9, SKIN) + P('M-40 21H40', 3, 0.8) + P('M-14 -8l8 -5M-6 -1l8 -5M2 4l7 -5', 1.4)],
  [/鍵/, () => C(-22, 0, 14, 2.4, 0.9, SKIN) + C(-22, 0, 5, 1.6) + P('M-8 0H36M24 0V11M33 0V9', 3, 0.85)],
  [/ギター/, () => `<g transform="rotate(-28)">${E(0, 22, 21, 18, 2.2, 0.9, SKIN)}${E(0, -2, 15, 13, 2.2, 0.9, SKIN)}${C(0, 14, 6, 1.6)}${R(-3, -58, 6, 60, 1.8, 0.9, SKIN)}</g>`],
  [/ピアノ|鍵盤/, () => R(-52, -16, 104, 36, 2, 0.9, SKIN) + many(12, (i) => L(-52 + i * 8.7, -16, -52 + i * 8.7, 20, 1, 0.7)) + many(12, (i) => (i % 7 === 2 || i % 7 === 6 ? '' : R(-46.5 + i * 8.7, -16, 5, 20, 1, 0.85, INK)))],
  [/マイク/, () => E(0, -26, 10, 14, 2.2, 0.9, SKIN) + P('M0 -12V44M-18 46H18', 2.4)],
  [/花びら|桜|落ち葉|葉/, () => many(8, (i) => `<g transform="translate(${f(-54 + spread(i, 1) * 108)} ${f(-38 + spread(i, 4) * 76)}) rotate(${Math.round(spread(i, 7) * 180)})">${P('M0 -7Q7 0 0 7Q-7 0 0 -7Z', 1.4, 0.8, SKIN)}</g>`)],
  [/花/, () => P('M0 42Q3 12 0 -8', 2) + many(6, (i) => { const a = (i * Math.PI) / 3; return E(Math.cos(a) * 12, -16 + Math.sin(a) * 12, 8, 8, 1.6, 0.85, SKIN); }) + C(0, -16, 6, 1.6, 0.9, '#c9b48e') + P('M1 20Q18 10 22 20Q12 28 1 24', 1.4)],
  [/ランプ|灯り|街灯|電球|明かり/, () => P('M-16 -8L-9 -34L9 -34L16 -8Z', 2.2, 0.9, SKIN) + P('M0 -8V30M-15 32H15', 2.2) + many(5, (i) => L(-24 + i * 12, -2, -34 + i * 17, 14, 1.1, 0.4))],
  [/ろうそく|炎|火/, () => P('M0 -40Q22 -8 12 12Q6 24 0 24Q-6 24 -12 12Q-22 -8 0 -40Z', 2.2, 0.9, SKIN) + P('M0 -12Q9 6 0 16Q-9 6 0 -12Z', 1.6)],
  [/サングラス|めがね/, () => E(-21, 0, 18, 14, 2.4, 0.9, '#a8977c') + E(21, 0, 18, 14, 2.4, 0.9, '#a8977c') + P('M-3 -3Q0 -8 3 -3M-39 -3L-54 -9M39 -3L54 -9', 2.4)],
  [/つまみ|ラジオ|スピーカー|アンプ/, () => R(-48, -26, 96, 52, 2.2, 0.9, SKIN) + C(-22, 0, 17, 1.8) + C(-22, 0, 7, 1.4) + C(26, 4, 11, 2.2) + L(26, 4, 33, -4, 2.2) + L(12, -16, 40, -16, 1.6)],
  [/ハンドル|メーター|運転|フロント|バックミラー/, () => C(0, 0, 36, 4, 0.85) + C(0, 0, 9, 2.2) + P('M-9 0H-34M9 0H34M0 9V34', 3)],
  [/(?<![一二三四五六七八九十数何0-9０-９日])本(?![当物気番])|日記|ノート|予定表|ページ/, () => P('M0 -20Q-20 -30 -44 -22V24Q-20 16 0 26Q20 16 44 24V-22Q20 -30 0 -20V26', 2.2, 0.9, SKIN) + many(3, (i) => L(-34, -10 + i * 9, -10, -7 + i * 9, 1, 0.45) + L(10, -7 + i * 9, 34, -10 + i * 9, 1, 0.45))],
  [/扉|ドア/, () => R(-24, -44, 48, 88, 2.2, 0.9) + P('M-24 -44L8 -34V54L-24 44Z', 2.2, 0.9, SKIN) + C(1, 10, 2.4, 1.4, 0.9, INK)],
  [/箱/, () => P('M-32 -8L0 -20L32 -8L0 6ZM-32 -8V24L0 38V6M32 -8V24L0 38', 2.2, 0.9, SKIN)],
  [/紙ひこうき|飛行機/, () => P('M-40 8L42 -26L4 28L-4 12Z M42 -26L-4 12', 2.2, 0.9, SKIN)],
  [/糸|結び/, () => P('M-54 -6Q-20 16 0 0Q14 -16 0 -18Q-14 -16 0 0Q20 16 54 -6', 2.2)],
  [/鏡(?!のよう)|ガラス|金属/, () => E(0, -4, 25, 36, 2.6, 0.9, SKIN) + P('M-12 -20L4 -30M-14 -4L14 -24', 1.3, 0.5)],
  [/猫|ねこ/, () => P('M-14 34Q-24 4 -11 -8L-13 -24L-4 -16H6L14 -24L12 -8Q24 6 16 34Z', 2.2, 0.9, SKIN) + C(-5, -8, 1.5, 1, 0.9, INK) + C(5, -8, 1.5, 1, 0.9, INK) + P('M16 32Q38 28 32 8', 2.2)],
  [/鳥|カモメ|つばめ|カラス/, () => P('M-46 -8Q-26 -26 -12 -4Q2 -26 22 -10M4 20Q18 6 28 20Q40 6 52 16', 2.2)],
  [/花火/, () => many(16, (i) => { const a = (i * Math.PI) / 8; return L(Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * (i % 2 ? 42 : 32), Math.sin(a) * (i % 2 ? 42 : 32), 1.6, 0.8); })],
  [/月/, () => C(0, 0, 28, 2.2, 0.9, SKIN) + C(-8, -6, 5, 1.2, 0.5) + C(9, 8, 4, 1.2, 0.5)],
  [/雪だるま/, () => C(0, 16, 22, 2.2, 0.9, SKIN) + C(0, -16, 14, 2.2, 0.9, SKIN)],
  [/波|水たまり|水の輪|水面/, () => many(4, (i) => E(0, 4, 14 + i * 16, 5 + i * 6, 1.6, 0.8 - i * 0.14))],
  [/雲/, () => P('M-44 14Q-50 -6 -28 -8Q-22 -28 0 -22Q18 -34 28 -12Q50 -10 44 14Z', 2, 0.85, SKIN)],
  [/椅子|いす/, () => P('M-18 -40V34M-18 2H18V34M-18 -40H-12V2', 2.6, 0.9)],
  [/机|テーブル/, () => P('M-50 -8H50V0H-50ZM-42 0V36M42 0V36', 2.4, 0.9, SKIN)],
  [/カーテン/, () => P('M-46 -42H46M-40 -42Q-50 0 -36 42M-20 -42Q-26 0 -18 42M40 -42Q50 0 36 42M20 -42Q26 0 18 42', 2)],
  [/帽子/, () => E(0, 12, 46, 9, 2.2, 0.9, SKIN) + P('M-24 10Q-22 -24 0 -24Q22 -24 24 10', 2.2, 0.9, SKIN)],
  [/手袋/, () => P('M-16 34V4L-20 -24Q-14 -32 -10 -22L-8 -4L-7 -34Q-1 -40 2 -32L3 -6L8 -30Q15 -34 16 -26L14 0Q26 -8 28 2L14 20V34Z', 2.2, 0.9, SKIN)],
];
const SCALE = { front: 1.05, macro: 1.75, top: 1.1, gap: 0.8 };
const FALLS = /影だけ|影が|地平|景色|遠く|道|街の|空|海/;

/** 形を描けない生き物は、別の動物で代わりにせず、名前を書く。読みこんだ控えの文字も通るので、記号は必ず文字に直す */
const text = (v) => String(v).slice(0, 12).replace(/[&<>"']/g, (x) => '&#' + x.charCodeAt(0) + ';');
const nameTag = (name) => E(0, 0, 50, 30, 2.2, 0.9, SKIN) + `<text x="0" y="6" text-anchor="middle" font-size="${Math.min(18, Math.floor(88 / Math.max(3, String(name).slice(0, 12).length)))}" font-family="sans-serif" fill="${INK}">${text(name)}</text>`;

/** 下絵の中身。cams は storyboard.html のカメラ矢印（無ければ描かない） */
function draw(c, o) {
  // 「街の灯」「地平線」のように、場所の向こうの景色を見せるカットは、その景色を描く
  const far = !c.human && !INSIDE[placeKind(c)] ? (/街の|屋根|ビル/.test(c.ja) ? 'city' : /地平線/.test(c.ja) ? 'field' : null) : null;
  const kind = far || placeKind(c);
  const close = /^(CU|ECU)$/.test(shotOf(c));
  const h = c.comp === 'low' ? 126 : c.comp === 'high' ? 60 : c.comp === 'up' ? 150 : 100;
  let scene = skyOf(c, kind, h) + (PLACES[kind] || PLACES.road)(h);
  if (c.comp === 'high' || c.comp === 'top') scene = `<g transform="translate(0 ${c.comp === 'top' ? -20 : 6}) skewX(-6)">${scene}</g>`;
  if (close) scene = `<g opacity=".38" transform="translate(-48 -34) scale(1.3)">${scene}</g>`;
  const id = ((o && o.id) || 'sk') + c.i;
  const rough = `<filter id="${id}" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${c.i + 2}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter>`;
  let subject = '';
  if (c.human && c.creature) subject = `<g transform="translate(160 104) scale(1.3)">${(((THINGS.find(([re]) => re.test(c.who.ja)) || [])[1]) || (() => nameTag(c.who.ja)))()}</g>`;
  else if (c.human) subject = figure(c);
  else if (!(FALLS.test(c.ja) && !close) && c.comp !== 'wide') {
    const hit = THINGS.map(([re, fn]) => ({ at: c.ja.search(re), word: (c.ja.match(re) || [''])[0], fn })).filter((x) => x.at >= 0 && !(INSIDE[kind] && /月|雲/.test(x.word))).sort((a, b) => a.at - b.at)[0];
    const s = SCALE[c.comp] || 0.8;
    if (hit) subject = `<g transform="translate(160 ${close ? 88 : 104}) scale(${s})">${hit.fn()}</g>`;
  } else {
    const hit = THINGS.map(([re, fn]) => ({ at: c.ja.search(re), word: (c.ja.match(re) || [''])[0], fn })).filter((x) => x.at >= 0 && !(INSIDE[kind] && /月|雲/.test(x.word))).sort((a, b) => a.at - b.at)[0];
    if (hit && !(kind === 'platform' && c.comp === 'wide' && /ホームに光/.test(c.ja))) subject = `<g transform="translate(176 ${h + 4}) scale(.62)">${hit.fn()}</g>`;
  }
  if (!c.human && /影/.test(c.ja) && !/(?:狼|カラス|竜|雲|木|塔|ラジオ|旗|フェンスのひし形)の.{0,4}影|細い影|濃い影/.test(c.ja)) subject += `<g opacity=".45" transform="translate(196 ${h + 16}) skewX(24) scale(1 -.8)">${person(0, 0, 70, 'walk', INK)}</g>`;
  const gap = c.comp === 'gap' ? P(`M0 0H70Q42 90 58 ${H}H0ZM320 0H258Q282 80 264 ${H}H320Z`, 1.6, 0.55, '#8d7a5f') : '';
  // 映画の横長（2.39:1）では上下が切れるので、全身の人物は少し小さくして、頭と足を枠に入れる
  if (c.human && o && o.ratio === '2.39:1' && /^(full|low|up|side|shadow|high)$/.test(c.comp)) subject = `<g transform="translate(160 90) scale(.74) translate(-160 -90)">${subject}</g>`;
  const inner = `${scene}${subject}${gap}${INSIDE[kind] && kind !== 'window' ? '' : weatherOf(c)}`;
  // 一覧の小さい絵では、手描きのゆらぎ（重い処理）を省く
  return o && o.plain ? { defs: '', body: `<g>${inner}</g>` } : { defs: rough, body: `<g filter="url(#${id})">${inner}</g>` };
}
/** 比率に合わせて、320×180 の下絵のどこを見せるか（左・上・幅・高さ） */
const BOX = { '2.39:1': [0, 23, 320, 134], '16:9': [0, 0, 320, 180], '9:16': [109.4, 0, 101.2, 180], '1:1': [70, 0, 180, 180], '4:5': [88, 0, 144, 180] };
const boxOf = (ratio) => BOX[ratio] || BOX['16:9'];
const SHOT = { wide: 'EWS', side: 'WS', low: 'WS', high: 'EWS', gap: 'WS', up: 'WS', front: 'CU', macro: 'ECU', top: 'CU', tiny: 'EWS', full: 'WS', behind: 'MS', waist: 'MS', bust: 'CU', face: 'ECU', profile: 'CU', hands: 'ECU', shadow: 'WS' };
const shotOf = (c) => SHOT[c.comp] || 'MS';

/** 手に持てる物は、胸の前に小さく描く */
const HELD = /切符|缶|カップ|コーヒー|グラス|びん|ソーダ|手紙|写真|スマホ|携帯|鍵|(?<![一二三四五六七八九十数何0-9０-９日])本(?![当物気番])|日記|予定表|花|傘|マイク|ギター|紙ひこうき|帽子|箱/;
function held(ja) {
  const hit = THINGS.map(([re, fn]) => ({ at: ja.search(re), word: (ja.match(re) || [''])[0], fn })).filter((x) => x.at >= 0 && HELD.test(x.word)).sort((a, b) => a.at - b.at)[0];
  return hit ? `<g transform="translate(196 132) scale(.66)">${hit.fn()}</g>` + C(180, 140, 8, 2, 0.9, SKIN) : '';
}
function figure(c) {
  const how = pose(c.ja); const ja = c.ja;
  switch (c.comp) {
    case 'tiny': return person(196, 140, 40, how);
    case 'full': return person(160, 164, 128, how);
    case 'side': return person(130, 152, 92, how === 'stand' ? 'walk' : how);
    case 'low': return person(170, 176, 148, how);
    case 'up': return person(160, 190, 176, how);
    case 'shadow': return person(160, 160, 112, how, INK);
    case 'high': return person(160, 132, 52, how);
    case 'behind': return bust(150, 74, 27, { back: true, ja });
    case 'waist': return bust(160, 58, 25, { ja, sing: c.sing }) + (/のばす|伸ばす|上げ|ふる|振|かざ/.test(ja) ? P('M214 132Q246 112 252 62', 9, 0.9) + P('M214 132Q246 112 252 62', 5.5, 1).replace(INK, SKIN) + C(253, 56, 8, 2, 0.9, SKIN) : held(ja));
    case 'face': return bust(160, 84, 62, { ja, sing: c.sing });
    case 'profile': return profile(148, 74, 36);
    case 'hands': { const hit = THINGS.map(([re, fn]) => ({ at: ja.search(re), fn })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]; return (hit ? `<g transform="translate(196 84) scale(1.1)">${hit.fn()}</g>` : '') + hand(118, 92, 26); }
    default: return bust(160, 72, 40, { ja, sing: c.sing });
  }
}

return { draw, shotOf, boxOf, W, H };
});

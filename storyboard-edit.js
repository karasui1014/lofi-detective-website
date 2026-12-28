/*
 * 絵コンテツール：できた絵コンテを直すための計算。
 * 画面には触らない（node --test で確かめられるように、計算だけを分けてある）。
 *
 *  setLength・stepLength・swap・split・remove  カットの長さ・順番・追加・削除
 *  review(cuts, …)                            MVのコツから見た、気になる所
 *  pack(…)・unpack(文字か値)                    端末への保存と、ファイルへの書き出し・読み込みの形
 *  csv(cuts, …)                               編集ソフトの横に置く時刻表
 *
 * 考え方：1つのカットは「曲の枠（時刻・区間・歌詞）」と「絵の中身」に分かれる。
 * 並べかえで動くのは絵の中身だけ。歌詞と時刻は曲のものなので、枠といっしょにその場に残す。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./storyboard-engine.js'), require('./storyboard-timing.js'));
  else root.SB_EDIT = factory(root.SB_ENGINE, root.SB_TIMING);
})(typeof self !== 'undefined' ? self : this, function (E, T) {
'use strict';

/** 手で直すときの、1カットのいちばん短い長さ（秒） */
const SHORTEST = 0.5;
const round2 = (t) => Math.round(t * 100) / 100;
const sec1 = (t) => Math.round(t * 10) / 10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lengthOf = (c) => round2(c.end - c.start);

/** 曲の枠。並べかえても、その場に残る */
const SLOT = ['i', 'count', 'onlyChorus', 'start', 'end', 'kind', 'label', 'quiet', 'lines', 'part', 'parts', 'block', 'head', 'note', 'lastChorus', 'guessed', 'stamped'];
function slotOf(c) { const o = {}; SLOT.forEach((k) => { if (k in c) o[k] = c[k]; }); return o; }
function pictureOf(c) { const o = Object.assign({}, c); SLOT.forEach((k) => { delete o[k]; }); return o; }
/** 絵を全部作り直すときに渡す形。カット割りとメモは、自分で直したものを残す */
const bare = (cuts) => cuts.map((c) => Object.assign(slotOf(c), c.memo ? { memo: c.memo } : {}));

const sameLines = (a, b) => a.lines.length === b.lines.length && a.lines.every((l, i) => l === b.lines[i]);
/** 番号・区間の頭・「同じ行の何枚目か」を付け直す。変わらないカットは、同じ物のまま返す */
function renumber(cuts) {
  const n = cuts.length;
  const next = cuts.map((c, i) => ({ i, count: n, head: !i || cuts[i - 1].block !== c.block, part: c.part, parts: c.parts }));
  for (let i = 0; i < n;) {
    let j = i + 1;
    while (j < n && cuts[j].part > 1 && cuts[j].lines.length === 1 && cuts[j].block === cuts[i].block && sameLines(cuts[i], cuts[j])) j++;
    const carried = cuts[i].part > 1 && i > 0 && cuts[i - 1].lines.includes(cuts[i].lines[0]) && !sameLines(cuts[i - 1], cuts[i]);
    // 前のカット（ほかの行も入っている）から同じ行が続くときは、2枚目から数える
    const base = carried ? 1 : 0;
    for (let k = i; k < j; k++) { next[k].part = base + k - i + 1; next[k].parts = base + j - i; }
    i = j;
  }
  return cuts.map((c, i) => (Object.keys(next[i]).every((k) => c[k] === next[i][k] || (k === 'count' && c.count === undefined)) ? c : Object.assign({}, c, next[i])));
}
/**
 * from ＝ それぞれの絵が、直す前の何番目だったか（付けた画像を連れて行くため。新しいカットは -1）
 * slot ＝ それぞれの枠が、直す前の何番目だったか（絵を作り直すときの、歌詞の読み取り結果を連れて行くため）
 */
const done = (cuts, from, slot, more) => Object.assign({ ok: true, cuts: renumber(cuts), from, slot }, more);
const no = (why) => ({ ok: false, why });
const same = (cuts) => cuts.map((_, i) => i);

/** 境目を動かしたとき、となりが短くなりすぎない範囲 */
function edgeRange(cuts, i) {
  const a = cuts[i]; const b = cuts[i + 1];
  return { min: Math.min(a.start + SHORTEST, a.end), max: Math.max(b.end - SHORTEST, a.end) };
}
/** i番目と次のカットの境目を t 秒へ動かす。曲ぜんたいの長さは変わらない */
function moveEdge(cuts, i, t) {
  const r = edgeRange(cuts, i); const to = round2(clamp(t, r.min, r.max));
  if (Math.abs(to - cuts[i].end) < 0.005) return no('これ以上は変えられません。となりのカットが' + SHORTEST + '秒より短くなるためです。');
  const out = cuts.slice();
  out[i] = Object.assign({}, cuts[i], { end: to });
  out[i + 1] = Object.assign({}, cuts[i + 1], { start: to });
  return done(out, same(cuts), same(cuts), { limited: Math.abs(to - t) > 0.02 });
}
/** 長さを決める。増えた分・減った分は次のカットが受けもつ（最後のカットだけは前のカット） */
function setLength(cuts, i, seconds) {
  if (cuts.length < 2) return no('カットが1つだけなので、長さは曲と同じです。');
  if (!(seconds > 0)) return no('長さは、0より大きい数字で入れてください。');
  const last = i === cuts.length - 1;
  return last ? moveEdge(cuts, i - 1, cuts[i].end - seconds) : moveEdge(cuts, i, cuts[i].start + seconds);
}
/** 1段だけ長く・短くする。拍が分かっていれば、となりの拍まで。無ければ0.5秒 */
function stepLength(cuts, i, dir, beats) {
  if (cuts.length < 2) return no('カットが1つだけなので、長さは曲と同じです。');
  const last = i === cuts.length - 1;
  const e = last ? i - 1 : i; const now = cuts[e].end; const way = last ? -dir : dir;
  const list = (beats || []).map((b) => b.t).filter((t) => (way > 0 ? t > now + 0.05 : t < now - 0.05));
  const beat = list.length ? (way > 0 ? Math.min(...list) : Math.max(...list)) : null;
  // 拍のデータが曲の途中で切れているときは、遠くの拍まで飛ばずに0.5秒だけ動かす
  return moveEdge(cuts, e, beat !== null && Math.abs(beat - now) < 2.5 ? beat : now + way * 0.5);
}
/** 2つのカットの絵を入れかえる。時刻と歌詞は、その場に残す */
function swap(cuts, i, j) {
  if (i === j || !cuts[i] || !cuts[j]) return no('入れかえる相手のカットがありません。');
  const out = cuts.slice(); const from = same(cuts);
  out[i] = Object.assign(pictureOf(cuts[j]), slotOf(cuts[i])); out[j] = Object.assign(pictureOf(cuts[i]), slotOf(cuts[j]));
  from[i] = j; from[j] = i;
  return done(out, from, same(cuts));
}
/** 2つに分けて、1枚ふやす。後ろの絵は、呼び出した側で作り直す */
function split(cuts, i, beats) {
  const c = cuts[i]; const len = c.end - c.start;
  if (len < SHORTEST * 2) return no('このカットは' + sec1(len) + '秒なので、これ以上は分けられません。先に長くしてください。');
  const half = (c.start + c.end) / 2;
  const near = (beats || []).map((b) => b.t).filter((t) => t >= c.start + SHORTEST && t <= c.end - SHORTEST).sort((a, b) => Math.abs(a - half) - Math.abs(b - half))[0];
  const at = round2(near !== undefined && Math.abs(near - half) <= len * 0.25 ? near : half);
  const k = Math.ceil(c.lines.length / 2); const many = c.lines.length > 1;
  const a = Object.assign({}, c, { end: at, lines: many ? c.lines.slice(0, k) : c.lines });
  const b = Object.assign({}, c, { start: at, lines: many ? c.lines.slice(k) : c.lines, part: many ? 1 : 2, note: '', memo: '' });
  const ids = same(cuts); const put = (x) => ids.slice(0, i + 1).concat(x, ids.slice(i + 1));
  return done(cuts.slice(0, i).concat(a, b, cuts.slice(i + 1)), put(-1), put(i), { fresh: i + 1 });
}
/** 1枚消す。その時間と歌詞は、同じ区間のとなりのカットが受けもつ（曲にすきまを作らない） */
function remove(cuts, i) {
  if (cuts.length < 2) return no('最後の1枚は消せません。');
  const c = cuts[i]; const p = cuts[i - 1]; const q = cuts[i + 1];
  const toPrev = p && (p.block === c.block || !q || q.block !== c.block);
  const t = toPrev ? p : q; const at = toPrev ? i - 1 : i + 1;
  const first = toPrev ? t : c; const second = toPrev ? c : t;
  const go = second.part > 1 && first.lines[first.lines.length - 1] === second.lines[0];
  const lines = first.lines.concat(go ? second.lines.slice(1) : second.lines);
  const out = cuts.slice();
  out[at] = Object.assign({}, t, { start: first.start, end: second.end, lines, part: go && lines.length === 1 ? first.part : first.lines.length ? first.part : 1, parts: 1, memo: [t.memo, c.memo].filter(Boolean).join('　／　') || undefined });
  if (!out[at].memo) delete out[at].memo;
  const ids = same(cuts).filter((x) => x !== i);
  return done(out.filter((_, k) => k !== i), ids, ids, { into: toPrev ? i - 1 : i, took: at });
}

/* ════ 気になる所 ════ */
const cutNo = (i) => 'カット' + (i + 1);
/** つづいている番号を「3〜5」のようにまとめる */
function runs(list) {
  const out = [];
  list.forEach((i) => { const r = out[out.length - 1]; if (r && r[1] === i - 1) r[1] = i; else out.push([i, i]); });
  return out;
}
/** サビ2小節・Aメロ4小節をめやすにした、長すぎると感じる秒数 */
function limits(bpm) {
  const bar = bpm > 0 ? 240 / bpm : 0;
  return { chorus: bar ? clamp(bar * 2 * 1.15, 4.2, 8) : 5, other: bar ? clamp(bar * 4 * 1.15, 8, 12) : 9, bar };
}
/**
 * MVのコツから見た、気になる所。直すかどうかは作る人が決めるので、理由と、試せる直し方だけを返す。
 * o = { bpm, blocks:[{kind,label,start}] }
 */
function review(cuts, o) {
  const out = []; const L = limits(o && o.bpm); const len = (i) => cuts[i].end - cuts[i].start;
  const add = (id, title, why, list, fix) => { if (list.length) out.push({ id, title, why, cuts: list, fix }); };
  runs(cuts.map((c, i) => (c.human ? i : -1)).filter((i) => i >= 0)).filter((r) => r[1] > r[0]).forEach((r) => {
    const list = []; for (let i = r[0]; i <= r[1]; i++) list.push(i);
    add('people', '人物が' + list.length + 'つ続いています', '間に景色や物の絵を1つはさむと、単調になりにくいです。', list, { op: 'still', at: list[1], label: cutNo(list[1]) + 'を景色や物にする' });
  });
  const by = (test) => cuts.map((c, i) => (test(c, i) ? i : -1)).filter((i) => i >= 0);
  const longChorus = by((c, i) => c.kind === 'chorus' && len(i) > L.chorus);
  const longest = (list) => list.slice().sort((a, b) => len(b) - len(a))[0];
  if (longChorus.length) add('slow-chorus', 'サビなのに、長いカットがあります', 'サビは' + (L.bar ? '2小節（この曲では約' + sec1(L.bar * 2) + '秒）' : '3〜4秒') + 'くらいで切りかえると、勢いが出ます。', longChorus, { op: 'split', at: longest(longChorus), label: cutNo(longest(longChorus)) + 'を2つに分ける' });
  const long = by((c, i) => c.kind !== 'chorus' && len(i) > L.other);
  if (long.length) add('long', '長いカットがあります', '1枚の絵で' + Math.floor(L.other) + '秒より長いと、止まって見えやすくなります。AIの動画は後半もくずれやすいです。', long, { op: 'split', at: longest(long), label: cutNo(longest(long)) + 'を2つに分ける' });
  const short = by((c, i) => len(i) < 0.95);
  if (short.length) add('short', 'とても短いカットがあります', '1秒より短いと、何の絵か分かる前に終わります。歌詞をのせるカットでは、とくに気をつけます。', short, { op: 'longer', at: short[0], label: cutNo(short[0]) + 'を少し長くする' });
  const twin = by((c, i) => i > 0 && c.ja === cuts[i - 1].ja);
  if (twin.length) add('twin', '同じ絵が続いています', '分けたカットなどで、となりと同じ絵になっています。', twin, { op: 'retake', at: twin[0], label: cutNo(twin[0]) + 'を別の絵にする' });
  const comps = by((c, i) => i > 1 && c.comp === cuts[i - 1].comp && c.comp === cuts[i - 2].comp && !twin.includes(i));
  if (comps.length) add('comp', '同じ撮り方が3つ続いています', '近い絵と広い絵をまぜると、場面が変わったことが伝わりやすいです。', comps.map((i) => i - 1), { op: cuts[comps[0] - 1] && /^(EWS|WS)$/.test(E.COMPS[cuts[comps[0] - 1].comp].shot) ? 'close' : 'wide', at: comps[0] - 1, label: cutNo(comps[0] - 1) + (/^(EWS|WS)$/.test(E.COMPS[cuts[comps[0] - 1].comp].shot) ? 'を近くから撮る' : 'を引いて撮る') });
  ((o && o.blocks) || []).filter((b) => b.kind === 'chorus' && b.start > 0.3).forEach((b) => {
    if (cuts.some((c) => Math.abs(c.start - b.start) < 0.15)) return;
    const near = cuts.map((c, i) => i).slice(1).sort((x, y) => Math.abs(cuts[x].start - b.start) - Math.abs(cuts[y].start - b.start))[0];
    if (near === undefined) return;
    add('chorus-head', b.label + 'の始まりに、カットの切れ目がありません', 'サビは' + T.stampText(b.start) + 'に始まります。その瞬間に絵が変わると、盛り上がりが伝わりやすいです。', [near], { op: 'edge', at: near - 1, to: b.start, label: '切れ目を' + T.stampText(b.start) + 'に合わせる' });
  });
  return out;
}

/* ════ 保存する形 ════ */
const FORMAT = 'storyboard-tool'; const VERSION = 1;
const KINDS = ['intro', 'verse', 'pre', 'chorus', 'post', 'bridge', 'interlude', 'outro'];
/** カットを、文字だけの形にする（仕上げの指定は、正規表現をふくむので名前だけにする） */
const packCut = (c) => Object.assign({}, c, { treats: (c.treats || []).map((t) => t[0]), tried: (c.tried || []).slice(-12) });

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max || 600) : '');
/** 1行の短い名前。改行や見えない文字は、すき間にする */
const plain = (v, max) => str(v, max).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]+/g, ' ').trim();
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const words = (v, d) => (v && typeof v.ja === 'string' && typeof v.en === 'string' ? { ja: str(v.ja), en: str(v.en) } : d);
/** 値が、決まった表の名前かどうか。'constructor' のような、表に無い名前を通さない */
const known = (table, v, d) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(table, v) ? v : d);
/** 読みこんだカットを1つずつ確かめる。知らない値は、絵が出る値に置きかえる */
function unpackCut(c) {
  const who = c.who && typeof c.who === 'object' ? words(c.who, null) : null;
  const hero = Object.assign({}, words(c.hero, { ja: '主人公', en: 'the main character' }), c.hero && c.hero.creature ? { creature: true } : {});
  const human = !!c.human && !!who;
  return Object.assign({
    start: num(c.start, NaN), end: num(c.end, NaN), kind: KINDS.includes(c.kind) ? c.kind : 'verse', label: str(c.label, 60) || '区間', quiet: !!c.quiet, lines: (Array.isArray(c.lines) ? c.lines : []).map((l) => str(l, 400)).filter(Boolean).slice(0, 80),
    part: Math.max(1, Math.round(num(c.part, 1))), parts: Math.max(1, Math.round(num(c.parts, 1))), block: Math.round(num(c.block, 0)), head: !!c.head, note: str(c.note), lastChorus: !!c.lastChorus, guessed: !!c.guessed, stamped: !!c.stamped, onlyChorus: !!c.onlyChorus,
    human, creature: human && !!c.creature, who: human ? who : null, act: words(c.act, { ja: str(c.ja), en: str(c.en) }), ja: str(c.ja) || '光がゆっくり差していく', en: str(c.en) || 'Light slowly moves across the place', word: str(c.word, 60), optId: str(c.optId, 80), optKey: str(c.optKey, 300), sing: !!c.sing,
    placeId: /^[\w-]{1,40}$/.test(c.placeId) ? c.placeId : 'road', place: words(c.place, { ja: '道', en: 'a road' }), time: known(E.TIME_NAME, c.time, 'noon'), weather: c.weather === 'rain' || c.weather === 'snow' ? c.weather : null,
    light: words(c.light, { ja: '自然な光', en: 'natural light' }), color: words(c.color, { ja: '落ち着いた色', en: 'calm colors' }), tone: words(c.tone, { ja: '自然な光', en: 'natural light' }), power: num(c.power, 0),
    comp: known(E.COMPS, c.comp, human ? 'waist' : 'wide'), cam: known(E.CAMS, c.cam, 'fixed'), ending: words(c.ending, { ja: '静かに止まっている', en: 'everything is still' }), thingId: str(c.thingId, 80), look: known(E.LOOKS, c.look, 'none'), ratio: E.RATIOS.includes(c.ratio) ? c.ratio : E.RATIOS[0],
    treats: (Array.isArray(c.treats) ? c.treats : []).map((id) => E.TREATS.find((t) => t[0] === id)).filter(Boolean), caution: str(c.caution, 200), hero,
  }, c.memo ? { memo: str(c.memo, 1000) } : {}, Array.isArray(c.tried) ? { tried: c.tried.map((x) => str(x, 300)).slice(-12) } : {}, c.retake > 0 ? { retake: Math.round(num(c.retake, 1)), retakeLabel: str(c.retakeLabel, 60) } : {});
}

const PICTURE = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const okPicture = (v) => typeof v === 'string' && PICTURE.test(v);

/** 入力欄の中身。知らない値はもとの値にして、読める分だけ使う */
function cleanInput(x) {
  const v = x && typeof x === 'object' ? x : {};
  const ref = v.reference && typeof v.reference === 'object' && Array.isArray(v.reference.colors) ? { colors: v.reference.colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 8), brightness: clamp(num(v.reference.brightness, 0.5), 0, 1), source: str(v.reference.source, 20), label: plain(v.reference.label, 120) } : null;
  return {
    lyrics: str(v.lyrics, 40000), request: str(v.request, 4000), title: str(v.title, 300), titleAuto: str(v.titleAuto, 300), look: known(E.LOOKS, v.look, 'anime'), ratio: E.RATIOS.includes(v.ratio) ? v.ratio : E.RATIOS[0], style: known(E.STYLES, v.style, 'story'),
    count: clamp(Math.round(num(v.count, 12)), 4, 400), shift: clamp(num(v.shift, 0), -10, 10), stamps: (Array.isArray(v.stamps) ? v.stamps : []).filter((t) => typeof t === 'number' && isFinite(t) && t >= 0).slice(0, 400),
    timed: cleanTimed(v.timed), beats: cleanBeats(v.beats), timedSong: str(v.timedSong, 300), reference: ref && ref.colors.length ? ref : null,
  };
}
function cleanTimed(t) {
  if (!t || !Array.isArray(t.lines)) return null;
  const lines = t.lines.filter((l) => l && typeof l.text === 'string' && isFinite(l.start) && typeof l.start === 'number').slice(0, 2000).map((l) => Object.assign({}, { text: str(l.text, 400), start: l.start, end: num(l.end, null) }, l.tag ? { tag: str(l.tag, 60) } : {}));
  return lines.length ? { format: str(t.format, 20) || '時刻データ', name: str(t.name, 300), count: lines.length, lines } : null;
}
function cleanBeats(b) {
  if (!b || !Array.isArray(b.beats)) return null;
  const beats = b.beats.filter((t) => typeof t === 'number' && isFinite(t) || (t && isFinite(t.t))).slice(0, 5000).map((t) => (typeof t === 'number' ? t : ({ t: num(t.t, 0), bar: num(t.bar, null) })));
  if (!beats.length) return null;
  return Object.assign({}, { beats, bpm: num(b.bpm, null), sections: (Array.isArray(b.sections) ? b.sections : []).filter((s) => s && isFinite(s.start)).slice(0, 60).map((s) => ({ start: num(s.start, 0), end: num(s.end, null), label: str(s.label, 60) })) });
}
/** 音の分析の結果。もとの音は入れない（ここから曲は聞けない） */
function packAudio(name, seconds, f) {
  const out = { name: name || '', seconds: seconds || 0 };
  if (!f) return out;
  const small = (list, top) => { let m = 0; for (const v of list) if (v > m) m = v; return Array.from(list, (v) => Math.round((v / (m || 1)) * top)); };
  out.sound = { bpm: f.bpm, bpmNow: f.bpmNow, bassRatio: f.bassRatio, midRatio: f.midRatio, highRatio: f.highRatio, peakPosition: f.peakPosition, dynamicsRatio: f.dynamicsRatio, energyCategory: f.energyCategory, introEndSec: f.introEndSec, outroStartSec: f.outroStartSec, energy: small(f.energyProfile || [], 1000), onset: f.beat ? { rate: f.beat.rate, list: small(f.beat.onset, 999) } : null };
  return out;
}
function unpackAudio(a) {
  const name = str(a && a.name, 300); const seconds = num(a && a.seconds, 0); const s = a && a.sound;
  if (!(seconds > 0) || seconds > 36000) return { name: '', seconds: 0, features: null };
  if (!s || !Array.isArray(s.energy)) return { name, seconds, features: null };
  const nums = (list, max) => list.slice(0, max).map((v) => num(v, 0));
  const f = { seconds, bpm: clamp(num(s.bpm, 120), 30, 300), bpmNow: clamp(num(s.bpmNow, num(s.bpm, 120)), 30, 300), bassRatio: clamp(num(s.bassRatio, 0), 0, 1), midRatio: clamp(num(s.midRatio, 0), 0, 1), highRatio: clamp(num(s.highRatio, 0), 0, 1), peakPosition: num(s.peakPosition, 0.5), dynamicsRatio: num(s.dynamicsRatio, 1), energyCategory: str(s.energyCategory, 20), introEndSec: num(s.introEndSec, 0), outroStartSec: num(s.outroStartSec, seconds), energyProfile: nums(s.energy, 36000).map((v) => v / 1000) };
  if (s.onset && Array.isArray(s.onset.list) && s.onset.rate > 0) f.beat = { rate: s.onset.rate, onset: Float32Array.from(nums(s.onset.list, 4000000), (v) => v / 999) };
  return { name, seconds, features: f };
}

/** o = { input, audio, board:{ cuts, options, layout, seed, lyrics }, panels:[{image, imageId, done}] } */
function pack(o) {
  const rec = { app: FORMAT, version: VERSION, input: o.input, audio: o.audio, board: null };
  if (o.board) {
    rec.board = {
      options: o.board.options, lyrics: o.board.lyrics, title: o.board.title, seconds: o.board.seconds, audioName: o.board.audioName || '', source: o.board.layout.source, tips: o.board.layout.tips, snapped: o.board.layout.snapped, edited: !!o.board.edited,
      blocks: o.board.layout.blocks, cuts: o.board.cuts.map(packCut), panels: o.panels.map((p) => ({ imageId: p.imageId || '', done: !!p.done })),
    };
  }
  return rec;
}
/** 読みこむ。読めないときは { error } を返し、途中まで読めた物で上書きしない */
function unpack(data) {
  let d = data;
  if (typeof d === 'string') { try { d = JSON.parse(d.replace(/^\ufeff/, '')); } catch (e) { return { error: 'このファイルは読めませんでした。このツールの「ファイルに書き出す」で作った .json を選んでください。' }; } }
  if (!d || typeof d !== 'object' || d.app !== FORMAT) return { error: 'この絵コンテツールで書き出したファイルではないようです。「ファイルに書き出す」で作った .json を選んでください。' };
  if (!(d.version <= VERSION)) return { error: 'もっと新しい版のツールで書き出したファイルです。このページを読みこみ直してから、もう一度選んでください。' };
  const out = { input: cleanInput(d.input), audio: unpackAudio(d.audio), board: null, images: {} };
  if (d.images && typeof d.images === 'object') Object.keys(d.images).forEach((k) => { if (/^[\w-]{1,60}$/.test(k) && okPicture(d.images[k])) out.images[k] = d.images[k]; });
  const b = d.board;
  if (!b) return out;
  if (!Array.isArray(b.cuts) || !b.cuts.length || b.cuts.length > 1000) return { error: '絵コンテのカットが入っていないファイルです。' };
  const cuts = b.cuts.map((c) => unpackCut(c && typeof c === 'object' ? c : {}));
  if (cuts.some((c) => !(c.end > c.start) || c.start < 0)) return { error: 'カットの時刻がこわれているので、読めませんでした。' };
  cuts.forEach((c, i) => { if (i) c.start = cuts[i - 1].end; });
  if (cuts.some((c) => !(c.end > c.start))) return { error: 'カットの時刻の順番がこわれているので、読めませんでした。' };
  cuts[0].start = 0;
  const op = b.options && typeof b.options === 'object' ? b.options : {};
  const options = { style: known(E.STYLES, op.style, 'story'), request: str(op.request, 4000), title: str(op.title, 300), look: known(E.LOOKS, op.look, 'none'), ratio: cuts[0].ratio, seed: Math.max(0, Math.round(num(op.seed, 0))), refColor: words(op.refColor, null) };
  const ready = renumber(cuts); const again = E.design(bare(ready), options);
  out.board = {
    cuts: ready.map((c, i) => Object.assign({}, c, { i, count: ready.length })), song: again.song, scenes: again.scenes, options, lyrics: str(b.lyrics, 40000), title: str(b.title, 300), seconds: cuts[cuts.length - 1].end, audioName: str(b.audioName, 300), edited: !!b.edited,
    layout: { source: ['timed', 'sound'].includes(b.source) ? b.source : str(b.source, 20), tips: (Array.isArray(b.tips) ? b.tips : []).map((t) => str(t)).filter(Boolean).slice(0, 12), snapped: !!b.snapped, cuts: ready, blocks: (Array.isArray(b.blocks) ? b.blocks : []).filter((x) => x && isFinite(x.start) && KINDS.includes(x.kind)).slice(0, 200).map((x) => ({ kind: x.kind, label: str(x.label, 60), start: num(x.start, 0), end: num(x.end, 0), lines: (Array.isArray(x.lines) ? x.lines : []).map((l) => str(l, 400)), note: str(x.note) })) },
    panels: cuts.map((_, i) => { const p = (Array.isArray(b.panels) && b.panels[i]) || {}; return { imageId: /^[\w-]{1,60}$/.test(p.imageId) ? p.imageId : '', done: !!p.done }; }),
  };
  return out;
}

/* ════ 時刻表（CSV） ════ */
/** 編集ソフトの時刻の形（時:分:秒:コマ） */
function timecode(t, fps) {
  const f = Math.round(t * fps); const p = (n) => String(n).padStart(2, '0');
  const s = Math.floor(f / fps);
  return p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60) + ':' + p(f % fps);
}
/** 表計算ソフトで開いたとき、= や + で始まる歌詞が計算式として動かないようにする */
const cell = (v) => { const s = String(v == null ? '' : v); const t = /^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(s) ? "'" + s : s; return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function csv(cuts, o) {
  const head = ['番号', '区間', '始まり（秒）', '終わり（秒）', '長さ（秒）', '始まり（24コマ）', '終わり（24コマ）', '始まり（30コマ）', '終わり（30コマ）', '歌詞', '絵', '人物', '場所', '撮り方', 'カメラ', 'メモ', '終わった', '画像プロンプト（英語）', '動きのプロンプト（英語）'];
  const flags = (o && o.done) || [];
  const rows = cuts.map((c, i) => ['S' + String(i + 1).padStart(2, '0'), c.label, c.start.toFixed(2), c.end.toFixed(2), (c.end - c.start).toFixed(2), timecode(c.start, 24), timecode(c.end, 24), timecode(c.start, 30), timecode(c.end, 30), c.lines.join('／') + (c.parts > 1 ? '（' + c.part + '/' + c.parts + '）' : ''), c.ja, c.human ? (c.sing ? '歌う' : 'あり') : 'なし', c.place.ja, E.COMPS[c.comp].ja, E.CAMS[c.cam].name, c.memo || '', flags[i] ? '済' : '', E.imagePrompt(c).en, E.motionPrompt(c).en]);
  return '\ufeff' + [head].concat(rows).map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

return { SHORTEST, setLength, stepLength, moveEdge, swap, split, remove, renumber, bare, lengthOf, review, limits, pack, unpack, packAudio, cleanInput, okPicture, csv, timecode };
});

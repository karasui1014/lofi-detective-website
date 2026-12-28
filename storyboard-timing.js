/*
 * 絵コンテツール：歌詞・時刻データ・音の大きさから「どの歌詞を、曲の何秒に置くか」を決める。
 * 画面には触らない（node --test で確かめられるように、計算だけを分けてある）。
 *
 *  readTimed(文字)    SRT・LRC・VTT・Suno などの時刻つきデータを読む
 *  readAnalysis(文字) Suno の曲の分析（拍・区切り）を読む
 *  readLyrics(文字)   歌詞を [Verse]・【サビ】などの区切りに分ける。中身のない [Intro] も残す
 *  layout(…)          区切り → 行 → カットの順に、曲の時間へ割り付ける
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SB_TIMING = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ════ 1. 区切りの名前 ════ */
// 上から順に当てる。「Pre-Chorus」を「Chorus」より先、「Guitar Solo」を歌の区切りより先に見る
const SECTION_RULES = [
  ['pre', /pre[-\s]?(chorus|hook|drop)|build[-\s]?up|^(?:b|Ｂ)メロ|ビルドアップ|サビ前/i, 'Bメロ'],
  ['post', /post[-\s]?chorus|サビ(の)?後|ポストコーラス/i, 'サビのあと'],
  ['interlude', /interlude|instrumental|\binst\b|間奏|\bsolo\b|ソロ|\bbreak(down)?\b|ブレイク/i, '間奏'],
  ['intro', /\bintro\b|イントロ|前奏|\bopening\b|オープニング/i, 'イントロ'],
  ['outro', /\boutro\b|アウトロ|後奏|\bending\b|エンディング|^end$|\bfade[-\s]?out\b|\bcoda\b/i, 'アウトロ'],
  ['bridge', /\bbridge\b|ブリッジ|^(?:c|d|Ｃ|Ｄ)メロ/i, 'ブリッジ'],
  ['chorus', /\bchorus\b|\bhook\b|\brefrain\b|\bdrop\b|サビ|^コーラス/i, 'サビ'],
  ['verse', /\bverse\b|^(?:a|Ａ)メロ|ヴァース|^バース|^\s*[0-9０-９一二三]\s*番|^\s*(?:rap|ラップ)/i, 'Aメロ'],
];
const HAS_NO_SONG = { intro: 1, interlude: 1, outro: 1 };
/** かっこの無い行を見出しと見なすのは、この形だけ。「Hook me up」のような歌詞を見出しにしないため */
const BARE_HEAD = /^(?:(?:(?:final|last)\s+)?(?:pre[-\s]?chorus|post[-\s]?chorus|verse|chorus|bridge|hook|intro|outro|interlude|instrumental)\s*[0-9]*|(?:[a-d]メロ|(?:大|落ち|ラス|ラスト|最後の)?サビ(?:前|後)?|イントロ|アウトロ|エンディング|間奏|前奏|後奏|(?:ギター|ピアノ)ソロ|ブリッジ)\s*[0-9]*)$/i;
const CIRCLED = '①②③④⑤⑥⑦⑧⑨';
/** 見出しの前後につける飾り。「■サビ」「# サビ」「―サビ―」「**Chorus**」など */
const DECOR = '[\\s　■□◆◇●○◎▼▽▲△▶▷★☆♪♫♬※・#＃*＊_=＝~〜～|｜ー―—–−\\-]*';
const DECOR_AROUND = new RegExp('^' + DECOR + '(.*?)' + DECOR + '$');
/** 歌詞ではなく見出しのつもりで付けた飾りか（「・」や「♪」は歌詞の頭にも付くので入れない） */
const HEADISH = /^\s*(?:[■□◆◇●◎▼▽▲△▶▷★☆#＃]|\*\*|[―—–−-]\s*[^―—–−\s-].*[―—–−-]\s*$|[〈《≪].{1,12}[〉》≫]\s*$)/;
/**
 * 見出しの書き方をそろえる。飾り・「1番」・「（1回目）」・「×2」を外し、丸数字はふつうの数字にする。
 * 「1番Bメロ」の「1番」を残すと、番号のほうが先に当たってAメロになってしまうため。
 */
function headName(text) {
  let s = String(text).trim().replace(/[①-⑨]/g, (c) => ' ' + (CIRCLED.indexOf(c) + 1)).replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  s = s.match(DECOR_AROUND)[1].replace(/[:：]\s*$/, '').trim();
  s = s.replace(/\s*[(（]\s*(?:[0-9一二三]\s*(?:回目|番|つ目)|くり返し|繰り返し|リピート|repeat|[x×]\s*[0-9])\s*[)）]$/i, '').replace(/\s*[x×✕]\s*[0-9]$/i, '').trim();
  const no = s.match(/^([0-9一二三四])\s*番\s*(?:の)?\s*(.*)$/);
  return no ? (no[2].match(DECOR_AROUND)[1] || no[1] + '番') : s;
}
const isHeadName = (s) => BARE_HEAD.test(s) || /^[0-9一二三四]番$/.test(s);
/** [A]・【B】・[2A] のように、記号だけで書いた見出し。かっこがある時だけ見出しと見なす */
const LETTER_HEAD = { A: ['verse', 'Aメロ'], B: ['pre', 'Bメロ'], C: ['bridge', 'ブリッジ'], D: ['bridge', 'ブリッジ'], S: ['chorus', 'サビ'] };
function letterHead(inside) {
  const m = headName(inside).match(/^[0-9]?\s*([A-DS])\s*[0-9]?['’]?$/);
  return m ? { kind: LETTER_HEAD[m[1]][0], label: LETTER_HEAD[m[1]][1], name: inside, quiet: false } : null;
}

function sectionOf(name) {
  const n = headName(name || '');
  if (!n) return null;
  for (const [kind, re, label] of SECTION_RULES) {
    if (!re.test(n)) continue;
    let ja = label;
    if (kind === 'chorus') {
      if (/final|last|大サビ|ラスサビ|ラストサビ|最後/i.test(n)) ja = 'ラスサビ';
      else if (/落ちサビ|quiet|soft/i.test(n)) ja = '落ちサビ';
    }
    if (kind === 'interlude' && /solo|ソロ/i.test(n)) ja = 'ソロ';
    return { kind, label: ja, name: n, quiet: ja === '落ちサビ' };
  }
  return null;
}

const ROUND_NOTE = /部分|パート|だけ|のみ|なし|無し|静か|激しく|フェード|インスト|演奏|前奏|間奏|後奏|ピアノ|ギター|ドラム/;

/** 歌詞の1行を、見出し・歌わない指示・歌詞に分ける */
function readRow(raw) {
  const t = String(raw).trim();
  if (!t) return { type: 'blank' };
  const head = t.match(/^[\[［【〔(（<＜〈《≪]\s*([^\]］】〕)）>＞〉》≫]{1,60}(?:[)）](?=\s*[\]］】〕]))?)\s*[\]］】〕)）>＞〉》≫]\s*(.*)$/);
  if (head) {
    const round = /^[(（<＜〈《≪]/.test(t);
    const inside = head[1].trim();
    const rest = head[2].trim();
    const sec = sectionOf(inside) || (round ? null : letterHead(inside));
    // 丸かっこは「(Oh yeah)」のように歌うことが多いので、区切りの名前だけの行に限る
    if (sec && (!round || (!rest && isHeadName(headName(inside))))) return { type: 'head', sec, rest };
    if (/^[\[［【]/.test(t)) return { type: 'note', text: inside, rest };
    if (/^[(（]/.test(t) && !rest && ROUND_NOTE.test(inside) && inside.length <= 24) return { type: 'note', text: inside, rest: '' };
  }
  if (isHeadName(headName(t))) {
    const sec = sectionOf(t);
    if (sec) return { type: 'head', sec, rest: '' };
  }
  // 行の途中にある [whisper] などの指示は、歌詞から外す
  const clean = t.replace(/[\[［][^\]］]*[\]］]/g, ' ').replace(/[ 　]{2,}/g, ' ').trim();
  // 見出しのつもりらしいのに名前が分からない行は、あとで「見出しですか」と聞く
  return clean ? { type: 'line', text: clean, headish: (HEADISH.test(t) && t.length <= 18) || /^[0-9]?[A-DS][0-9]?$/.test(t) } : { type: 'blank' };
}

/** 歌うのにかかる時間のめやす（漢字は平均2拍弱、英語は1語1.6拍ほど） */
function singSize(text) {
  let n = 0;
  const rest = String(text).replace(/[A-Za-z0-9'’]+/g, (w) => { n += 1 + w.length * 0.18; return ' '; });
  for (const c of rest) {
    if (/[一-鿿々〆]/.test(c)) n += 1.8;
    else if (/[ゃゅょャュョぁぃぅぇぉァィゥェォ]/.test(c)) n += 0;
    else if (/[ぁ-ゖァ-ヺー가-힣]/.test(c)) n += 1;
  }
  return Math.max(2, n);
}
const lineWeight = (text) => 1.1 + singSize(text) * 0.2;
const flat = (s) => String(s).toLowerCase().replace(/[\s　、。,.!！?？「」『』()（）♪〜~・…ー\-'’"“”]/g, '');

/**
 * 歌詞を区切りに分ける。
 * 返すもの：{ sections:[{kind,label,name,lines:[文字],note}], tagged（見出しがある）, gapped（空行で区切ってある）, tips:[文] }
 */
function readLyrics(raw) {
  const tips = [];
  const rows = oneBlank(String(raw || '').replace(/\r\n?/g, '\n').split('\n').map(readRow));
  const tagged = rows.some((r) => r.type === 'head');
  const odd = [...new Set(rows.filter((r) => r.headish).map((r) => r.text))];
  if (odd.length) tips.push(odd.slice(0, 3).map((x) => '「' + x + '」').join('') + 'は見出しですか？ どの部分か分からなかったので、歌詞として置きました。見出しなら [Aメロ]・[サビ]・[間奏] のように書き直してください。');
  let sections = [];
  let gapped = false;
  let cur = null;
  const open = (sec) => {
    cur = Object.assign({ kind: 'verse', label: 'Aメロ', name: '', quiet: false }, sec, { lines: [], note: '' });
    sections.push(cur);
  };
  const openPlain = () => open({ label: tagged ? 'はじめ' : '歌' });
  rows.forEach((r) => {
    if (r.type === 'head') { open(r.sec); if (r.rest) cur.lines.push(r.rest); return; }
    if (r.type === 'note') {
      if (!cur) openPlain();
      cur.note = (cur.note ? cur.note + '、' : '') + r.text;
      if (r.rest) cur.lines.push(r.rest);
      return;
    }
    if (r.type === 'blank') { if (!tagged && cur && cur.lines.length) cur = null; return; }
    if (!cur) openPlain();
    cur.lines.push(r.text);
  });
  if (tagged) {
    // [Chorus] とだけ書いて2回目の歌詞を省く書き方がある。前のサビと同じ歌詞として扱う
    let last = null;
    let repeated = 0;
    sections.forEach((s) => {
      if (s.kind !== 'chorus') return;
      if (s.lines.length) last = s;
      else if (last) { s.lines = last.lines.slice(); repeated++; }
    });
    if (repeated) tips.push('歌詞が書かれていないサビは、前のサビと同じ歌詞として置きました。');
    sections = sections.filter((s) => s.lines.length || HAS_NO_SONG[s.kind]);
  } else {
    sections = sections.filter((s) => s.lines.length);
    gapped = sections.length > 1;
    sections = sections.flatMap(splitLong);
    markRepeats(sections);
  }
  return { sections, tagged, gapped, tips };
}

/** 1行ごとに空行をはさんだ歌詞では、空行は区切りではない。2行以上あいた所だけを区切りにする */
function oneBlank(rows) {
  const groups = [];
  let inside = false;
  rows.forEach((r) => {
    if (r.type === 'blank') { inside = false; return; }
    if (inside) groups[groups.length - 1] += 1; else groups.push(1);
    inside = true;
  });
  const single = groups.filter((n) => n === 1).length;
  if (rows.some((r) => r.type === 'head') || groups.length < 6 || single < groups.length * 0.8) return rows;
  return rows.filter((r, i) => r.type !== 'blank' || (rows[i - 1] && rows[i - 1].type === 'blank'));
}

/**
 * 2行以上つづけて同じ歌詞がくり返される所（サビらしい所）の切れ目。
 * 返すのは、新しいかたまりが始まる行の番号。空行も見出しも無い歌詞で、サビの頭を行数で切ってしまわないため。
 */
function repeatEdges(texts) {
  const k = texts.map(flat);
  const n = k.length;
  const same = (i, j) => k[i].length > 3 && k[i] === k[j];
  const edges = new Set();
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!same(i, j) || (i && same(i - 1, j - 1))) continue;
      let L = 1;
      while (j + L < n && i + L < j && same(i + L, j + L)) L++;
      if (L >= 2) [i, i + L, j, j + L].forEach((x) => edges.add(x));
    }
  }
  return edges;
}
/** ひとかたまりで貼られた長い歌詞は、くり返しの切れ目か、4行ずつに分ける */
function splitLong(s) {
  if (s.lines.length <= 8) return [s];
  const edges = repeatEdges(s.lines);
  if (edges.size) {
    const parts = [];
    s.lines.forEach((l, i) => { const p = parts[parts.length - 1]; if (!p || edges.has(i) || p.length >= 8) parts.push([l]); else p.push(l); });
    return parts.map((lines, i) => Object.assign({}, s, { lines, note: i ? '' : s.note }));
  }
  const out = [];
  for (let i = 0; i < s.lines.length; i += 4) {
    out.push(Object.assign({}, s, { lines: s.lines.slice(i, i + 4), note: i ? '' : s.note }));
  }
  if (out[out.length - 1].lines.length === 1) {
    const tail = out.pop();
    out[out.length - 1].lines = out[out.length - 1].lines.concat(tail.lines);
  }
  return out;
}

/** 見出しがない歌詞で、同じ言葉がくり返されるかたまりをサビと見なす */
function markRepeats(sections) {
  const keys = sections.map((s) => s.lines.map(flat));
  sections.forEach((s, i) => {
    const twin = keys.some((k, j) => j !== i
      && k.filter((l) => l.length > 3 && keys[i].includes(l)).length >= Math.max(1, Math.min(k.length, keys[i].length) * 0.5));
    if (twin) { s.kind = 'chorus'; s.label = 'サビ'; s.guessed = true; }
  });
  let n = 0;
  sections.forEach((s) => { if (s.kind !== 'chorus') { n += 1; s.label = '歌' + n; } });
}

/* ════ 2. 時刻つきのデータを読む ════ */
function clock(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v == null ? '' : v).trim().replace(',', '.');
  const m = s.match(/^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/);
  if (m) return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  const x = s.match(/^(\d+(?:\.\d+)?)\s*(ms|s|秒)?$/i);
  return x ? Number(x[1]) / (x[2] && x[2].toLowerCase() === 'ms' ? 1000 : 1) : null;
}
// Suno・Whisper・各社の書き出しで使われる名前。どれが来ても読めるようにする
const K_TEXT = ['word', 'text', 'lyric', 'lyrics', 'line', 'content', 'value', 'sentence', 'token', 'w', 'punctuated_word', 'words'];
const K_START = ['start_s', 'start', 'start_time', 'startTime', 'startSec', 'start_sec', 'startS', 'begin', 'from', 'time', 't', 'start_ms', 'startMs', 'startTimeMs', 'offset'];
const K_END = ['end_s', 'end', 'end_time', 'endTime', 'endSec', 'end_sec', 'endS', 'to', 'stop', 'end_ms', 'endMs', 'endTimeMs'];

function readItem(o) {
  if (!o || typeof o !== 'object') return null;
  if (Array.isArray(o)) {
    const s = o.filter((v) => typeof v === 'string');
    const n = o.filter((v) => typeof v === 'number');
    return s.length === 1 && n.length ? { text: s[0], s: n[0], e: n.length > 1 ? n[1] : null } : null;
  }
  const kt = K_TEXT.find((k) => has(o, k) && typeof o[k] === 'string');
  if (!kt) return null;
  const ks = K_START.find((k) => has(o, k) && clock(o[k]) != null);
  // 失敗した語（success:false）の時刻は当てにならないので、文字だけ使う
  if (!ks || o.success === false) return ks || K_START.some((k) => has(o, k)) || o.success === false ? { text: o[kt], s: null, e: null } : null;
  const ke = K_END.find((k) => has(o, k) && clock(o[k]) != null);
  const sec = (k, v) => (/ms$/i.test(k) ? clock(v) / 1000 : clock(v));
  return { text: o[kt], s: sec(ks, o[ks]), e: ke ? sec(ke, o[ke]) : null };
}

/** JSON の中から、文字と時刻の並びを探す。語ごとと行ごとの両方があれば、数の多いほうを使う */
function findTimed(node) {
  const found = [];
  const walk = (v, d) => {
    if (!v || typeof v !== 'object' || d > 7) return;
    if (!Array.isArray(v)) { Object.keys(v).forEach((k) => walk(v[k], d + 1)); return; }
    const items = v.map(readItem);
    const good = items.filter((x) => x && x.s != null).length;
    if (good < Math.max(1, v.length * 0.5)) { v.forEach((x) => walk(x, d + 1)); return; }
    // 行の中に語が入っている形（[{text, words:[…]}]）は、行の切れ目を残して語を並べる
    const kids = v.map((o) => (o && !Array.isArray(o) && Array.isArray(o.words) ? o.words.map(readItem).filter(Boolean) : []));
    if (kids.filter((k) => k.length).length >= v.length * 0.5) {
      const all = [];
      kids.forEach((k, i) => (k.length ? k : [items[i]]).forEach((w, j) => { if (w) all.push(Object.assign({}, w, { head: j === 0 })); }));
      found.push(all);
    } else found.push(items.filter(Boolean));
  };
  walk(node, 0);
  return found.sort((a, b) => b.length - a.length)[0] || null;
}

/** 語の並びを行にまとめる。改行も行の頭の印も無いデータは、間が空いた所で行を分ける */
function groupWords(words) {
  const lines = [];
  let cur = null;
  let prev = null;
  const breaks = words.some((w) => w.head || /\n/.test(w.text));
  const wordy = !breaks && words.filter((w) => singSize(w.text) > 8).length > words.length * 0.4;
  const open = () => { cur = { text: '', start: null, end: null }; lines.push(cur); };
  words.forEach((w) => {
    if (!cur || w.head || wordy) open();
    else if (!breaks && prev && w.s != null && prev.e != null) {
      const gap = w.s - prev.e;
      const size = singSize(cur.text);
      if (gap > 0.9 || (gap > 0.35 && size >= 10) || size >= 30) open();
    }
    const parts = String(w.text).replace(/\r/g, '').split('\n');
    // Suno のデータは「語尾＋改行＋次の行の頭」が1語になることがある。時刻は、最初に文字のある行にだけ付ける
    const owner = parts.findIndex((x) => x.trim());
    parts.forEach((p, i) => {
      if (i) open();
      if (!p.trim()) return;
      const glue = /[A-Za-z0-9'’,.!?]$/.test(cur.text) && /^[A-Za-z0-9'’(]/.test(p) ? ' ' : '';
      cur.text += glue + p;
      if (i === owner && w.s != null) {
        if (cur.start == null) cur.start = w.s;
        cur.end = w.e == null ? w.s : w.e;
      }
    });
    if (w.s != null) prev = w;
  });
  return lines.filter((l) => l.text.trim());
}

/** 時刻の無い行は、前後の行のあいだに等しく置く */
function fillTimes(lines) {
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].start != null) continue;
    let j = i;
    while (j < lines.length && lines[j].start == null) j++;
    const before = i ? lines[i - 1] : null;
    const after = lines[j] || null;
    if (!before && !after) return;
    const from = before ? (before.end != null ? before.end : before.start + 2) : Math.max(0, after.start - 3 * (j - i));
    const to = after ? Math.max(after.start, from + 0.2) : from + 3 * (j - i);
    const step = (to - from) / (j - i);
    for (let k = i; k < j; k++) {
      lines[k].start = from + step * (k - i);
      lines[k].end = lines[k].start + step * 0.95;
      lines[k].guessed = true;
    }
    i = j;
  }
}

/** 見出しの行を外して、時刻のある歌詞の行だけにする */
function toTimed(rows, format) {
  const lines = [];
  let tag = null;
  rows.forEach((r) => {
    const p = readRow(r.text);
    if (p.type === 'head') tag = p.sec.name;
    const text = p.type === 'line' ? p.text : p.rest;
    if (!text || /^[♪〜～\s・-]+$/.test(text)) return;
    lines.push({ text, start: r.start, end: r.end, tag });
    tag = null;
  });
  if (!lines.length) return { error: '時刻は読めましたが、歌詞の文字が入っていませんでした。' };
  if (lines.every((l) => l.start == null)) return { error: '歌詞の文字は読めましたが、時刻が入っていませんでした。' };
  const missing = lines.filter((l) => l.start == null).length;
  fillTimes(lines);
  const sorted = lines.slice().sort((a, b) => a.start - b.start);
  sorted.forEach((l, i) => {
    const next = sorted[i + 1];
    const guess = l.start + Math.max(1.5, lineWeight(l.text));
    if (l.end == null || l.end <= l.start) l.end = guess;
    if (next && l.end > next.start) l.end = Math.max(l.start + 0.2, next.start);
  });
  return { format, lines: sorted, count: sorted.length, missing };
}

function parseLrc(text) {
  let off = 0;
  const ev = [];
  text.split(/\r?\n/).forEach((raw) => {
    const o = raw.match(/^\s*\[\s*offset\s*:\s*([+-]?\d+)\s*\]/i);
    if (o) { off = -Number(o[1]) / 1000; return; }
    let r = raw.trim();
    const heads = [];
    let m = r.match(/^\[\s*(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\s*\]\s*/);
    while (m) {
      heads.push(Number(m[1]) * 60 + Number(m[2]) + (m[3] ? Number('0.' + m[3]) : 0));
      r = r.slice(m[0].length);
      m = r.match(/^\[\s*(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\s*\]\s*/);
    }
    if (!heads.length) return;
    const words = r.replace(/[<＜]\s*\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\s*[>＞]/g, '').trim();
    heads.forEach((h) => ev.push({ t: Math.max(0, h + off), text: words }));
  });
  ev.sort((a, b) => a.t - b.t);
  // 文字のない時刻は「ここで歌が切れる」という印
  const rows = ev.map((e, i) => ({ text: e.text, start: e.t, end: ev[i + 1] && !ev[i + 1].text ? ev[i + 1].t : null })).filter((e) => e.text);
  return rows.length ? toTimed(rows, 'LRC') : { error: 'この LRC の中に、時刻のついた歌詞が見つかりませんでした。' };
}

const CUE_TIME = '(?:(\\d+):)?(\\d{1,2}):(\\d{1,2})[.,](\\d{1,3})';
const CUE = new RegExp('^\\s*' + CUE_TIME + '\\s*-->\\s*' + CUE_TIME);
function parseCues(text, format) {
  const rows = text.replace(/\r\n?/g, '\n').split('\n');
  const cues = [];
  const tm = (h, m, s, f) => Number(h || 0) * 3600 + Number(m) * 60 + Number(s) + Number('0.' + f);
  for (let i = 0; i < rows.length; i++) {
    const m = rows[i].match(CUE);
    if (!m) continue;
    const body = [];
    let k = i + 1;
    for (; k < rows.length && rows[k].trim() && !CUE.test(rows[k]); k++) body.push(rows[k]);
    // 空の行がない SRT では、次の番号が本文に混ざる
    if (k < rows.length && CUE.test(rows[k]) && body.length && /^\s*\d+\s*$/.test(body[body.length - 1])) body.pop();
    i = k - 1;
    const clean = body.map((b) => b.replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()).filter(Boolean);
    clean.filter((c) => readRow(c).type === 'head').forEach((c) => cues.push({ text: c, start: null, end: null }));
    const said = clean.filter((c) => readRow(c).type !== 'head').join('　');
    if (said) cues.push({ text: said, start: tm(m[1], m[2], m[3], m[4]), end: tm(m[5], m[6], m[7], m[8]) });
  }
  return cues.length ? toTimed(cues, format) : { error: 'この ' + format + ' の中に字幕が見つかりませんでした。' };
}

function looseJson(text) {
  try { return JSON.parse(text); } catch (e) {
    const a = text.search(/[\[{]/);
    const b = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'));
    if (a < 0 || b <= a) return undefined;
    try { return JSON.parse(text.slice(a, b + 1)); } catch (e2) { return undefined; }
  }
}
function parseJson(text) {
  const j = looseJson(text);
  if (j === undefined) return { error: 'JSON の途中が欠けているようです。最初から最後までコピーして、もう一度貼ってください。' };
  const words = findTimed(j);
  if (!words) {
    if (/process|pending|queue|running/i.test(String((j && j.status) || ''))) return { error: 'まだ時刻の用意が終わっていないデータです（status が完了になっていません）。少し待って、取り直してください。' };
    return { error: 'この JSON の中に、歌詞の文字と時刻（start・end など）の組が見つかりませんでした。' };
  }
  // 秒ではなくミリ秒で書かれているデータ
  if (Math.max(...words.map((w) => w.s || 0)) > 3600) {
    words.forEach((w) => { if (w.s != null) w.s /= 1000; if (w.e != null) w.e /= 1000; });
  }
  return toTimed(groupWords(words), 'JSON');
}

const T_WORD = '(\\d{1,2}:\\d{2}(?::\\d{2})?(?:[.,]\\d{1,3})?|\\d{1,4}\\.\\d{1,3})';
const LOOSE = new RegExp('^\\s*[\\[(（]?\\s*' + T_WORD + '\\s*(?:s|秒)?\\s*(?:(?:-|–|—|〜|~|→|to)\\s*' + T_WORD + '\\s*(?:s|秒)?)?\\s*[\\])）]?\\s*[:：|｜\\-–\\s]\\s*(.*)$');
/** 「0:14 始発を待つ」「[0:14.5 - 0:18] …」のように、行の頭に時刻が書かれた文字 */
function parseLoose(text) {
  const all = text.split(/\r?\n/).filter((l) => l.trim());
  const rows = [];
  let hit = 0;
  all.forEach((l) => {
    const m = l.match(LOOSE);
    if (m && m[3].trim()) { hit++; rows.push({ text: m[3].trim(), start: clock(m[1]), end: m[2] ? clock(m[2]) : null }); }
    else if (readRow(l).type === 'head') rows.push({ text: l, start: null, end: null });
  });
  return hit >= 2 && hit >= all.length * 0.5 ? toTimed(rows, '時刻つきの文字') : null;
}

/**
 * 貼られた文字が時刻データなら読む。ただの歌詞なら null。
 * 返すもの：{ format, lines:[{text,start,end,tag}], count } か { error:'日本語の説明' }
 */
function readTimed(input) {
  const text = String(input || '').replace(/^\uFEFF/, '').replace(/^\s*`{3}[a-z]*\s*\n/i, '').replace(/\n`{3}\s*$/, '').trim();
  if (!text) return null;
  if (/^WEBVTT/.test(text)) return parseCues(text, 'VTT');
  if (/\d{1,2}:\d{1,2}[.,]\d{1,3}\s*-->/.test(text)) return parseCues(text, 'SRT');
  const rows = text.split('\n').filter((l) => l.trim());
  const lrc = (text.match(/^\s*\[\s*\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\s*\]/gm) || []).length;
  if (lrc >= Math.min(2, Math.max(1, rows.length * 0.3))) return parseLrc(text);
  if (/^[{\[]/.test(text) && /"[^"]*"\s*[:,\]]/.test(text)) return parseJson(text);
  if (/[{\[]/.test(text) && /"(?:start|begin|word|time)[^"]*"\s*:/i.test(text)) return parseJson(text);
  return parseLoose(text);
}

/** Suno の拍のデータは、実際の音より少し遅い（実測で約0.035秒）。そのぶん早める */
const SUNO_BEAT_LATE = 0.035;
/** Suno の曲の分析（beats・bpm・sections）を読む。ちがう文字なら null */
function readAnalysis(input) {
  const text = String(input || '').trim();
  if (!/"(beats|sections|bpm)"/.test(text)) return null;
  const j = looseJson(text);
  if (!j || typeof j !== 'object') return null;
  const node = [j, j.analysis, j.result, j.data].find((x) => x && typeof x === 'object' && (x.beats || x.sections || x.bpm));
  if (!node) return null;
  const first = (o, keys) => { const k = keys.find((x) => o[x] != null); return k ? clock(o[k]) : null; };
  const beats = (Array.isArray(node.beats) ? node.beats : [])
    .map((b) => (typeof b === 'number' ? { t: b, bar: null } : { t: first(b, ['time', 'time_s', 'start_s', 'start', 't']), bar: b.bar_position != null ? b.bar_position : null }))
    .filter((b) => b.t != null).map((b) => ({ t: Math.max(0, b.t - SUNO_BEAT_LATE), bar: b.bar }));
  const sections = (Array.isArray(node.sections) ? node.sections : []).map((s) => {
    const start = first(s, ['start_s', 'start']);
    const d = first(s, ['duration_s', 'duration']);
    const e = first(s, ['end_s', 'end']);
    return { label: String(s.label || s.name || ''), start, end: e != null ? e : d != null && start != null ? start + d : null };
  }).filter((s) => s.start != null);
  return beats.length || sections.length || node.bpm ? { bpm: clock(node.bpm), beats, sections } : null;
}

/* ════ 3. 拍 ════ */
/**
 * 音の立ち上がりの並びから、拍の間隔と最初の拍の位置を細かく決める。
 * 画面に出す BPM は整数だが、整数のままだと3分の曲の終わりで2秒ほどずれるので、小数まで探す。
 */
function fitBeats(onset, rate, bpm, duration) {
  if (!onset || onset.length < rate * 8 || !bpm) return null;
  let sum = 0;
  for (let i = 0; i < onset.length; i++) sum += onset[i];
  if (!(sum > 0)) return null;
  const at = (b) => {
    const w = (2 * Math.PI * (b / 60)) / rate;
    let re = 0;
    let im = 0;
    for (let i = 0; i < onset.length; i++) { if (onset[i]) { re += onset[i] * Math.cos(w * i); im += onset[i] * Math.sin(w * i); } }
    return { mag: Math.hypot(re, im) / sum, ph: Math.atan2(im, re), b };
  };
  let best = at(bpm);
  const seek = (from, to, step) => { for (let b = from; b <= to; b += step) { const r = at(b); if (r.mag > best.mag) best = r; } };
  seek(bpm * 0.965, bpm * 1.035, 0.15);
  seek(best.b - 0.15, best.b + 0.15, 0.02);
  if (best.mag < 0.16) return null; // 拍がはっきりしない曲では、無理に合わせない
  const period = 60 / best.b;
  let first = (best.ph / (2 * Math.PI)) * period;
  while (first < 0) first += period;
  const beats = [];
  for (let t = first; t < duration; t += period) beats.push({ t, bar: null });
  return { bpm: Math.round(best.b * 10) / 10, beats, sure: best.mag };
}
function nearest(list, t) {
  if (!list || !list.length) return null;
  let lo = 0;
  let hi = list.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t < t) lo = m + 1; else hi = m; }
  const b = list[lo];
  const a = list[lo - 1];
  return a && t - a.t < b.t - t ? a : b;
}
/** いちばん近い拍に寄せる。小節の頭がわかり、近くにあれば、そちらを選ぶ */
function snap(t, beats, wantBar) {
  const b = nearest(beats, t);
  if (!b) return t;
  const gap = beats.length > 1 ? beats[1].t - beats[0].t : 0.5;
  if (wantBar) {
    const h = nearest(beats.filter((x) => x.bar === 1), t);
    if (h && Math.abs(h.t - t) <= gap * 2.05) return h.t;
  }
  return Math.abs(b.t - t) <= gap * 0.75 ? b.t : t;
}

/* ════ 4. 区切りを曲の時間に置く ════ */
const SOUND_SIGN = { chorus: 1, post: 0.6, pre: 0.05, verse: -0.35, bridge: -0.3, interlude: -0.2, intro: -0.7, outro: -0.6 };

/**
 * 時刻データがないとき。区切りの長さのめやす（行の多さ）と、音の大きさ（サビは大きく、前奏・間奏は小さい）を
 * 両方見て、いちばん無理のない切れ目を総当たりで選ぶ（動的計画法）。
 */
function placeSections(sections, D, audio) {
  const profile = audio && audio.energyProfile && audio.energyProfile.length >= D * 0.6 ? audio.energyProfile : null;
  const base = sections.map((s) => {
    if (s.kind === 'intro') return clamp(D * 0.06, 3, 14);
    if (s.kind === 'outro') return clamp(D * 0.06, 3, 16);
    if (s.kind === 'interlude') return clamp(D * 0.07, 3, s.label === 'ソロ' ? 20 : 16);
    return s.lines.reduce((n, l) => n + lineWeight(l), 0) * 1.25;
  });
  const sings = sections.map((s) => !HAS_NO_SONG[s.kind]);
  const sum = (test) => base.reduce((n, b, i) => n + (test(i) ? b : 0), 0);
  const still = sum((i) => !sings[i]);
  const sung = sum((i) => sings[i]);
  // 歌う所の長さは、曲の残り時間に合わせて伸び縮みさせる。前奏・間奏は、余った時間も少し引き受ける
  const stretch = sung ? Math.max(D * 0.35, D - still) / sung : 1;
  const songRate = clamp(stretch, 0.2, 2.6);
  const rest = Math.max(0, D - sung * songRate);
  const want = base.map((b, i) => (sings[i] ? b * songRate : b * (rest / (still || 1))));
  const total = want.reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < want.length; i++) want[i] = Math.max(0.5, (want[i] * D) / total);

  const step = D > 900 ? 2 : 1;
  const N = Math.max(sections.length, Math.round(D / step));
  const score = new Float64Array(N + 1);
  let power = 0;
  if (profile) {
    const v = [];
    for (let i = 0; i < N; i++) v.push(profile[Math.min(profile.length - 1, Math.floor(i * step))]);
    const mean = v.reduce((a, b) => a + b, 0) / N;
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) * (b - mean), 0) / N);
    const order = v.slice().sort((a, b) => a - b);
    const hi = order[Math.floor(N * 0.9)] || 1;
    const lo = order[Math.floor(N * 0.1)] || 0;
    // 音の大きさがほとんど変わらない曲では、行の多さだけで決める
    power = clamp((hi - lo) / hi / 0.35, 0, 1);
    v.forEach((x, i) => { score[i + 1] = score[i] + clamp((x - mean) / (sd || 1), -2, 2); });
  }
  const n = sections.length;
  const INF = 1e15;
  let prev = new Float64Array(N + 1).fill(INF);
  prev[0] = 0;
  const back = [];
  for (let i = 0; i < n; i++) {
    const cur = new Float64Array(N + 1).fill(INF);
    const from = new Int32Array(N + 1).fill(-1);
    const w = want[i] / step;
    const lo = Math.max(1, Math.floor(w * 0.45));
    const hi = Math.max(lo + 1, Math.ceil(w * 2.2));
    const sign = (sections[i].quiet ? -0.3 : SOUND_SIGN[sections[i].kind] || 0) * power;
    for (let e = 1; e <= N; e++) {
      for (let L = lo; L <= hi && L <= e; L++) {
        const p = prev[e - L];
        if (p >= INF) continue;
        const r = Math.log(L / w);
        const c = p + 5 * r * r - (sign * (score[e] - score[e - L])) / 6;
        if (c < cur[e]) { cur[e] = c; from[e] = e - L; }
      }
    }
    back.push(from);
    prev = cur;
  }
  const edges = [];
  if (prev[N] < INF) {
    let e = N;
    for (let i = n - 1; i >= 0; i--) { edges[i] = [back[i][e] * step, e * step]; e = back[i][e]; }
  } else {
    let t = 0;
    want.forEach((w, i) => { edges[i] = [t, t + w]; t += w; });
  }
  edges[0][0] = 0;
  edges[n - 1][1] = D;
  return { edges, byEnergy: power > 0.15, stretch };
}

/** 歌詞の行（貼った歌詞）を、時刻データの行に結びつける。文字が少し違っていてもよい */
function matchLines(mine, timed) {
  const pairs = (s) => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); if (s.length === 1) o.add(s); return o; };
  const A = mine.map(flat);
  const B = timed.map((l) => flat(l.text));
  const ga = A.map(pairs);
  const gb = B.map(pairs);
  const sim = (i, j) => {
    if (!A[i] || !B[j]) return 0;
    if (A[i] === B[j]) return 1;
    let c = 0;
    ga[i].forEach((g) => { if (gb[j].has(g)) c++; });
    return (2 * c) / (ga[i].size + gb[j].size || 1);
  };
  const n = A.length;
  const m = B.length;
  const V = A.map((_, i) => B.map((__, j) => { const v = sim(i, j); return v >= 0.5 ? v + 0.02 : 0; }));
  const S = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) S[i][j] = Math.max(S[i + 1][j], S[i][j + 1], V[i][j] ? S[i + 1][j + 1] + V[i][j] : 0);
  const map = new Array(n).fill(-1);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (V[i][j] && Math.abs(S[i][j] - S[i + 1][j + 1] - V[i][j]) < 1e-9) { map[i] = j; i++; j++; }
    else if (S[i + 1][j] >= S[i][j + 1]) i++;
    else j++;
  }
  return map;
}

/** 歌詞の見出しがないとき、時刻の間の空いた所とデータの中の見出しで区切る */
function blocksFromLines(lines) {
  const blocks = [];
  const tagged = lines.some((x) => x.tag);
  // LRC は行の終わりが推定なので、ゆっくり歌うサビの途中にも間が空いて見える。くり返しで切れ目が分かるときは、長い間だけで切る
  const edges = tagged ? new Set() : repeatEdges(lines.map((l) => l.text));
  let cur = null;
  let prev = null;
  lines.forEach((l, i) => {
    const sec = l.tag ? sectionOf(l.tag) : null;
    if (!cur || sec || edges.has(i) || (prev && l.start - prev.end > (edges.size ? 6 : 4)) || (!tagged && cur.lines.length >= 8)) {
      cur = Object.assign({ kind: 'verse', label: '歌', name: '', quiet: false }, sec, { lines: [], note: '', tagged: !!sec });
      blocks.push(cur);
    }
    cur.lines.push(l);
    prev = l;
  });
  if (!tagged) {
    const keyed = blocks.map((b) => ({ kind: 'verse', label: '', lines: b.lines.map((l) => l.text) }));
    markRepeats(keyed);
    keyed.forEach((k, i) => { blocks[i].kind = k.kind; blocks[i].label = k.label; blocks[i].guessed = !!k.guessed; });
  }
  return blocks;
}

/** 見出しも、くり返しも無いとき。音がいちばん大きい区切りをサビと見なす */
function guessChorusByEnergy(blocks, audio, tagged) {
  const p = audio && audio.energyProfile;
  const songs = blocks.filter((b) => !HAS_NO_SONG[b.kind]);
  if (!p || tagged || songs.length < 2 || songs.some((b) => b.kind === 'chorus')) return false;
  const v = songs.map((b) => {
    const part = Array.from(p).slice(Math.floor(b.start), Math.max(Math.floor(b.start) + 1, Math.ceil(b.end)));
    return part.reduce((a, x) => a + x, 0) / (part.length || 1);
  });
  const max = Math.max(...v);
  const min = Math.min(...v);
  if (!(max > min * 1.25)) return false;
  songs.forEach((b, i) => { if (v[i] >= min + (max - min) * 0.7) { b.kind = 'chorus'; b.label = 'サビ'; b.guessed = true; } });
  return true;
}

function rescale(b, s, e) {
  const k = (e - s) / (b.end - b.start || 1);
  const f = (t) => s + (t - b.start) * k;
  b.lines.forEach((l) => { l.start = f(l.start); l.end = f(l.end); });
  b.start = s;
  b.end = e;
}

/** 時刻のある区切り。歌のあいだの空いた時間を、前奏・間奏・後奏として残す */
function fitTimed(blocks, D) {
  const songs = blocks.filter((b) => b.lines.length);
  const out = [];
  const still = (kind, src, start, end) => ({
    kind, label: src ? src.label : { intro: 'イントロ', interlude: '間奏', outro: 'アウトロ' }[kind],
    name: src ? src.name : '', note: src ? src.note : '', lines: [], start, end, added: !src,
  });
  let voice = 0;
  songs.forEach((b, i) => {
    const last = b.lines[b.lines.length - 1];
    b.start = b.lines[0].start;
    b.end = Math.min(D, Math.max(last.end, last.start + 0.5));
    const from = i ? blocks.indexOf(songs[i - 1]) + 1 : 0;
    const between = blocks.slice(from, blocks.indexOf(b)).find((x) => !x.lines.length);
    const gap = b.start - voice;
    // 見出しに間奏と書いてあれば短い間でも残し、書いてなければ6秒以上あいた所だけを間奏にする
    if (i ? gap >= (between ? 1.5 : 6) : gap >= 1) out.push(still(i ? 'interlude' : 'intro', between, voice, b.start));
    else if (i) out[out.length - 1].end = b.start;
    else b.start = 0;
    voice = b.end;
    out.push(b);
  });
  const lastSong = songs[songs.length - 1];
  const tail = blocks.slice(blocks.indexOf(lastSong) + 1).find((x) => !x.lines.length);
  if (D - voice >= (tail ? 1 : 2.5)) out.push(still(tail ? tail.kind : 'outro', tail, voice, D));
  else lastSong.end = D;
  return out;
}

/** 曲の時間に割り付けた区切りを作る。source は 'timed'（時刻データ）・'sound'（歌詞の量＋音の大きさ）・'lyrics'（歌詞の量だけ） */
function placeSong(o) {
  const D = o.duration;
  const audio = o.audio || null;
  const read = readLyrics(o.lyrics);
  const tips = read.tips.slice();
  let blocks = null;
  let source;
  let use = null;
  if (o.timed && o.timed.lines && o.timed.lines.length) {
    const inside = o.timed.lines.filter((l) => l.start < D - 0.05).map((l) => Object.assign({}, l));
    const over = o.timed.lines.length - inside.length;
    if (over) tips.push('曲の長さより後ろの時刻がついた' + over + '行は使えませんでした。曲と時刻データが、同じ版のものか確かめてください。');
    if (inside.length) use = inside;
  }
  if (use && read.sections.some((s) => s.lines.length)) {
    const mine = read.sections.flatMap((s) => s.lines);
    const map = matchLines(mine, use);
    const hit = map.filter((x) => x >= 0).length;
    if (hit < Math.max(1, Math.min(mine.length, use.length) * 0.5)) {
      tips.push('歌詞の欄の言葉と、時刻データの言葉が合わなかったので、時刻データは使っていません。同じ曲のものか確かめてください。');
      use = null;
    } else {
      // 歌詞の欄にある行を主にする。時刻データに無い行は、前後のあいだに置く
      const rows = mine.map((text, i) => (map[i] >= 0 ? { text, start: use[map[i]].start, end: use[map[i]].end, tag: use[map[i]].tag } : { text, start: null, end: null, tag: null }));
      const miss = rows.filter((r) => r.start == null).length;
      fillTimes(rows);
      if (miss) tips.push('時刻データに見つからなかった' + miss + '行は、前後の行のあいだに置きました。');
      let k = 0;
      // 区切りとサビは歌詞の欄から取り、時刻データからは行の時刻だけを取る。
      // 区切りが1つも書かれていないとき（と、時刻データのほうに見出しがあるとき）だけ、時刻の並びから区切る
      const own = read.tagged || (read.gapped && !rows.some((r) => r.tag));
      blocks = own ? read.sections.map((s) => Object.assign({}, s, { lines: s.lines.map(() => rows[k++]) })) : blocksFromLines(rows);
    }
  }
  if (use) {
    source = 'timed';
    blocks = fitTimed(blocks || blocksFromLines(use), D);
  } else {
    const secs = read.sections.map((s) => Object.assign({}, s));
    if (!secs.length) secs.push({ kind: 'interlude', label: '歌なし', name: '', lines: [], note: '' });
    // 見出しに書かれていなくても、歌の前後には音だけの時間がある
    if (!HAS_NO_SONG[secs[0].kind] && D >= 60) secs.unshift({ kind: 'intro', label: 'イントロ', name: '', lines: [], note: '', added: true });
    if (!HAS_NO_SONG[secs[secs.length - 1].kind] && D >= 60) secs.push({ kind: 'outro', label: 'アウトロ', name: '', lines: [], note: '', added: true });
    const placed = placeSections(secs, D, audio);
    source = placed.byEnergy ? 'sound' : 'lyrics';
    if (placed.stretch > 2.6) tips.push('曲の長さに対して歌詞が少ないようです。歌のない時間が長い曲なら、歌詞に [間奏] を入れるか、時刻データを使うと合いやすくなります。');
    blocks = secs.map((s, i) => {
      const a = placed.edges[i][0];
      const b = placed.edges[i][1];
      const w = s.lines.map(lineWeight);
      const all = w.reduce((x, y) => x + y, 0) || 1;
      let t = a;
      return Object.assign({}, s, { start: a, end: b, lines: s.lines.map((text, k) => { const L = ((b - a) * w[k]) / all; const r = { text, start: t, end: t + L }; t += L; return r; }) });
    });
  }
  if (guessChorusByEnergy(blocks, audio, read.tagged)) tips.push('歌詞にサビの見出しがないので、音がいちばん大きい所をサビと見なしました。違うときは、歌詞に [サビ] と書いてください。');
  else if (blocks.some((b) => b.guessed)) tips.push('歌詞にサビの見出しがないので、くり返している所をサビと見なしました。違うときは、歌詞に [サビ] と書いてください。');
  else if (blocks.filter((b) => b.lines.length).length > 1 && !blocks.some((b) => b.kind === 'chorus')) tips.push('どこがサビか分からないので、全体を同じ調子で割りました。歌詞に [サビ] と書くと、そこを短く切って見せ場にします。');
  // 拍に寄せる。歌いだしの時刻がわかっているときは、その時刻をくずさない
  if (o.beats && o.beats.length && source !== 'timed') {
    for (let i = 1; i < blocks.length; i++) {
      const a = blocks[i - 1];
      const b = blocks[i];
      const t = snap(b.start, o.beats, true);
      if (t <= a.start + 0.5 || t >= b.end - 0.5) continue;
      rescale(a, a.start, t);
      rescale(b, t, b.end);
    }
  }
  return { blocks, source, tips };
}

/* ════ 5. カットに割る ════ */
/** 1カットの長さのめやす（秒）。サビは短く、静かな所は長めに（運営者の実作のコツ） */
const UNIT = { chorus: 2.8, post: 3.2, pre: 4, verse: 5, bridge: 5.2, interlude: 4.6, intro: 5, outro: 5.4 };
const unitOf = (b) => (b.quiet ? 5 : UNIT[b.kind] || 5);
/** 1カットがこれより短いと、絵を見分ける前に終わってしまう */
const SHORTEST = 0.8;
const suggestCount = (duration) => clamp(Math.round(duration / 4), 8, 120);

/** count 枚を、長さと「細かく切りたさ」に合わせて区切りへ配る */
function shareCuts(blocks, count) {
  const need = blocks.map((b) => (b.end - b.start) / unitOf(b));
  const cap = blocks.map((b) => Math.max(1, Math.floor((b.end - b.start) / SHORTEST)));
  const out = blocks.map(() => 1);
  for (let left = count - blocks.length; left > 0; left--) {
    let best = -1;
    let bv = 0;
    need.forEach((n, i) => { if (out[i] >= cap[i]) return; const v = n / (out[i] + 0.5); if (v > bv) { bv = v; best = i; } });
    if (best < 0) break;
    out[best]++;
  }
  return out;
}

function evenCuts(s, e, n, beats) {
  const out = [];
  let a = s;
  for (let i = 1; i <= n; i++) {
    let t = i === n ? e : s + ((e - s) * i) / n;
    if (i < n && beats && beats.length) {
      const q = snap(t, beats, false);
      if (q > a + 0.4 && q < e - 0.4) t = q;
    }
    out.push([a, t]);
    a = t;
  }
  return out;
}

/** 1つの区切りを k 枚に切る。歌の頭で切り、足りなければ行の途中を拍で切る */
function cutBlock(b, k, beats) {
  const L = b.lines;
  if (!L.length) return evenCuts(b.start, b.end, k, beats).map((c) => ({ start: c[0], end: c[1], lines: [], part: 1, parts: 1 }));
  // 行の持ち時間：その行の頭から次の行の頭まで。区切りの頭と終わりは区切りに合わせる
  const span = L.map((l, i) => ({ text: l.text, s: i ? l.start : b.start, e: i + 1 < L.length ? L[i + 1].start : b.end }));
  const cuts = [];
  if (k <= L.length) {
    let i = 0;
    for (let c = 0; c < k; c++) {
      const goal = b.start + ((b.end - b.start) * (c + 1)) / k;
      let j = i;
      while (j + 1 < span.length - (k - c - 1) && Math.abs(span[j + 1].e - goal) <= Math.abs(span[j].e - goal)) j++;
      if (c === k - 1) j = span.length - 1;
      cuts.push({ start: span[i].s, end: span[j].e, lines: span.slice(i, j + 1).map((x) => x.text), part: 1, parts: 1 });
      i = j + 1;
    }
    return cuts;
  }
  const n = span.map(() => 1);
  for (let left = k - span.length; left > 0; left--) {
    let best = 0;
    let bv = -1;
    span.forEach((x, i) => { const v = (x.e - x.s) / (n[i] + 0.5); if (v > bv) { bv = v; best = i; } });
    n[best]++;
  }
  span.forEach((x, i) => evenCuts(x.s, x.e, n[i], beats).forEach((c, p) => cuts.push({ start: c[0], end: c[1], lines: [x.text], part: p + 1, parts: n[i] })));
  return cuts;
}

/** カットの数が区切りより少ないとき、となりどうしをまとめる（短い所から先に。サビはなるべく残す） */
function mergeBlocks(blocks, count) {
  const out = blocks.map((b) => Object.assign({}, b));
  while (out.length > Math.max(1, count)) {
    let best = 0;
    let bv = Infinity;
    for (let i = 0; i + 1 < out.length; i++) {
      const len = out[i + 1].end - out[i].start;
      const v = len * (out[i].kind === 'chorus' || out[i + 1].kind === 'chorus' ? 1.6 : 1);
      if (v < bv) { bv = v; best = i; }
    }
    const a = out[best];
    const b = out[best + 1];
    const main = a.kind === 'chorus' || (b.kind !== 'chorus' && a.lines.length >= b.lines.length) ? a : b;
    out.splice(best, 2, Object.assign({}, main, { start: a.start, end: b.end, lines: a.lines.concat(b.lines), note: [a.note, b.note].filter(Boolean).join('、') }));
  }
  return out;
}

/** 自分で押した切れ目を正とし、歌詞はその時間に鳴っている行を入れる */
function cutByStamps(blocks, stamps, D) {
  const edge = [0, ...stamps, D];
  const all = blocks.flatMap((x) => x.lines);
  return edge.slice(0, -1).map((s, i) => {
    const e = edge[i + 1];
    const over = (a, b) => Math.min(b, e) - Math.max(a, s);
    const bi = blocks.reduce((best, b, k) => (over(b.start, b.end) > over(blocks[best].start, blocks[best].end) ? k : best), 0);
    const lines = all.filter((l) => (l.start >= s - 0.3 && l.start < e - 0.3) || over(l.start, l.end) > Math.min(1.2, (l.end - l.start) * 0.5));
    const cont = !!lines[0] && lines[0].start < s - 0.3;
    return { start: s, end: e, lines: lines.map((l) => l.text), part: cont ? 2 : 1, parts: cont ? 2 : 1, bi, stamped: true };
  });
}

const round2 = (t) => Math.round(t * 100) / 100;
/**
 * 絵コンテのカットを作る。
 * o = { lyrics, duration, count, timed, analysis, audio, beats, stamps }
 * 返すもの：{ cuts:[{i,start,end,kind,label,lines,part,parts,block,…}], blocks, source, tips }
 */
function layout(o) {
  const D = o.duration;
  const own = o.analysis && o.analysis.beats && o.analysis.beats.length ? o.analysis.beats : null;
  const beats = own || o.beats || null;
  const song = placeSong(Object.assign({}, o, { beats }));
  const tips = song.tips.slice();
  let blocks = song.blocks;
  // 0秒や、ほとんど同じ所を2回押したスタンプで、長さ0のカットを作らない
  const stamps = [...new Set((o.stamps || []).filter((t) => t > 0.25 && t < D - 0.25).map(round2))]
    .sort((a, b) => a - b).filter((t, i, a) => !i || t - a[i - 1] >= 0.2);
  let cuts;
  if (stamps.length) cuts = cutByStamps(blocks, stamps, D);
  else {
    let count = clamp(Math.round(o.count || suggestCount(D)), 1, 400);
    const most = Math.max(1, Math.floor(D / SHORTEST));
    if (count > most) { tips.push('曲の長さに対してカットが多すぎるので、' + most + 'カットにしました（1カットを' + SHORTEST + '秒より短くしないためです）。'); count = most; }
    if (count < blocks.length) blocks = mergeBlocks(blocks, count);
    const share = shareCuts(blocks, count);
    cuts = blocks.flatMap((b, bi) => cutBlock(b, share[bi], beats).map((c) => Object.assign(c, { bi })));
  }
  const times = {};
  blocks.forEach((b) => { if (!HAS_NO_SONG[b.kind]) { times[b.label] = (times[b.label] || 0) + 1; b.turn = times[b.label]; } });
  blocks.forEach((b) => { b.title = b.turn && times[b.label] > 1 && !/\d$/.test(b.label) ? b.label + b.turn : b.label; });
  const chorus = blocks.map((b, i) => (b.kind === 'chorus' ? i : -1)).filter((i) => i >= 0);
  const out = cuts.map((c, i) => {
    const b = blocks[c.bi];
    const head = !cuts[i - 1] || cuts[i - 1].bi !== c.bi;
    return {
      i, start: round2(c.start), end: round2(c.end), kind: b.kind, label: b.title, quiet: !!b.quiet, lines: c.lines, part: c.part, parts: c.parts,
      block: c.bi, head, note: head ? b.note || '' : '', lastChorus: chorus.length > 1 && c.bi === chorus[chorus.length - 1], guessed: !!b.guessed, stamped: !!c.stamped,
    };
  });
  // 丸めで、すき間や重なりを作らない
  out.forEach((c, i) => { c.start = i ? out[i - 1].end : 0; });
  out[out.length - 1].end = round2(D);
  return {
    cuts: out,
    blocks: blocks.map((b) => ({ kind: b.kind, label: b.title, start: round2(b.start), end: round2(b.end), lines: b.lines.map((l) => l.text), note: b.note || '' })),
    source: song.source, tips, snapped: !!(beats && beats.length),
  };
}

/** 0:14.5 の形。1カット2〜3秒の表では、秒だけだと同じ時刻が並んで見えるため、小数1けたまで出す */
function stampText(t) {
  const v = Math.round(t * 10) / 10;
  const m = Math.floor(v / 60);
  const s = v - m * 60;
  return m + ':' + (s < 9.95 ? '0' : '') + s.toFixed(1);
}

return { readTimed, readAnalysis, readLyrics, sectionOf, layout, fitBeats, suggestCount, stampText, singSize, HAS_NO_SONG };
});

/*
 * 字幕自動生成ツールの「渡し先ごとのファイル」を作るところ。
 * 画面（index.html）からも、テスト（node --test）からも同じものを使う。
 *
 * どの関数も cues という配列を受け取る。1つが字幕1枚ぶん：
 *   { text:歌詞の欄に書いた文字（/ もそのまま）, start, end:画面から消える時刻, singEnd:歌い終わり,
 *     section:区切りの名前, part:ここから新しい区切り, ct:1文字ごとの時刻（text の文字数と同じ長さ） }
 * 時刻は秒。「全体をずらす」を足したあとの値で渡す。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LyricExport = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ── 時刻の書き方 ──
   先に全体を整数へ丸めてから時・分・秒に割る。割ったあとで丸めると 00:00:01,1000 や 00:60.00 ができて、読み込みに失敗する */
const p2 = n => String(n).padStart(2, '0'), p3 = n => String(n).padStart(3, '0');
function clockMs(sec, sep) { const m = Math.max(0, Math.round((sec || 0) * 1000)); return `${p2(Math.floor(m / 3600000))}:${p2(Math.floor(m / 60000) % 60)}:${p2(Math.floor(m / 1000) % 60)}${sep}${p3(m % 1000)}`; }
const srtTime = s => clockMs(s, ','), vttTime = s => clockMs(s, '.');
function lrcTime(sec) { const c = Math.max(0, Math.round((sec || 0) * 100)); return `${p2(Math.floor(c / 6000))}:${p2(Math.floor(c / 100) % 60)}.${p2(c % 100)}`; }
function assTime(sec) { const c = Math.max(0, Math.round((sec || 0) * 100)); return `${Math.floor(c / 360000)}:${p2(Math.floor(c / 6000) % 60)}:${p2(Math.floor(c / 100) % 60)}.${p2(c % 100)}`; }

/* ── 歌詞の中の区切り（/ ／ | ｜）── */
const BREAK = /\s*[／\/｜|]\s*/;
function rowsOf(text) { const r = String(text).split(BREAK).map(s => s.trim()).filter(Boolean); return r.length ? r : [String(text).trim()]; }
const flat = text => rowsOf(text).join(' ');
/** 1文字ごとの時刻を、区切りを空白1つに直した文字の並びに付け替える。[{c,t}] を返す。時刻がなければ null */
function timedChars(cue) {
  const ch = [...cue.text]; if (!Array.isArray(cue.ct) || cue.ct.length !== ch.length || !ch.length) return null;
  const out = []; let gap = false;
  ch.forEach((c, i) => {
    if (/[\s　／\/｜|]/.test(c)) { gap = out.length > 0; return; }
    if (gap) { out.push({ c: ' ', t: cue.ct[i] }); gap = false; }
    out.push({ c, t: cue.ct[i] });
  });
  let last = cue.start; out.forEach(o => { o.t = last = Math.max(last, o.t); });   // 前の文字より前にもどらないように
  return out.length ? out : null;
}

/** 書き出す前の下ごしらえ：時刻の順に並べ、終わりが始まりより前にならないようにする */
function tidy(cues) {
  const a = cues.filter(c => c && c.text && c.text.trim() && isFinite(c.start)).map(c => ({ ...c, start: Math.max(0, c.start) })).sort((x, y) => x.start - y.start);
  a.forEach((c, i) => {
    const nx = a.slice(i + 1).find(z => z.start > c.start + 0.001);
    c.end = Math.max(c.start + 0.3, isFinite(c.end) ? c.end : c.start + 2); if (nx) c.end = Math.min(c.end, nx.start);
    c.singEnd = Math.min(Math.max(c.start + 0.2, isFinite(c.singEnd) ? c.singEnd : c.end), Math.max(c.start + 0.2, nx ? nx.start : Infinity));
  });
  return a;
}

/* ── 字幕ファイル ── */
function srt(cues) { return tidy(cues).map((c, i) => `${i + 1}\r\n${srtTime(c.start)} --> ${srtTime(c.end)}\r\n${rowsOf(c.text).join('\r\n')}\r\n`).join('\r\n'); }
function vtt(cues) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return 'WEBVTT\n\n' + tidy(cues).map(c => `${vttTime(c.start)} --> ${vttTime(c.end)}\n${rowsOf(c.text).map(esc).join('\n')}\n`).join('\n');
}
/** LRC。words=true で、語ごとの時刻 <mm:ss.xx> も入れる（1文字ごとの時刻がある行だけ） */
function lrc(cues, opt) {
  const o = opt || {}, a = tidy(cues), out = []; if (o.title) out.push(`[ti:${String(o.title).replace(/[\[\]\r\n]/g, ' ').trim()}]`);
  a.forEach((c, i) => {
    let body = flat(c.text); const tc = o.words ? timedChars(c) : null;
    if (tc) body = wordsOf(tc).map(w => `<${lrcTime(w.t)}>${w.s}`).join('');
    out.push(`[${lrcTime(c.start)}]${body}`);
    const nx = a[i + 1]; if (nx ? nx.start - c.end > 0.5 : true) out.push(`[${lrcTime(c.end)}]`);   // LRC には終わりの時刻がない。間奏の前は空の行を置いて消す
  });
  return out.join('\n') + '\n';
}
/** 日本語は1文字ずつ、英語は1語ずつにまとめる */
function wordsOf(tc) {
  const w = []; const latin = /[A-Za-z0-9À-ÿ'’\-]/;
  tc.forEach((x, i) => { const p = tc[i - 1]; if (w.length && (x.c === ' ' || (p && latin.test(p.c) && latin.test(x.c)) || /[、。，．！？!?,.」』）)ーぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(x.c))) w[w.length - 1].s += x.c; else w.push({ s: x.c, t: x.t }); });
  return w;
}

/* ── JIZURA（字面）に読み込ませる LRC ──
   / はカットの切れ目としてそのまま残す。4秒以上あく所と前奏には [間奏]、区切りの変わり目には空行を入れる */
const GAP = 4;
function jizura(cues, opt) {
  const o = opt || {}, a = tidy(cues), out = []; if (!a.length) return '';
  if (a[0].start >= GAP) out.push(`[${lrcTime(0)}][間奏]`);
  a.forEach((c, i) => {
    if (c.part && i) out.push('');
    out.push(`[${lrcTime(c.start)}]${rowsOf(c.text).join('/')}`);
    const nx = a[i + 1], stop = nx ? nx.start : o.duration;
    if (stop != null && isFinite(stop) && stop - c.singEnd >= GAP) out.push(`[${lrcTime(c.singEnd + 0.3)}][間奏]`);
  });
  return out.join('\n') + '\n';
}

/* ── lyric-motion-kit の lyrics.json ── */
function kit(cues) {
  const r3 = x => +x.toFixed(3);
  return JSON.stringify({ lines: tidy(cues).map(c => {
    const l = { start: r3(c.start), end: r3(c.singEnd), text: flat(c.text) }; if (c.section) l.section = c.section;
    const tc = timedChars(c); if (tc && tc.length === [...l.text].length) l.chars = tc.map(x => ({ c: x.c, t: r3(x.t) }));
    return l;
  }) }, null, 1) + '\n';
}

/* ── .ass（見た目つき字幕）── */
const assText = s => String(s).replace(/\\/g, '＼').replace(/\{/g, '｛').replace(/\}/g, '｝');
/** #rrggbb と透け具合（0=見える〜1=見えない）を ASS の色にする */
function assColor(hex, trans) { const n = parseInt(String(hex).slice(1), 16) || 0; return '&H' + [Math.round((trans || 0) * 255), n & 255, n >> 8 & 255, n >> 16 & 255].map(x => x.toString(16).padStart(2, '0').toUpperCase()).join(''); }
/** カラオケの塗り（\kf）。rows は表示する行ごとの文字 */
function karaoke(cue, rows) {
  const tc = timedChars(cue); if (!tc) return null; const list = tc.filter(x => x.c !== ' '), end = Math.max(cue.singEnd, list[list.length - 1].t + 0.1); let k = 0, prev = Math.round(cue.start * 100);
  const lead = Math.max(0, Math.round(list[0].t * 100) - prev); prev += lead;
  const body = rows.map(r => [...r].map(c => { if (/[\s　]/.test(c)) return c; const nx = k + 1 < list.length ? list[k + 1].t : end; k++; const z = Math.max(prev, Math.round(nx * 100)), d = z - prev; prev = z; return `{\\kf${d}}${assText(c)}`; }).join('')).join('\\N');
  return k === list.length ? (lead ? `{\\k${lead}}` : '') + body : null;
}
/** style: {W,H,font,size,color,color2,stroke色,outline,shadow,bold,spacing,box} ／ events: [{start,end,tags,text}]（text は \N や {} を入れたあとの形） */
function ass(style, events) {
  const s = style, f = (x, d) => String(+(+x).toFixed(d == null ? 2 : d));
  return `[Script Info]\n; 字幕自動生成ツールで作成\nScriptType: v4.00+\nPlayResX: ${s.W}\nPlayResY: ${s.H}\nWrapStyle: 2\nScaledBorderAndShadow: yes\nYCbCr Matrix: TV.709\n\n` +
    `[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n` +
    `Style: Default,${s.font},${f(s.size)},${s.color},${s.color2 || '&H000000FF'},${s.outlineColor},&H64000000,${s.bold ? -1 : 0},0,0,0,100,100,${f(s.spacing)},0,${s.box ? 3 : 1},${f(s.outline)},${f(s.shadow)},5,0,0,0,1\n\n` +
    `[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n` +
    events.map(e => `Dialogue: 0,${assTime(e.start)},${assTime(e.end)},Default,,0,0,0,,{${e.tags}}${e.text}`).join('\n') + '\n';
}

/* ── 一覧表（csv）── */
function csv(rows) { return '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n'); }

/* ── ZIP（圧縮なし・外の部品なし）──
   名前が UTF-8 だと伝える印（0x0800）を付ける。これがないと「つかいかた.txt」のような日本語の名前が化ける */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
/** files: [{name, data:Uint8Array}] → Uint8Array の並び（Blob にそのまま渡せる） */
function zip(files, when) {
  const enc = new TextEncoder(), u16 = n => [n & 255, n >> 8 & 255], u32 = n => [n & 255, n >>> 8 & 255, n >>> 16 & 255, n >>> 24 & 255], d = when || new Date();
  const time = u16(d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1), day = u16(Math.max(0, d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate()), UTF8 = u16(0x0800);
  const parts = [], central = []; let offset = 0, cen = 0;
  for (const f of files) {
    const name = enc.encode(f.name), sum = u32(crc32(f.data)), sz = u32(f.data.length), nl = u16(name.length);
    const lh = Uint8Array.from([0x50, 0x4b, 3, 4, ...u16(20), ...UTF8, 0, 0, ...time, ...day, ...sum, ...sz, ...sz, ...nl, 0, 0]);
    parts.push(lh, name, f.data);
    const ch = Uint8Array.from([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...UTF8, 0, 0, ...time, ...day, ...sum, ...sz, ...sz, ...nl, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(offset)]);
    central.push(ch, name); cen += ch.length + name.length; offset += lh.length + name.length + f.data.length;
  }
  return [...parts, ...central, Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cen), ...u32(offset), 0, 0])];
}

/** ファイル名にする曲名（使えない文字はよける）。マスタリングの画面で保存した WAV は「曲名_mastered_youtube_…_48k_24bit.wav」なので、いちばん後ろの「_mastered」から先だけを外して、元の曲名にそろえる（曲名そのものに _mastered が入っていても残す） */
function safeName(s, fallback) { const n = String(s || '').replace(/\.[A-Za-z0-9]{2,4}$/, '').replace(/^(.+)_mastered(_[a-z0-9.-]+)*_\d+(\.\d+)?k_\d+bit( ?\(\d+\))?$/i, '$1').replace(/[\\/:*?"<>|\s\u0000-\u001f]+/g, '_').replace(/^[_.]+|[_.]+$/g, ''); return [...n].slice(0, 40).join('').replace(/_+$/, '') || fallback || '歌詞'; }

return { srtTime, vttTime, lrcTime, assTime, rowsOf, flat, timedChars, tidy, srt, vtt, lrc, jizura, kit, ass, assText, assColor, karaoke, csv, crc32, zip, safeName, BREAK };
});

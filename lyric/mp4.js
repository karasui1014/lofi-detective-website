/*
 * 完成動画を MP4 にまとめるところ（外の部品は使わない）。
 * ブラウザの WebCodecs が作った H.264 の映像と AAC の音を、MP4 の箱に詰める。
 * もう1つ、音に反応する背景（スペクトラム）を、再生せずに計算で出す道具も入っている。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LyricMp4 = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const u8 = n => [n & 255], u16 = n => [n >>> 8 & 255, n & 255], u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], i32 = n => u32(n | 0);
const str = s => [...s].map(c => c.charCodeAt(0)), zeros = n => new Array(n).fill(0);
function cat(list) { let n = 0; for (const a of list) n += a.length; const o = new Uint8Array(n); let p = 0; for (const a of list) { o.set(a, p); p += a.length; } return o; }
function box(type, ...parts) { const b = cat(parts); return cat([u32(b.length + 8), str(type), b]); }
const full = (type, ver, flags, ...parts) => box(type, [ver, flags >>> 16 & 255, flags >>> 8 & 255, flags & 255], ...parts);
function list32(rows) { const o = new Uint8Array(rows.length * 4), v = new DataView(o.buffer); rows.forEach((x, i) => v.setUint32(i * 4, x >>> 0)); return o; }
function runs(a) { const o = []; for (const x of a) { const l = o[o.length - 1]; if (l && l[1] === x) l[0]++; else o.push([1, x]); } return o; }
const MATRIX = [...u32(0x10000), ...zeros(12), ...u32(0x10000), ...zeros(12), ...u32(0x40000000)];

/** AAC の設定（AudioSpecificConfig）を MP4 の形に包む */
function esds(asc, bitrate) {
  const d = (tag, body) => [tag, 0x80, 0x80, 0x80, body.length, ...body];
  return full('esds', 0, 0, d(3, [...u16(1), 0, ...d(4, [0x40, 0x15, 0, 0, 0, ...u32(bitrate), ...u32(bitrate), ...d(5, [...asc])]), ...d(6, [2])]));
}

/**
 * MP4 を組み立てる係。
 *   const m = create({ width, height, fps, sampleRate, channels, audioBitrate })
 *   m.setVideo(avcC, color)  m.addVideo(bytes, 時刻µs, キーフレームか)
 *   m.setAudio(asc)          m.addAudio(bytes)
 *   m.finish({ prime, seconds }) → Blob にそのまま渡せる並び
 * pack を渡すと、1秒ぶんたまるごとにまとめる（長い動画でメモリーを使いすぎないため）
 */
function create(o) {
  const TS = o.fps * 1000, AF = 1024, pack = o.pack || (x => x), V = [], A = []; let avcC = null, color = null, asc = null;
  const vg = [], ag = []; let vp = [], ap = [], vs = 0, as = 0;   // 1秒ごとの束
  const flush = (g, parts, from, to) => { if (parts.length) g.push({ data: pack(parts), from, to }); };
  return {
    setVideo(a, c) { if (!avcC) { avcC = a; color = c || null; } }, setAudio(a) { if (!asc) asc = a; },
    get ready() { return !!avcC; },
    addVideo(bytes, us, key) { V.push({ size: bytes.length, pts: Math.round(us * TS / 1e6), key: !!key }); vp.push(bytes); if (V.length % o.fps === 0) { flush(vg, vp, vs, V.length); vp = []; vs = V.length; } },
    addAudio(bytes) { A.push(bytes.length); ap.push(bytes); if (Math.floor(A.length * AF / o.sampleRate) > Math.floor((A.length - 1) * AF / o.sampleRate)) { flush(ag, ap, as, A.length); ap = []; as = A.length; } },
    finish(end) {
      flush(vg, vp, vs, V.length); vp = []; flush(ag, ap, as, A.length); ap = [];
      const hasA = A.length > 0 && !!asc, MT = 48000, durV = V.length / o.fps, durA = Math.min(durV, end && end.seconds || durV), prime = Math.max(0, end && end.prime || 0);
      // 並びが前後する符号化（Bフレーム）でも再生の順が正しくなるように、表示の時刻との差を書く
      const diff = V.map((s, i) => s.pts - i * 1000), low = Math.min(0, ...diff.filter((_, i) => i < 64)), ctts = diff.map(x => Math.max(0, x - low)), needC = ctts.some(x => x);
      const order = []; for (let i = 0; i < Math.max(vg.length, hasA ? ag.length : 0); i++) { if (vg[i]) order.push(['v', vg[i]]); if (hasA && ag[i]) order.push(['a', ag[i]]); }
      const sizeOf = (k, g) => { let n = 0; for (let i = g.from; i < g.to; i++) n += k === 'v' ? V[i].size : A[i]; return n; };
      const total = order.reduce((n, [k, g]) => n + sizeOf(k, g), 0), big = total + 16 > 0xFFFFFFF0;
      const build = base => {
        let p = base; const at = { v: [], a: [] }, cnt = { v: [], a: [] }; order.forEach(([k, g]) => { at[k].push(p); cnt[k].push(g.to - g.from); p += sizeOf(k, g); });
        const table = (k, sizes) => { const st = []; cnt[k].forEach((n, i) => { if (!st.length || st[st.length - 1][1] !== n) st.push([i + 1, n]); });
          return [full('stsc', 0, 0, u32(st.length), list32(st.flatMap(x => [x[0], x[1], 1]))), full('stsz', 0, 0, u32(0), u32(sizes.length), list32(sizes)),
            big ? full('co64', 0, 0, u32(at[k].length), list32(at[k].flatMap(x => [Math.floor(x / 2 ** 32), x % 2 ** 32]))) : full('stco', 0, 0, u32(at[k].length), list32(at[k]))]; };
        const trak = (id, isV, dur, media, mts, mdur, hdl, name, mhd, entry, extra, sizes) => box('trak',
          full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(Math.round(dur * MT)), zeros(8), u16(0), u16(isV ? 0 : 1), u16(isV ? 0 : 0x100), u16(0), MATRIX, u32((isV ? o.width : 0) * 65536), u32((isV ? o.height : 0) * 65536)),
          box('edts', full('elst', 0, 0, u32(1), u32(Math.round(dur * MT)), i32(media), u32(0x10000))),
          box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(mts), u32(mdur), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), str(hdl), zeros(12), str(name), [0]),
            box('minf', mhd, box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), box('stbl', full('stsd', 0, 0, u32(1), entry), ...extra, ...table(isV ? 'v' : 'a', sizes)))));
        const c = color, nclx = c ? [box('colr', str('nclx'), u16(c.primaries), u16(c.transfer), u16(c.matrix), [c.full ? 0x80 : 0])] : [];
        const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(o.width), u16(o.height), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), u16(0xFFFF), box('avcC', avcC), ...nclx);
        const vEx = [full('stts', 0, 0, u32(1), u32(V.length), u32(1000))]; if (needC) { const r = runs(ctts); vEx.push(full('ctts', 0, 0, u32(r.length), list32(r.flat()))); }
        const keys = V.map((s, i) => s.key ? i + 1 : 0).filter(Boolean); vEx.push(full('stss', 0, 0, u32(keys.length), list32(keys)));
        const T = [trak(1, true, durV, -low, TS, V.length * 1000, 'vide', 'VideoHandler', full('vmhd', 0, 1, zeros(8)), avc1, vEx, V.map(s => s.size))];
        if (hasA) { const mp4a = box('mp4a', zeros(6), u16(1), zeros(8), u16(o.channels), u16(16), zeros(4), u32(o.sampleRate * 65536), esds(asc, o.audioBitrate || 192000));
          T.push(trak(2, false, durA, prime, o.sampleRate, A.length * AF, 'soun', 'SoundHandler', full('smhd', 0, 0, zeros(4)), mp4a, [full('stts', 0, 0, u32(1), u32(A.length), u32(AF))], A)); }
        return box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(MT), u32(Math.round(durV * MT)), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(T.length + 1)), ...T);
      };
      const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), mh = big ? cat([u32(1), str('mdat'), u32(Math.floor((total + 16) / 2 ** 32)), u32((total + 16) % 2 ** 32)]) : cat([u32(total + 8), str('mdat')]);
      const size = build(0).length, moov = build(ftyp.length + size + mh.length);   // 目次を先頭に置く（読み込みながら再生できるように）。位置は目次の大きさで決まるので2回作る
      return [ftyp, moov, mh, ...order.flatMap(([, g]) => Array.isArray(g.data) ? g.data : [g.data])];
    },
  };
}

/* ── 音に反応する背景を、再生せずに計算する ──
   ブラウザの AnalyserNode（fftSize 256・なめらかさ 0.75）と同じ計算をして、プレビューと同じ見た目にする */
function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = re[i], c = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = c; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, w = -2 * Math.PI / len; for (let s = 0; s < n; s += len) for (let k = 0; k < h; k++) { const c = Math.cos(w * k), d = Math.sin(w * k), p = s + k, q = p + h, x = re[q] * c - im[q] * d, y = re[q] * d + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } }
}
function spectrum(channels, rate, fps) {
  const N = 256, win = Float64Array.from({ length: N }, (_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N)), hold = Math.pow(0.75, 60 / fps), mag = new Float64Array(N / 2), out = new Uint8Array(N / 2);
  return sec => {
    const e = Math.floor(sec * rate), re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) { const k = e - N + i; let v = 0; if (k >= 0) for (const c of channels) v += c[k] || 0; re[i] = v / channels.length * win[i]; }
    fft(re, im);
    for (let i = 0; i < N / 2; i++) { mag[i] = hold * mag[i] + (1 - hold) * Math.hypot(re[i], im[i]) / N; const db = mag[i] > 0 ? 20 * Math.log10(mag[i]) : -200; out[i] = Math.max(0, Math.min(255, Math.floor(255 * (db + 100) / 70))); }
    return out;
  };
}

return { create, spectrum };
});

// 音の計算のテスト。実行： node --test mastering/tests/*.test.mjs
// 試験用の音はその場で作る（音のファイルはリポジトリに入れない）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const D = require('../dsp.js'), T = require('../tuning.js')
const FS = 48000

const rng = (s = 1) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2147483648 - 1 }
const make = (sec, f, fs = FS) => { const n = Math.round(sec * fs), L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { const v = f(i / fs, i); L[i] = Array.isArray(v) ? v[0] : v; R[i] = Array.isArray(v) ? v[1] : v } return { L, R, n, fs } }
const io = (s, out, more = {}) => ({ read: async (a, n) => [s.L.slice(a, a + n), s.R.slice(a, a + n)], write: async (a, [l, r]) => { out.L.set(l, a); out.R.set(r, a) }, ...more })
const analyze = s => D.analyze(io(s), { length: s.n, fs: s.fs })
async function master(s, id, { amt = 1, clean = 'soft', more } = {}) {
  const an = await analyze(s), out = { L: new Float32Array(s.n), R: new Float32Array(s.n), n: s.n, fs: s.fs }
  const r = await D.master(io(s, out, more), { length: s.n, fs: s.fs, P: T.resolve(T.PRESETS.find(p => p.id === id), amt, clean), srcLufs: an.lufs, engine: T.ENGINE })
  return { out, r, an }
}
// 曲らしい音：低音＋和音＋拍ごとの太鼓とシャリ音。前半は静か
function song(sec = 12, level = 1, fs = FS) {
  const w = rng(7), v = rng(8)
  return make(sec, t => { const b = t % 0.5, h = t % 0.25, e = t < sec * 0.3 ? 0.2 : 1
    const x = 0.2 * Math.sin(2 * Math.PI * 55 * t) + 0.09 * (Math.sin(2 * Math.PI * 330 * t) + Math.sin(2 * Math.PI * 415 * t)) + 0.6 * Math.sin(2 * Math.PI * 60 * b) * Math.exp(-b * 14)
    return [(x + 0.12 * w() * Math.exp(-h * 30)) * e * level, (x + 0.12 * v() * Math.exp(-h * 30)) * e * level] }, fs)
}
// ある高さの成分の大きさ（Goertzel）
const tone = (d, f, fs, a = 0, b = d.length) => { let re = 0, im = 0; for (let i = a; i < b; i++) { re += d[i] * Math.cos(2 * Math.PI * f * i / fs); im += d[i] * Math.sin(2 * Math.PI * f * i / fs) } return 20 * Math.log10(2 * Math.hypot(re, im) / (b - a) + 1e-12) }

test('音量の測定：997Hz の正弦波 0dBFS（左右）は -0.0 LUFS、片側 -20dB なら -23', async () => {
  const a = await analyze(make(5, t => Math.sin(2 * Math.PI * 997 * t) * 0.999)); assert.ok(Math.abs(a.lufs) < 0.05, String(a.lufs))
  const b = await analyze(make(5, t => [0.1 * Math.sin(2 * Math.PI * 997 * t), 0])); assert.ok(Math.abs(b.lufs + 23.0) < 0.05, String(b.lufs))
})
test('True Peak：サンプルの間に隠れた山を見つける', async () => {
  const a = await analyze(make(2, (t, i) => 0.7071 * Math.SQRT2 * Math.sin(Math.PI / 2 * i + Math.PI / 4) * 0.9)) // fs/4 の波は、サンプルでは3dB低く見える
  assert.ok(a.spDb < -3.8 && Math.abs(a.tpDb + 0.9) < 0.1, JSON.stringify([a.spDb, a.tpDb]))
})
test('True Peak：超高域までノイズがある音でも、近道なしの総当たりと同じ値になる', async () => {
  for (const seed of [5, 9, 21, 77]) {
    const w = rng(seed), s = make(8, () => { let v = 0; for (let k = 0; k < 4; k++) v += w() / 4; return v }), a = await analyze(s); let m = 0
    for (let p = 1; p < 8; p++) { // ハン窓の64点で、全部のサンプルを調べる
      const k = [], f = p / 8; let z = 0; for (let t = 0; t < 64; t++) { const x = t - 31 - f, v = Math.sin(Math.PI * x) / (Math.PI * x) * (0.5 + 0.5 * Math.cos(Math.PI * x / 32.5)); k.push(v); z += v }
      for (let i = 31; i < s.n - 33; i++) { let v = 0; for (let t = 0; t < 64; t++) v += k[t] * s.L[i - 31 + t]; m = Math.max(m, Math.abs(v / z)) }
    }
    assert.ok(Math.abs(a.tpDb - 20 * Math.log10(m)) < 0.15, `${seed} ${a.tpDb} / ${20 * Math.log10(m)}`)
  }
})
test('全スタイル：目標の音量と天井を守る（静か・大きい・44.1kHz）', async () => {
  for (const s of [song(12, 0.03), song(12, 1), song(12, 0.4, 44100)]) for (const p of T.PRESETS) {
    const { out, r } = await master(s, p.id), m = await analyze(out)
    if (r.reached) assert.ok(Math.abs(m.lufs - p.lufs) <= 0.3, `${p.id} ${m.lufs}`); else assert.ok(m.lufs < p.lufs)
    assert.ok(m.tpDb <= p.ceilingDb, `${p.id} TP ${m.tpDb}`); assert.ok(Math.abs(m.lufs - r.lufs) < 0.02 && Math.abs(m.tpDb - r.tpDb) < 0.05, p.id + 'の表示が実際と違う')
  }
})
test('高域を抑える部品：小さい高域は変えず、大きい高域だけ下げる', async () => {
  for (const p of T.PRESETS.filter(x => x.tame.length)) for (const clean of p.id === 'desizzle' ? ['soft', 'normal', 'strong'] : ['soft']) {
    const P = T.resolve(p, 1, clean)
    for (const t of P.tame.filter(x => x.key !== 'mud')) {
      const f = Math.min(t.f * 1.4, 15000), run = db => { const n = FS, L = new Float64Array(n), R = new Float64Array(n), g = Math.pow(10, db / 20); for (let i = 0; i < n; i++) L[i] = R[i] = 0.2 * Math.sin(2 * Math.PI * 440 * i / FS) + g * Math.sin(2 * Math.PI * f * i / FS); const x = new D.Tamer(FS, t); for (let s = 0; s < n; s += D.CHUNK) x.run(L.subarray(s, s + D.CHUNK), R.subarray(s, s + D.CHUNK), Math.min(D.CHUNK, n - s)); return tone(L, f, FS, n / 2, n) - db }
      for (const db of [-70, -50]) assert.ok(Math.abs(run(db)) < 0.05, `${p.id} ${db}dB が ${run(db)} 動いた`)
      const cut = run(-6); assert.ok(cut < -0.8 && cut >= -t.max - 0.1, `${p.id} ${clean} ${t.key} ${cut}`)
    }
  }
})
test('AI曲クリーン：強めほど大きく抑える', async () => {
  const w = rng(3), s = make(6, t => 0.1 * Math.sin(2 * Math.PI * 440 * t) + 0.1 * w()), cut = []
  for (const c of ['soft', 'normal', 'strong']) cut.push(Math.max(...(await master(s, 'desizzle', { clean: c })).r.tame.map(t => t.maxDb)))
  assert.ok(cut[0] < cut[1] && cut[1] < cut[2], String(cut))
})
test('低い音と高い音がずれない（どのスタイルも、遅れ0）', async () => {
  for (const id of ['clean', 'desizzle', 'vintage', 'loud']) {
    const s = make(3, (t, i) => (i === 60000 ? 0.5 : 0) + 0.02 * Math.sin(2 * Math.PI * 440 * t)), { out } = await master(s, id)
    let at = 0; for (let i = 0; i < s.n; i++) if (Math.abs(out.L[i]) > Math.abs(out.L[at])) at = i; assert.ok(Math.abs(at - 60000) <= 2, `${id} ${at - 60000}`)
  }
})
test('山が極端に高い曲は、つぶさずに止めて「届かない」と返す', async () => {
  const s = make(12, t => 0.01 * Math.sin(2 * Math.PI * 330 * t) + (t % 0.18 < 0.004 ? 0.9 * Math.sin(2 * Math.PI * 1200 * (t % 0.18)) : 0)), { r } = await master(s, 'clean')
  assert.equal(r.reached, false); assert.ok(r.lufs < -14.3); assert.ok(r.tpDb <= -1)
})
test('無音・とても短い音・区切りちょうどの長さでも壊れない', async () => {
  const z = await master(make(1, () => 0), 'youtube'); assert.equal(z.r.silent, true); assert.ok(z.out.L.every(v => v === 0))
  for (const n of [1, 15, 16, 9600, D.CHUNK, D.CHUNK + 1, D.CHUNK - 31]) { const { out, r } = await master(make(n / FS, t => 0.3 * Math.cos(2 * Math.PI * 300 * t)), 'cdmaster'); assert.ok(out.L.every(Number.isFinite), String(n)); assert.ok(r.tpDb <= -0.3, `${n} ${r.tpDb}`) }
})
test('同じ入力なら同じ音。途中でやめられる', async () => {
  const s = song(6), a = await master(s, 'loud'), b = await master(s, 'loud'); assert.deepEqual(a.out.L, b.out.L)
  let k = 0; await assert.rejects(master(s, 'loud', { more: { cancelled: () => ++k > 2 } }), e => e.name === 'Cancelled')
})
test('かかり具合0%は -14 LUFS の素通しに近い', async () => {
  const P = T.resolve(T.PRESETS.find(p => p.id === 'loud'), 0, 'soft'); assert.equal(P.lufs, -14); assert.equal(P.width, 1); assert.equal(P.drive, 0)
  assert.ok(D.styleResponseDb(P, [100, 1000, 10000]).every(v => Math.abs(v) < 0.05))
})
test('かかり具合0%は、どのスタイルでも低音の左右の広がりまで変えない。100%では真ん中にまとめる', async () => {
  // 左右で逆向きの 70Hz（左右の差だけの音）と、真ん中の 440Hz
  const s = make(6, t => { const a = 0.1 * Math.sin(2 * Math.PI * 70 * t), b = 0.1 * Math.sin(2 * Math.PI * 440 * t); return [b + a, b - a] }), wide = o => { const d = o.L.map((v, i) => (v - o.R[i]) / 2), m = o.L.map((v, i) => (v + o.R[i]) / 2); return tone(d, 70, FS, FS, FS * 5) - tone(m, 440, FS, FS, FS * 5) }
  for (const p of T.PRESETS) for (const clean of p.id === 'desizzle' ? ['soft', 'strong'] : ['soft']) { const z = (await master(s, p.id, { amt: 0, clean })).out; assert.ok(Math.abs(wide(z) - wide(s)) < 0.1, `${p.id} ${wide(z)}`); assert.deepEqual([...D.styleResponseDb(T.resolve(p, 0, clean), [30, 100, 1000, 16000, 19000])], [0, 0, 0, 0, 0]) }
  for (const p of T.PRESETS) assert.deepEqual(T.resolve(p, 0, 'strong').tame, []); const c = T.PRESETS.find(p => p.id === 'clean'); assert.equal(T.resolve(c, 1, 'soft').bassMonoHz, c.bassMonoHz); assert.ok(wide((await master(s, 'clean')).out) < wide(s) - 5)
})
test('音量合わせ：大きい方を小さい方へ。上げることはない', () => {
  assert.deepEqual(D.matchGainsDb(-11.5, -14), { original: -2.5, master: 0 }); assert.deepEqual(D.matchGainsDb(-20, -14), { original: 0, master: -6 }); assert.deepEqual(D.matchGainsDb(-70, -14), { original: 0, master: 0 })
})
test('ファイルの kHz を読む', () => {
  for (const r of [44100, 48000, 96000]) assert.equal(D.sniffSampleRate(D.wavHeader(10, r, 24)), r)
  const flac = new Uint8Array(64); flac.set([0x66, 0x4c, 0x61, 0x43, 0, 0, 0, 34]); flac.set([44100 >> 12, (44100 >> 4) & 255, (44100 & 15) << 4], 18); assert.equal(D.sniffSampleRate(flac), 44100)
  const mp3 = new Uint8Array(64); mp3.set([0xff, 0xfb, 0x94, 0]); assert.equal(D.sniffSampleRate(mp3), 48000)
  assert.equal(D.sniffSampleRate(new Uint8Array(100)), 0); assert.equal(D.sniffSampleRate(new Uint8Array(3)), 0)
})
test('WAV：長さが正しく、16bit は毎回同じ中身', () => {
  const L = Float32Array.from([0, 1, -1, 0.5]), v = D.encodePcm(L, L, 24); assert.equal(v.length, 24); assert.deepEqual([...v.slice(6, 9)], [255, 255, 127]); assert.deepEqual([...v.slice(12, 15)], [0, 0, 128])
  assert.deepEqual(D.encodePcm(L, L, 16, D.makeDither()), D.encodePcm(L, L, 16, D.makeDither()))
})
test('画面の約束：版番号がそろい、注意書きと制作者証明が残り、CSP がゆるんでいない', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), v = /ASSET_V='([^']+)'/.exec(h)[1]
  for (const f of ['tuning.js', 'dsp.js', 'places.js', 'advice.js']) assert.ok(h.includes(`src="${f}?v=${v}"`), f)
  for (const t of ['※第三者への無断譲渡・公開はNGです', '© karasui1014', "connect-src 'self'", "default-src 'self'", '<h1', "LS_KEY='masteringStudioV6'"]) assert.ok(h.includes(t), t)
  // 新しい曲・開き直したあとに、お手本の調整が黙って残らないこと。保存の用意中に bit を変えられないこと
  assert.match(h, /if\(isNew\)\{[^\n]*carryToNewSong\(\)/); assert.match(h, /eq:eqBefore\|\|eqGains/); assert.match(h, /\$\('bitDepth'\)\.disabled=saving/)
  assert.deepEqual(T.PRESETS.map(p => p.id), ['clean', 'cdmaster', 'youtube', 'desizzle', 'warm', 'vintage', 'acoustic', 'bassrich', 'vocal', 'bright', 'loud', 'wide'])
})

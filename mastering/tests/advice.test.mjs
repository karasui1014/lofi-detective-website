// 診断・おすすめ・出す場所・メモの言葉と計算のテスト。実行： node --test mastering/tests/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const D = require('../dsp.js'), T = require('../tuning.js'), P = require('../places.js'), A = require('../advice.js')
const yt = P.byId('youtube'), FS = 48000

// 目安どおりの形の帯域。add で一部だけ上げ下げする
const guide = f => { const pts = [[80, 7], [250, 3.5], [900, 0], [3200, -3.7], [7000, -8.3], [14000, -14], [22000, -20]]; let i = 0; while (i < pts.length - 2 && f > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return a[1] + (b[1] - a[1]) * Math.log2(f / a[0]) / Math.log2(b[0] / a[0]) }
const bands = (add = () => 0) => D.THIRDS.map(f => 40 + guide(f) + add(f))
const song = (o = {}) => ({ lufs: -12, lra: 6, tpDb: -0.5, spDb: -0.6, fullScale: 0, silent: false, headSec: 0.1, tailSec: 1, seconds: 200, bands: bands(), cutHz: 0, sideDb: -9, corr: 0.7, balanceDb: 0.1, oneSided: false, mono: false, harshAt: 60, harshOverDb: 5, loudAt: 90, ...o })
const item = (s, k, place = yt, more = {}) => A.diagnose(s, { place, fileName: 'a.wav', srcRate: 48000, ...more }).items.find(i => i.key === k)

const KNOBS = [['lowshelf', 80, 0.7], ['peaking', 250, 1], ['peaking', 500, 1], ['peaking', 1000, 1], ['peaking', 2000, 1.4], ['peaking', 3000, 1.6], ['peaking', 4000, 1.6], ['peaking', 8000, 1.1], ['highshelf', 12000, 0.7]].map(([type, f, q]) => ({ type, f, q }))
test('診断：ふつうの曲では「気になる」を出さない', () => {
  const g = A.diagnose(song(), { place: yt, fileName: 'a.wav', srcRate: 48000 }); assert.equal(g.items.filter(i => i.state === 'care').length, 0); assert.match(g.headline, /見つかりませんでした/); assert.equal(A.recommend(song()).id, 'clean')
})
test('診断：崩した所だけを言い当て、おすすめの理由とそろう', () => {
  const hi = song({ bands: bands(f => (f >= 5000 && f <= 10000 ? 9 : 0)) }), mud = song({ bands: bands(f => (f >= 160 && f <= 800 ? 9 : 0)) }), dull = song({ bands: bands(f => (f >= 5000 ? -10 : 0)) }), thin = song({ bands: bands(f => (f <= 125 ? -12 : 0)) }), pres = song({ bands: bands(f => (f >= 2500 && f <= 4000 ? -9 : 0)) })
  assert.equal(item(hi, 'high').state, 'care'); assert.equal(item(hi, 'low').state, 'ok'); assert.deepEqual([A.recommend(hi).id, A.recommend(hi).clean], ['desizzle', 'normal']); assert.equal(A.recommend(song({ bands: bands(f => (f >= 5000 && f <= 10000 ? 6.5 : 0)) })).clean, 'soft')
  assert.equal(item(mud, 'low').short, 'こもり気味'); assert.equal(item(mud, 'high').state, 'ok'); assert.equal(A.recommend(mud).id, 'desizzle')
  assert.equal(item(dull, 'high').short, '少なめ'); assert.equal(A.recommend(dull).id, 'bright')
  assert.equal(item(thin, 'low').short, '少なめ'); assert.equal(A.recommend(thin).id, 'bassrich')
  assert.ok(item(pres, 'pres')); assert.equal(A.recommend(pres).id, 'vocal')
  assert.equal(A.recommend(song({ tpDb: -1, lufs: -19, lra: 12 })).id, 'acoustic'); assert.equal(A.recommend(song({ sideDb: -25, corr: 0.99 })).id, 'wide'); assert.equal(A.recommend(song({ sideDb: -99, mono: true })).id, 'clean')
})
test('診断：「目安の幅に入っています」は、図の点が本当に幅の中にあるときだけ言う', () => {
  for (const [lo, hi] of [[50, 125], [160, 315], [400, 2000], [2500, 4000], [5000, 10000], [12500, 20000]]) for (const d of [-14, -9, -6, 6, 9, 14]) {
    const s = song({ bands: bands(f => (f >= lo && f <= hi ? d : 0)) }), b = A.balance(s.bands), out = k => b.find(z => z.key === k).out
    if (item(s, 'low').state === 'ok') assert.ok(!out('bass') && !out('mud'), `低い音 ${lo} ${d}`); if (item(s, 'high').state === 'ok') assert.ok(!out('high') && !out('air'), `高い音 ${lo} ${d}`)
  }
})
test('診断：音の山・上限への張りつき・左右・無音・長さ', () => {
  assert.equal(item(song({ tpDb: 0.4 }), 'peak').short, '0 を超えている'); assert.equal(item(song({ tpDb: 0.4, fullScale: 300 }), 'peak').short, '上限に張りつき')
  assert.equal(item(song({ tpDb: 0.4, fullScale: 300 }), 'peak', yt, { fileName: 'a.mp3' }).short, '0 を超えている') // MP3 は戻すときに 0 を超えるだけで、割れているとは限らない
  assert.equal(item(song({ oneSided: true }), 'width').short, '片方だけ'); assert.equal(item(song({ balanceDb: -3 }), 'width').short, '右にかたより'); assert.equal(item(song({ corr: -0.3, sideDb: 2 }), 'width').short, '広がりすぎ')
  assert.match(item(song({ headSec: 2, tailSec: 9 }), 'silence').text, /短くする/); assert.match(item(song({ headSec: 2 }), 'silence', P.byId('mv')).text, /ずれないように/)
  assert.equal(item(song({ seconds: 660 }), 'file', P.byId('distro')).state, 'care'); assert.equal(item(song({ seconds: 660 }), 'file'), undefined)
  const z = A.diagnose({ silent: true }, { place: yt }); assert.equal(z.silent, true); assert.equal(A.recommend({ silent: true }), null)
})
test('診断の文に、こわれた値や英語の内部名が出ない', () => {
  for (const place of P.PLACES) for (const s of [song(), song({ lufs: -40, tpDb: -20 }), song({ lufs: -5, tpDb: 2, fullScale: 999 }), song({ seconds: 5 }), song({ bands: D.THIRDS.map(() => null) }), song({ bands: bands(f => (f > 2000 ? -50 : 0)) }), song({ cutHz: 16000 })]) {
    const g = A.diagnose(s, { place, fileName: 'x.mp3', srcRate: 32000 }), r = A.recommend(s), all = [g.headline, r.why, ...g.items.flatMap(i => [i.title, i.short, i.text, i.value || ''])].join('\n')
    assert.doesNotMatch(all, /undefined|NaN|null|Infinity|desizzle|--|の の| の。/); assert.ok(T.PRESETS.some(p => p.id === r.id))
  }
})
test('出す場所：公式の数字は Spotify だけ。ほかは「公式の目標値は見つかっていません」か、目安と書く', () => {
  assert.deepEqual(P.PLACES.filter(p => p.official).map(p => p.id), ['spotify'])
  for (const id of ['youtube', 'apple']) assert.match(P.byId(id).lead, /公式の目標値は見つかっていません.*目安/)
  assert.equal(P.byId('youtube').rate, 48000); assert.equal(P.byId('mv').rate, 48000); assert.match(P.checkedAt, /^\d{4}-\d\d-\d\d$/)
  for (const p of P.PLACES) { assert.ok(p.id === 'style' || p.id === 'self' || p.sources.length, p.id); assert.ok(p.id === 'style' || p.use); for (const x of p.sources) assert.match(x.u, /^https:\/\//); if (p.lufs > -14 && p.id === 'spotify') assert.ok(p.ceilingDb <= -2) }
})
test('配信での聞こえ方：Spotify の説明にある例と同じになる', () => {
  assert.equal(A.streamGainDb(-20, -5), 4) // -20 LUFS・山 -5 の曲は、-16 までしか上がらない
  assert.equal(A.streamGainDb(-10, 0), -4); assert.equal(A.streamGainDb(-14, -1), 0); assert.equal(A.streamGainDb(-16, 0.5), 0); assert.equal(A.streamGainDb(-70, -180), 0)
  assert.match(A.streamText({ lufs: -11.4, tpDb: 1 }, { lufs: -14, tpDb: -1 }), /原音は2.6dB 下げて再生、マスター後はそのままの大きさ/)
})
const res = (o = {}) => ({ lufs: -14.02, tpDb: -1.23, lra: 5, target: -14, ceilingDb: -1, reached: true, silent: false, limitMaxDb: 1.2, tame: [{ key: 'harsh', f: 6500, maxDb: 2, share: 0.1 }], ...o })
test('仕上がりの確認：届かない・kHz が違う・長すぎるを、正直に言う', () => {
  const c = o => A.checkResult({ place: yt, r: res(), rate: 48000, bit: 24, seconds: 200, ...o })
  assert.equal(c().state, 'ok'); assert.match(c().verdict, /YouTube 向けの数字に、すべて収まりました/)
  assert.match(c({ r: res({ lufs: -16.1, reached: false }) }).verdict, /2\.1dB 小さい所で止めました/)
  assert.equal(c({ rate: 44100 }).state, 'care'); assert.match(c({ rate: 44100 }).verdict, /kHzが、おすすめと違います/)
  assert.equal(c({ place: P.byId('distro'), seconds: 700 }).state, 'care'); assert.equal(c({ place: P.byId('spotify'), rate: 44100 }).state, 'ok')
})
test('仕上げたあとも多いときは、試すと1dB以上変わるものだけを、1つ言う', () => {
  const hiB = d => bands(f => (f >= 5000 && f <= 10000 ? d : 0)), mudB = d => bands(f => (f >= 160 && f < 400 ? d : 0)), n = (r, o, orig) => A.nextStep({ bands: r }, o, orig), des = (cleanLevel, more = {}) => ({ styleId: 'desizzle', cleanLevel, ...more })
  assert.match(n(hiB(10), { styleId: 'clean' }, hiB(9)), /まだ目安より.*「AI曲クリーン」も/)
  assert.match(n(hiB(8), des('soft'), hiB(10)), /「ふつう」/); assert.match(n(hiB(9.5), des('soft'), hiB(10)), /8k.*下げて/) // 弱めが効いていない曲は、段階を上げてもほとんど変わらない
  for (const lv of ['normal', 'strong']) assert.match(n(hiB(8), des(lv), hiB(12)), /8k/)
  assert.match(n(hiB(10), des('soft', { amount: 30 }), hiB(10)), /「かかり具合」/)
  for (const o of [{ styleId: 'clean' }, des('soft'), des('normal'), des('strong')]) { const t = n(mudB(7), o, mudB(8)); assert.match(t, /250（厚み・こもり）を、2〜3dB 下げて/); assert.doesNotMatch(t, /強め|ふつう/) } // こもりは、段階を上げても0.2dBしか変わらない
  assert.match(n(mudB(7), des('soft', { eq: [{ label: '250', gain: -3 }] }), mudB(8)), /もう 3dB 下げてあります/) // 同じ助言をくり返さない
  const up = n(hiB(9), { styleId: 'clean', eq: [{ label: '8k', gain: 4 }] }, bands()); assert.match(up, /4dB 上げている分/); assert.doesNotMatch(up, /まだ/) // 自分で上げた分を「まだ多い」と言わない
  assert.equal(n(bands(), { styleId: 'clean' }, bands()), ''); assert.equal(A.nextStep({ silent: true }, {}, bands()), '')
})
test('仕上がりのかたより：元の曲と同じ物差しで比べる（多く減らしたほうが、必ず多く減って見える）', () => {
  // ほかの帯域も一緒に動いて、基準（中央値）が入れかわる例。別々に決めると順番が逆になっていた
  const orig = bands(f => (f <= 125 ? -4 : f >= 160 && f < 400 ? 4 : f >= 2500 && f <= 4000 ? -3 : 0)), A1 = orig.map((v, i) => v - (D.THIRDS[i] >= 160 && D.THIRDS[i] < 400 ? 0.3 : 0)), B1 = orig.map((v, i) => v - (D.THIRDS[i] >= 160 && D.THIRDS[i] < 400 ? 1 : 0) + (D.THIRDS[i] >= 5000 && D.THIRDS[i] <= 10000 ? -2 : 0))
  const mud = b => A.balance(b, orig).find(z => z.key === 'mud').dev, o = A.balance(orig).find(z => z.key === 'mud').dev
  assert.ok(Math.abs(mud(A1) - (o - 0.3)) < 0.1 && Math.abs(mud(B1) - (o - 1)) < 0.1, `${o} ${mud(A1)} ${mud(B1)}`); assert.ok(Math.abs(A.changeOf('mud', orig, B1) + 1) < 0.1)
  assert.equal(A.changeOf('mud', orig, orig.map(() => null)), null)
})
test('診断の見出し：「整えた・抑えた」は、測った結果を見てからだけ言う', () => {
  const mudO = bands(f => (f >= 160 && f < 400 ? 7 : 0)), less = d => mudO.map((v, i) => v - (D.THIRDS[i] >= 160 && D.THIRDS[i] < 400 ? d : 0)), s = song({ bands: mudO, tpDb: 0.4 })
  const g = (d, styleId, styleName, o = {}) => A.diagnose(s, { place: yt, fileName: 'a.wav', srcRate: 48000, done: d === null ? null : { r: res({ bands: less(d), ...o }), styleId, styleName } })
  assert.match(g(null).headline, /仕上がるとここに出ます/); assert.doesNotMatch(g(null).headline, /整えます|整えました|抑え/)
  const flat = g(0.2, 'clean', 'クリーン'); assert.match(flat.headline, /音の山は、仕上げで整えました。低い音は、いまのスタイル「クリーン」では、ほとんど減っていません。おすすめの「AI曲クリーン」/); assert.match(flat.items.find(i => i.key === 'low').after, /ほとんど変わっていません/)
  const cut = g(1.2, 'desizzle', 'AI曲クリーン（弱め）'); assert.match(cut.headline, /低い音は、仕上げで少し抑えました/); assert.match(cut.items.find(i => i.key === 'low').after, /1\.2dB 減っています/)
  assert.match(g(-1, 'desizzle', 'AI曲クリーン（弱め）').headline, /ほとんど減っていません。$/); assert.match(g(-1, 'clean', 'クリーン').items.find(i => i.key === 'low').after, /増えています/)
  const loud = A.diagnose(song({ lufs: -30, tpDb: -3 }), { place: yt, done: { r: res({ bands: bands(), reached: false }), styleId: 'clean', styleName: 'クリーン' } }); assert.doesNotMatch(loud.headline, /音量は、仕上げで整えました/)
})
test('次の曲へ：お手本に合わせた調整は外し、手で動かした分は残して知らせる', () => {
  const z = KNOBS.map(() => 0), hand = [2, 0, 0, 0, 0, 0, 0, -1.5, 0], ref = [1, -4, -1, 0.5, 1, 0, 4, 4, 4], knobs = ['LOW', '250', '500', '1k', '2k', '3k', '4k', '8k', 'HIGH'].map(label => ({ label }))
  const a = A.carryEq({ gains: ref, before: z, knobs }); assert.deepEqual(a.gains, z); assert.deepEqual(a.dropped, ref); assert.equal(a.kept, false); assert.match(a.text, /お手本に合わせた調整は、外しました/)
  const b = A.carryEq({ gains: ref, before: hand, knobs }); assert.deepEqual(b.gains, hand); assert.match(b.text, /外しました.*残っていて、この曲にも効いています（LOW \+2dB、8k -1\.5dB）/)
  const c = A.carryEq({ gains: hand, before: null, knobs }); assert.deepEqual(c.gains, hand); assert.equal(c.dropped, null); assert.match(c.text, /残っていて/)
  assert.equal(A.carryEq({ gains: z, before: null, knobs }).text, ''); assert.equal(A.carryEq({ gains: z, before: z, knobs }).text, '')
})
test('bit：配信代行は 16bit が既定。24bit のまま「すべて収まりました」と言わない', () => {
  const p = P.byId('distro'), c = bit => A.checkResult({ place: p, r: res(), rate: 48000, bit, seconds: 200 }); assert.equal(p.bit, 16); assert.equal(c(16).state, 'ok')
  assert.equal(c(24).state, 'care'); assert.doesNotMatch(c(24).verdict, /すべて収まりました/); const row = c(24).rows.find(r => r.label === 'bit'); assert.equal(row.fixBit, 16); assert.match(row.note, /ハイレゾ/)
  for (const id of ['spotify', 'apple']) assert.match(A.checkResult({ place: P.byId(id), r: res(), rate: 48000, bit: 24, seconds: 200 }).rows.find(r => r.label === 'bit').note, /16bit/)
})
test('無音のメモには、意味のない数字を書かない', () => {
  const m = A.memo({ song: 'x', date: 'd', place: yt, styleName: 'クリーン', amount: 100, eq: [], orig: song({ silent: true, lufs: -70, tpDb: -180 }), r: res({ silent: true, lufs: -70, tpDb: -180 }), rate: 48000, bit: 24, seconds: 10, file: 'x.wav' }); assert.doesNotMatch(m, /-70|-180/); assert.match(m, /音が入っていない/)
})
test('前後の無音を短くする範囲', () => {
  assert.deepEqual(A.trimRange({ headSec: 0.2, tailSec: 2 }, FS * 60, FS), { start: 0, end: FS * 60 })
  const t = A.trimRange({ headSec: 2, tailSec: 8 }, FS * 50, FS); assert.ok(Math.abs(t.start / FS - 1.9) < 0.001 && Math.abs(t.end / FS - 43.5) < 0.001)
})
test('ファイル名：使えない文字を置きかえ、中身が分かる', () => {
  assert.equal(A.fileName({ song: '夜明け/前?', styleId: 'clean', placeId: 'self', rate: 44100, bit: 16 }), '夜明け_前__mastered_self_clean_44.1k_16bit.wav')
  assert.equal(A.fileName({ song: '..', styleId: 'loud', placeId: 'style', rate: 48000, bit: 24 }), 'master_mastered_loud_48k_24bit.wav')
  assert.equal(A.mb(A.wavBytes(FS * 480, 24)), '138MB')
})
test('仕上がりメモ：元 → 仕上がり・スタイル・出す場所・申告の注意がそろう', () => {
  const m = A.memo({ song: '灯り', date: '2026年12月28日', place: yt, styleName: 'AI曲クリーン', cleanLabel: '弱め', amount: 80, eq: [{ label: '8k', gain: -2 }, { label: '1k', gain: 0 }], orig: song(), r: res(), rate: 48000, bit: 24, seconds: 200, file: 'a.wav', trimmed: false })
  for (const t of ['曲：灯り', '出す場所：YouTube', 'AI曲クリーン（弱め）・かかり具合 80%', '8k -2dB', '-12.0 → -14.0 LUFS', '-0.5 → -1.2 dBTP', '48kHz・24bit', '申告は、別に必要']) assert.ok(m.includes(t), t); assert.ok(!m.includes('1k 0'))
})
test('好きな曲に近づける：差が縮まり、±4dB を超えず、同じ曲なら動かない', () => {
  const cur = bands(), bright = bands(f => (f > 4000 ? 6 : 0)), m = A.matchEq({ ref: bright, cur, knobs: KNOBS })
  assert.ok(m.gains.every(v => Math.abs(v) <= 4)); assert.ok(m.gains[7] > 1.5 && Math.abs(m.gains[1]) <= 1, String(m.gains)); assert.ok(m.after < m.before * 0.7)
  assert.ok(A.matchEq({ ref: cur, cur, knobs: KNOBS }).gains.every(v => v === 0)); assert.ok(A.matchEq({ ref: cur.map(v => v + 12), cur, knobs: KNOBS }).gains.every(v => v === 0), '音量の差だけでは動かない')
  assert.equal(A.matchEq({ ref: D.THIRDS.map(() => null), cur, knobs: KNOBS }), null)
  const cut = bands(f => (f > 14000 ? -60 : 0)); assert.ok(Math.abs(A.matchEq({ ref: cut, cur, refCutHz: 15000, knobs: KNOBS }).gains[8]) <= 0.5, 'MP3 で切れた高い音は、まねしない')
})
test('帯域の測定：正弦波が正しい所に入り、左右の広がりと切れた高さが分かる', () => {
  const run = f => { const n = FS * 4, L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) [L[i], R[i]] = f(i / FS, i); const s = new D.SpectrumMeter(FS, n); for (let i = 0; i < n; i += 100000) s.push(L.subarray(i, i + 100000), R.subarray(i, i + 100000), Math.min(100000, n - i)); return s.result() }
  for (const hz of [100, 1000, 8000]) { const r = run(t => { const v = 0.3 * Math.sin(2 * Math.PI * hz * t); return [v, v] }), top = r.bands.indexOf(Math.max(...r.bands)); assert.equal(D.THIRDS[top], hz); assert.equal(r.mono, true) }
  let a = 1; const w = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 2147483648 - 1 }
  const r = run(() => [0.2 * w(), 0.1 * w()]); assert.ok(Math.abs(r.balanceDb - 6) < 0.3 && Math.abs(r.corr) < 0.05 && r.cutHz === 0 && !r.mono); assert.equal(run(t => [0.3 * Math.sin(600 * t), 0]).oneSided, true)
})

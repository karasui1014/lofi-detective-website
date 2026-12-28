// MP4 の箱の形を確かめる。  node --test lyric/tests/mp4.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url), M = require('../mp4.js')
const boxes = (b, s = 0, e = b.length) => { const o = []; while (s < e) { const n = b.readUInt32BE(s); assert.ok(n >= 8 && s + n <= e, '箱の大きさが合わない'); o.push([b.toString('latin1', s + 4, s + 8), s + 8, s + n]); s += n } return o }
const find = (b, path, s = 0, e = b.length) => { let hit = [null, s, e]; for (const p of path.split('/')) { const [n, k] = p.split('#'); hit = boxes(b, hit[1], hit[2]).filter(x => x[0] === n)[+(k || 0)]; assert.ok(hit, path) } return hit }
function make(order) {
  const m = M.create({ width: 64, height: 36, fps: 30, sampleRate: 48000, channels: 2, audioBitrate: 192000 }); m.setVideo(Uint8Array.of(1, 100, 0, 40, 255, 225, 0, 0, 0)); m.setAudio(Uint8Array.of(0x11, 0x90))
  for (let i = 0; i < 95; i++) m.addAudio(new Uint8Array(5).fill(200)); for (let i = 0; i < 60; i++) m.addVideo(new Uint8Array(10 + i).fill(i), Math.round((order ? order(i) : i) * 1e6 / 30), i % 30 === 0)
  return Buffer.concat(m.finish({ prime: 2112, seconds: 2 }).map(x => Buffer.from(x)))
}
test('箱が順にならび、位置の表が実際の中身を指す', () => {
  const b = make(); assert.deepEqual(boxes(b).map(x => x[0]), ['ftyp', 'moov', 'mdat'])
  const st = find(b, 'moov/trak#0/mdia/minf/stbl/stco')[1], n = b.readUInt32BE(st + 4); assert.equal(n, 2); assert.equal(b[b.readUInt32BE(st + 8)], 0); assert.equal(b[b.readUInt32BE(st + 12)], 30)
  const sa = find(b, 'moov/trak#1/mdia/minf/stbl/stco')[1]; assert.equal(b[b.readUInt32BE(sa + 8)], 200)
})
test('音の頭の無音を飛ばす指示が入る', () => { const b = make(), e = find(b, 'moov/trak#1/edts/elst')[1]; assert.equal(b.readUInt32BE(e + 8), 96000); assert.equal(b.readInt32BE(e + 12), 2112) })
test('コマが前後して届いても、表示の時刻は正しい', () => {
  const b = make(i => i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i), low = b.readInt32BE(find(b, 'moov/trak#0/edts/elst')[1] + 12), c = find(b, 'moov/trak#0/mdia/minf/stbl/ctts')[1], t = []; let k = 0
  for (let i = 0; i < b.readUInt32BE(c + 4); i++) for (let j = 0; j < b.readUInt32BE(c + 8 + i * 8); j++) t.push(k++ * 1000 + b.readUInt32BE(c + 12 + i * 8) - low)
  assert.deepEqual(t.slice(0, 6), [0, 2000, 1000, 3000, 5000, 4000]); assert.equal(t.length, 60)
})
test('音に反応する背景：高さの正しい所が大きくなる', () => {
  const r = 48000, x = Float32Array.from({ length: r }, (_, i) => 0.02 * Math.sin(2 * Math.PI * 3000 * i / r)), f = M.spectrum([x], r, 30); let o; for (let i = 1; i < 20; i++) o = f(i / 30); assert.equal(o.indexOf(Math.max(...o)), 16)
})

// 絵コンテツールの「直す・確かめる・保存する」の確かめ。`node --test` で動く（説明は README-storyboard.md）
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const need = createRequire(import.meta.url)
const T = need('../storyboard-timing.js')
const E = need('../storyboard-engine.js')
const S = need('../storyboard-send.js')
const D = need('../storyboard-edit.js')
const K = need('../storyboard-sketch.js')

const LYRICS = `[Intro]

[Aメロ]
始発を待つホームのベンチ
白い息がほどけていく
ポケットの中の古い切符
行き先だけが滲んでる

[サビ]
夜明けのホームで君を待つよ
錆びた時計が動きだすまで
何度だって手を振るから
次の電車で会いに来て

[間奏]

[サビ]
夜明けのホームで君を待つよ
錆びた時計が動きだすまで

[Outro]
`
const OPT = { style: 'story', request: 'スローモーション、ハイコントラスト', look: 'anime', ratio: '16:9', seed: 0 }
const make = (count = 24, duration = 120, o = OPT) => { const layout = T.layout({ lyrics: LYRICS, duration, count }); return Object.assign({ layout }, E.design(layout.cuts, o)) }
/** すきま・重なり・番号・区間の頭が正しいこと */
function sound(cuts, duration) {
  assert.equal(cuts[0].start, 0)
  assert.equal(cuts[cuts.length - 1].end, duration)
  cuts.forEach((c, i) => {
    assert.equal(c.i, i)
    assert.ok(c.end > c.start, 'カット' + (i + 1) + 'の長さ')
    if (i) assert.equal(c.start, cuts[i - 1].end)
    assert.equal(c.head, !i || cuts[i - 1].block !== c.block)
    assert.ok(c.part >= 1 && c.part <= c.parts)
  })
}
/** 続きの行を1つに数えた、歌詞の並び */
const sung = (cuts) => cuts.flatMap((c) => (c.part > 1 ? c.lines.slice(1) : c.lines))

test('長さ：境目だけが動き、曲の長さと、ほかのカットは変わらない', () => {
  const { cuts } = make()
  const r = D.setLength(cuts, 3, D.lengthOf(cuts[3]) + 1)
  assert.ok(r.ok); sound(r.cuts, 120)
  assert.equal(D.lengthOf(r.cuts[3]), Math.round((D.lengthOf(cuts[3]) + 1) * 100) / 100)
  r.cuts.forEach((c, i) => { if (i !== 3 && i !== 4) assert.equal(c, cuts[i]) })
  const last = cuts.length - 1
  const b = D.setLength(cuts, last, 1.5)
  assert.equal(D.lengthOf(b.cuts[last]), 1.5); sound(b.cuts, 120)
  const far = D.setLength(cuts, 3, 999)
  assert.ok(far.limited); assert.equal(D.lengthOf(far.cuts[4]), 0.5); sound(far.cuts, 120)
  assert.equal(D.setLength(far.cuts, 3, 999).ok, false)
  for (const bad of [0, -3, NaN]) assert.equal(D.setLength(cuts, 3, bad).ok, false)
})

test('1拍ずつ：となりの拍に合う。拍が無ければ0.5秒。もとに戻せる', () => {
  const { cuts } = make()
  const beats = Array.from({ length: 240 }, (_, i) => ({ t: i * 0.5 }))
  const up = D.stepLength(cuts, 2, 1, beats)
  assert.equal((up.cuts[2].end * 100) % 50, 0); assert.ok(up.cuts[2].end > cuts[2].end)
  const down = D.stepLength(up.cuts, 2, -1, beats)
  assert.equal(up.cuts[2].end - down.cuts[2].end, 0.5)
  assert.ok(Math.abs(D.stepLength(cuts, 2, 1).cuts[2].end - cuts[2].end - 0.5) < 0.011)
  const n = cuts.length - 1
  assert.ok(D.lengthOf(D.stepLength(cuts, n, 1).cuts[n]) > D.lengthOf(cuts[n]), '最後のカットも「長く」で長くなる')
})

test('入れかえ：絵だけが動き、時刻・歌詞・区間はその場に残る', () => {
  const { cuts } = make()
  const r = D.swap(cuts, 2, 9); sound(r.cuts, 120)
  assert.equal(r.cuts[2].ja, cuts[9].ja); assert.equal(r.cuts[9].comp, cuts[2].comp)
  assert.deepEqual(r.cuts.map((c) => [c.start, c.end, c.kind, c.lines]), cuts.map((c) => [c.start, c.end, c.kind, c.lines]))
  assert.deepEqual([r.from[2], r.from[9]], [9, 2])
  assert.equal(D.swap(cuts, 0, -1).ok, false)
})

test('追加と削除：何度くり返しても、すきまができず、歌詞が消えない・増えない', () => {
  let { cuts } = make()
  const words = sung(cuts)
  for (let k = 0; k < 400; k++) {
    const i = (k * 7 + 3) % cuts.length
    const r = k % 3 ? D.split(cuts, i) : D.remove(cuts, i)
    if (!r.ok) continue
    assert.equal(r.from.length, r.cuts.length); assert.equal(r.slot.length, r.cuts.length)
    cuts = r.cuts; sound(cuts, 120)
    assert.deepEqual(sung(cuts), words, k + '回目')
  }
  while (cuts.length > 1) { cuts = D.remove(cuts, cuts.length >> 1).cuts; assert.deepEqual(sung(cuts), words) }
  sound(cuts, 120)
  assert.equal(D.remove(cuts, 0).ok, false)
})

test('削除：時間は、同じ区間のとなりが受けもつ。サビの頭を消しても、サビの始まりは動かない', () => {
  const { cuts } = make()
  const head = cuts.findIndex((c) => c.kind === 'chorus' && c.head)
  const r = D.remove(cuts, head)
  assert.equal(r.cuts[head].start, cuts[head].start); assert.equal(r.cuts[head].kind, 'chorus'); assert.ok(r.cuts[head].head)
  assert.equal(r.cuts[head].ja, cuts[head + 1].ja)
})

test('分ける：0.5秒より短いカットはできない。行が2つなら歌詞も分かれる', () => {
  const { cuts } = make(8)
  const i = cuts.findIndex((c) => c.lines.length > 1)
  const r = D.split(cuts, i)
  assert.deepEqual(r.cuts[i].lines.concat(r.cuts[i + 1].lines), cuts[i].lines)
  assert.equal(r.fresh, i + 1); assert.equal(r.from[i + 1], -1)
  const small = [Object.assign({}, cuts[0], { start: 0, end: 0.9 }), Object.assign({}, cuts[1], { start: 0.9, end: 120 })]
  assert.equal(D.split(small, 0).ok, false)
})

test('気になる所：作ったままの絵コンテでは、人物の連続も、同じ絵の連続も出ない', () => {
  for (const [count, sec] of [[24, 120], [50, 200], [90, 240]]) {
    const b = make(count, sec)
    const ids = D.review(b.cuts, { bpm: 124, blocks: b.layout.blocks }).map((x) => x.id)
    for (const id of ['people', 'twin', 'comp', 'chorus-head', 'short']) assert.ok(!ids.includes(id), count + 'カットで ' + id)
  }
})

test('気になる所：直して悪くなった所を見つけ、直し方のとおりにすると消える', () => {
  const b = make(24)
  const humans = b.cuts.filter((c) => c.human).map((c) => c.i)
  const next = b.cuts.find((c) => !c.human && b.cuts[c.i - 1] && b.cuts[c.i - 1].human).i
  const other = humans.find((i) => Math.abs(i - next) > 2)
  const r = D.swap(b.cuts, next, other)
  const hit = D.review(r.cuts, { blocks: b.layout.blocks }).find((x) => x.id === 'people')
  assert.ok(hit); assert.ok(hit.cuts.includes(next))

  const long = D.setLength(b.cuts, b.cuts.findIndex((c) => c.kind === 'chorus'), 12)
  const slow = D.review(long.cuts, { bpm: 124, blocks: b.layout.blocks }).find((x) => x.id === 'slow-chorus')
  assert.ok(slow); assert.match(slow.why, /2小節（この曲では約3\.9秒）/)

  const at = b.cuts.findIndex((c) => c.kind === 'chorus')
  const moved = D.moveEdge(b.cuts, at - 1, b.cuts[at].start + 0.7)
  const edge = D.review(moved.cuts, { blocks: b.layout.blocks }).find((x) => x.id === 'chorus-head')
  assert.ok(edge)
  const fixed = D.moveEdge(moved.cuts, edge.fix.at, edge.fix.to)
  assert.ok(!D.review(fixed.cuts, { blocks: b.layout.blocks }).some((x) => x.id === 'chorus-head'))
})

test('保存と読み込み：文字にして戻しても、プロンプトも台本も下絵も同じ', () => {
  const b = make(30)
  b.cuts[4] = E.retake(b, 4, 2); b.cuts[5] = Object.assign({}, b.cuts[5], { memo: 'ここで光もれ' })
  const cuts = D.swap(b.cuts, 6, 11).cuts
  const f = { bpm: 124, bpmNow: 124.2, bassRatio: 0.4, midRatio: 0.4, highRatio: 0.2, peakPosition: 0.6, dynamicsRatio: 4, energyCategory: 'moderate', introEndSec: 1, outroStartSec: 119, energyProfile: [0.1, 0.4, 0.2], beat: { rate: 86, onset: Float32Array.from([0, 0.2, 0.05]) } }
  const rec = D.pack({ input: { lyrics: LYRICS, ratio: '16:9', style: 'story', look: 'anime', count: 30 }, audio: D.packAudio('曲.mp3', 120, f), board: { cuts, options: OPT, layout: b.layout, lyrics: LYRICS, title: '夜明け', seconds: 120, edited: true }, panels: cuts.map((_, i) => ({ imageId: i === 3 ? 'p-1' : '', done: i === 2 })) })
  const back = D.unpack('\ufeff' + JSON.stringify(Object.assign(rec, { images: { 'p-1': 'data:image/png;base64,AAAA', bad: 'javascript:alert(1)' } })))
  assert.equal(back.error, undefined)
  const plain = (c) => JSON.stringify([E.imagePrompt(c), E.motionPrompt(c), E.backgroundPrompt(c), K.draw(c, { ratio: c.ratio }), c.start, c.end, c.lines, c.part, c.parts, c.memo, c.caution])
  assert.deepEqual(back.board.cuts.map(plain), cuts.map(plain))
  assert.equal(E.outline(Object.assign({}, back.board), T.stampText), E.outline(Object.assign({}, b, { cuts }), T.stampText))
  assert.deepEqual(Object.keys(back.images), ['p-1']); assert.equal(back.board.panels[3].imageId, 'p-1'); assert.ok(back.board.panels[2].done)
  assert.ok(Math.abs(back.audio.features.beat.onset[2] / back.audio.features.beat.onset[1] - 0.25) < 0.01)
  assert.ok(E.retake(back.board, 7, 1).ja)
  assert.ok(S.build(back.board.cuts, { dest: 'chat' }).blocks[0].ja.includes('カット表'))
})

test('読み込み：ちがうファイル・こわれたファイルは、理由を返す。おかしな値では止まらない', () => {
  for (const bad of ['', 'こんにちは', '[]', 'null', '{"app":"other"}', '{"app":"storyboard-tool","version":99}', '{"app":"storyboard-tool","version":1,"board":{"cuts":[]}}', '{"app":"storyboard-tool","version":1,"board":{"cuts":[{"start":3,"end":1}]}}']) assert.match(D.unpack(bad).error || '', /。$/, bad)
  const b = D.unpack({ app: 'storyboard-tool', version: 1, input: { lyrics: 5, ratio: 'x', style: '__proto__', count: 1e9 }, board: { cuts: [{ start: 0, end: 5, comp: 'constructor', cam: 'x', human: true, who: { ja: '<b>' }, time: 'toString', lines: 'x', placeId: '"><img>' }, { start: 7, end: 9, human: true, who: { ja: '人', en: 'a person' }, comp: 'face', look: {} }], blocks: 'x', panels: 'y' } })
  assert.equal(b.error, undefined); sound(b.board.cuts, 9)
  assert.equal(b.input.style, 'story'); assert.equal(b.board.cuts[0].comp, 'wide'); assert.equal(b.board.cuts[0].human, false); assert.equal(b.board.cuts[0].placeId, 'road'); assert.equal(b.board.cuts[1].comp, 'face')
  b.board.cuts.forEach((c) => { assert.ok(E.imagePrompt(c).ja.length > 20); assert.ok(!/undefined|NaN/.test(K.draw(c, { ratio: c.ratio }).body)) })
})

test('全部を別の案にしても、直したカット割りとメモは残る', () => {
  const b = make()
  let cuts = D.split(b.cuts, 2).cuts; cuts[1] = Object.assign({}, cuts[1], { memo: '白い霧' })
  const next = E.design(D.bare(cuts), Object.assign({}, OPT, { seed: 1 }))
  assert.deepEqual(next.cuts.map((c) => [c.start, c.end, c.lines]), cuts.map((c) => [c.start, c.end, c.lines]))
  assert.equal(next.cuts[1].memo, '白い霧'); assert.notDeepEqual(next.cuts.map((c) => c.ja), cuts.map((c) => c.ja))
})

test('時刻表：行の数、コマの時刻、カンマや = で始まる歌詞', () => {
  const { cuts } = make(12)
  cuts[2] = Object.assign({}, cuts[2], { lines: ['=1+1, "だけ"'], memo: '-さびしい' })
  const rows = D.csv(cuts, { done: [true] }).split('\r\n')
  assert.equal(rows.length, 12 + 2); assert.ok(rows[0].startsWith('\ufeff番号,'))
  assert.ok(rows[3].includes('"\'=1+1, ""だけ"""')); assert.ok(rows[3].includes("'-さびしい")); assert.ok(rows[1].includes(',済,'))
  assert.equal(D.timecode(61.5, 24), '00:01:01:12'); assert.equal(D.timecode(3600, 30), '01:00:00:00')
})

test('比率：5つとも、文・下絵の枠・Suno の比率が合う。最初は 2.39:1', () => {
  assert.deepEqual(E.RATIOS, ['2.39:1', '16:9', '9:16', '1:1', '4:5'])
  for (const ratio of E.RATIOS) {
    const b = make(12, 60, Object.assign({}, OPT, { ratio }))
    assert.ok(b.cuts.every((c) => E.imagePrompt(c).ja.includes('横縦比 ' + ratio)))
    const [, , w, h] = K.boxOf(ratio); const [a, z] = ratio.split(':').map(Number)
    assert.ok(Math.abs(w / h - a / z) < 0.02, ratio)
    assert.match(S.build(b.cuts, { dest: 'suno', ratio }).blocks[0].en, new RegExp('aspect: ' + ({ '2.39:1': '16:9', '4:5': '9:16' }[ratio] || ratio) + '\n'))
  }
  assert.equal(E.design(T.layout({ lyrics: LYRICS, duration: 60, count: 8 }).cuts, {}).cuts[0].ratio, '2.39:1')
})

test('画面：ボタンが呼ぶ関数と、動きが探す場所が、どれもある', () => {
  const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8')
  const html = read('storyboard.html'); const board = read('storyboard-board.js'); const desk = read('storyboard-desk.js'); const all = html + board + desk
  const called = [...all.matchAll(/\bon(?:click|change|input)="([A-Za-z_]\w*)\(/g)].map((m) => m[1])
  assert.ok(called.length > 20)
  const lost = [...new Set(called)].filter((n) => !new RegExp('function ' + n + '\\s*\\(').test(all))
  assert.deepEqual(lost, [])
  // 直す欄の中の部品と、あとから作る知らせは、動きの側で作る
  const ids = [...new Set([...desk.matchAll(/\$id\('([\w-]+)'\)/g)].map((m) => m[1]))].filter((id) => !new RegExp('id="' + id + '"').test(all))
  assert.deepEqual(ids, [])
})

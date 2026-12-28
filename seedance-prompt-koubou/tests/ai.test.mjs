import test from 'node:test'
import assert from 'node:assert/strict'
import { K, plain, ids, pro } from './load.mjs'

const REPLY = {
  purpose: 'MV', summary: '女の子が海辺の町で立ち止まる',
  characters: [{ label: '人物1', build: '17歳・細身', hair: '銀髪', face: '水色の瞳', wardrobe: '白いシャツ', props: '青いギター' }],
  opening: '坂の上に立つ', closing: '夕焼けの海が広がる',
  beats: [{ sec: 5, event: '人物1が坂道を下りてくる', move: 'tracking', sfx: '足音' }, { sec: 5, event: '人物1が防波堤に座る', move: 'locked-off', sfx: '' }, { sec: 5, event: '海が広がる', move: 'dolly out', sfx: '波' }],
  look: { startSize: 'wide shot', endSize: 'close-up', height: 'eye level', pace: 'slow', lighting: ['golden hour'], textures: ['clean line art'], colors: ['warm tone'] },
  audio: { ambience: '波の音', music: '', dialogues: [] }, avoid: ['jitter', 'identity drift', 'bent limbs'], locks: ['衣装は途中で変えない'],
}
const j = JSON.stringify(REPLY, null, 2)
const fresh = () => { const s = K.freshState(); s.ui = 'ai'; s.ai.idea = '海辺の町'; return s }
const load = (text, s = fresh()) => { const r = K.importAiReply(s, text); return { s, r } }

test('頼む文：選んだ版・画風・長さが入り、BGMなし・字幕なしも伝える', () => {
  const s = fresh(); s.meta.model = '2.6-flash'; K.setDuration(s, 12)
  const t = K.buildAiRequest(s)
  assert.match(t, /Seedance 2\.6 Flash/); assert.match(t, /12秒/); assert.match(t, /アニメ/); assert.match(t, /music は必ず空/); assert.match(t, /字幕は出さない/)
  assert.ok(!/35mm film|clay render/.test(t))      // アニメに合わない質感は選ばせない
  s.meta.style = 'real'; assert.match(K.buildAiRequest(s), /35mm film/)
})

test('頼む文の見本を、そのまま貼り戻しても読める', () => {
  const s = fresh(); K.setDuration(s, 3 + 1)
  const { s: t } = load(K.buildAiRequest(s), s)
  assert.equal(t.beats.length, 1)
})

test('ふつうの返事：そのまま入り、エラーが出ない', () => {
  const { s, r } = load('はい、作りました！\n```json\n' + j + '\n```\nいかがでしょう？')
  assert.equal(s.beats.length, 3); assert.equal(s.source, 'ai'); assert.deepEqual(plain(r.notes), [])
  s.ui = 'pro'
  assert.deepEqual(ids(s, 'error'), [])
})

test('崩れた返事も読む（D7）', () => {
  const quoted = j.replace(/"/g, (m, i) => (i % 2 ? '“' : '”'))
  const cases = {
    曲がった引用符: j.replace(/"/g, '”'),
    左右の曲がった引用符: quoted,
    本文の中の引用符: j.replace('人物1が防波堤に座る', '人物1が“ここだよ”と書かれた札の前に座る'),
    本文の中のまっすぐな引用符: j.replace('人物1が防波堤に座る', '人物1が"海"の方を向いて座る'),
    末尾のカンマ: j.replace(/\n(\s*)\]/g, ',\n$1]').replace(/\n(\s*)\}/g, ',\n$1}'),
    コメント: j.replace('"beats": [', '"beats": [ // カット割り').replace('"look"', '/* 見た目 */ "look"'),
    引用符のないキー: j.replace(/"(\w+)":/g, '$1:'),
    全角の記号: j.replace(/": /g, '"：').replace(/,\n/g, '，\n'),
    文字列の中の改行: j.replace('人物1が坂道を下りてくる', '人物1が\n坂道を下りてくる'),
    囲みなし: 'こちらです。\n' + j,
    閉じていない囲み: '```json\n' + j,
    一重の引用符: j.replace(/"/g, "'"),
  }
  for (const [name, t] of Object.entries(cases)) {
    const { s } = load(t)
    assert.equal(s.beats.length, 3, name)
    assert.equal(s.characters[0].hair, '銀髪', name)
    assert.equal(s.look.lighting[0], 'golden hour', name)
    assert.equal(K.totalSec(s.beats), 15, name)
  }
})

test('途中で切れた返事：読めたところまで入れて、切れていると伝える', () => {
  const cut = '```json\n' + j.slice(0, j.indexOf('"海が広がる') + 4)
  const { s, r } = load(cut)
  assert.ok(s.beats.length >= 2)
  assert.match(r.notes[0], /途中で切れて/)
  assert.equal(K.totalSec(s.beats), 15)
})

test('いくつも案があるときは、カットの入った最後のものを使う', () => {
  const second = JSON.stringify({ ...REPLY, summary: '直した案' })
  assert.equal(load('```json\n{"a":1}\n```\n```json\n' + j + '\n```\n直しました\n```json\n' + second + '\n```\n```\nメモ\n```').s.meta.summary, '直した案')
})

test('言い換えのキー・秒の書き方・配列だけの返事も読む', () => {
  for (const [name, o] of Object.entries({
    shots: { shots: [{ duration: '3秒', action: '海を見る', camera: 'push in' }, { duration: '0:03-0:15', description: '笑う', camera: 'static' }] },
    cuts: { result: { cuts: [{ time: '0-3s', event: '海を見る', move: 'ドリーイン' }, { time: '3〜15秒', event: '笑う', move: '固定' }] } },
    array: [{ sec: '3s', event: '海を見る', move: 'dolly in' }, { start: 3, end: 15, event: '笑う', move: 'locked-off' }],
  })) {
    const { s } = load(JSON.stringify(o))
    assert.deepEqual(plain(s.beats.map((b) => [b.sec, b.event, b.move])), [[3, '海を見る', 'dolly in'], [12, '笑う', 'locked-off']], name)
  }
})

test('読めない返事は、いまの作品を変えずに、どうすればいいかを言う', () => {
  for (const t of ['すみません、できません', '{}', '{"beats":[]}', '```json\n{"beats":[{"sec":3}]}\n```', '{{{{', '["a"', '「」', '{"beats":']) {
    const s = pro(), before = JSON.stringify(s)
    assert.throws(() => K.importAiReply(s, t), /貼り直|頼んで/, t)
    assert.equal(JSON.stringify(s), before, t)
  }
})

test('大きな返事・変な文字でも止まらない', () => {
  assert.throws(() => K.aiExtractJson('{'.repeat(3000)))
  const t0 = Date.now()
  try { K.aiExtractJson('{"beats":[' + '{"event":"あ",'.repeat(4000)) } catch { /* 読めなくてよい */ }
  assert.ok(Date.now() - t0 < 3000)
})

test('画像がある1人の話：画像が人物に結びつき、エラーが出ない（D3）', () => {
  const s = fresh()
  s.refs = [Object.assign(K.newRef('image'), { role: 'face', uses: '顔立ちと髪型', notUses: '背景' }), Object.assign(K.newRef('image'), { role: 'place', uses: '場所', notUses: '人物' })]
  load(j, s)
  assert.equal(s.refs[0].boundTo, '人物1'); assert.equal(s.refs[1].boundTo, '')
  s.ui = 'pro'; assert.ok(!ids(s).includes('V5'))
})

test('2人の話：返事の画像番号で結びつける。無ければ注意で知らせる', () => {
  const two = { ...REPLY, characters: [{ ...REPLY.characters[0], images: [2] }, { ...REPLY.characters[0], label: '人物2', images: ['画像1'] }] }
  const s = fresh(); s.refs = [Object.assign(K.newRef('image'), { role: 'face', uses: '顔', notUses: '背景' }), Object.assign(K.newRef('image'), { role: 'face', uses: '顔', notUses: '背景' })]
  load(JSON.stringify(two), s)
  assert.deepEqual(plain(s.refs.map((r) => r.boundTo)), ['人物2', '人物1'])
})

test('前の作品の字幕・コマ・編集・延長が混ざらない（D8）', () => {
  const s = fresh(); s.audio.captions = '前の字幕'; s.frames.mode = 'strict'; s.extend.boundary = '前のつなぎ'; s.edit.keep = '前'; s.audio.noSubs = false
  load(j, s)
  const t = K.Builder.build(s) + K.Builder.settings(s)
  assert.ok(!/前の|最初の絵/.test(t))
})

test('使わなかった指定・直したところを伝える。カットは捨てない', () => {
  const x = { ...REPLY, audio: { music: '壮大なオーケストラ', dialogues: [], captions: '第1章' }, look: { ...REPLY.look, lighting: ['虹色レーザー'] } }
  x.beats = Array.from({ length: 8 }, (_, i) => ({ sec: 2, event: '場面' + i, move: 'なぞの動き' }))
  const { s, r } = load(JSON.stringify(x))
  assert.equal(s.beats.length, 8)
  const n = r.notes.join('\n')
  assert.match(n, /オーケストラ/); assert.match(n, /字幕の指定/); assert.match(n, /虹色レーザー/); assert.match(n, /なぞの動き/); assert.match(n, /カットが多め/)
  assert.equal(s.audio.music, '')
})

test('<人物1> で返ってきても、呼び名と本文をそろえて 人物1 にする', () => {
  const { s } = load(j.replace(/人物1/g, '<人物1>'))
  assert.equal(s.characters[0].label, '人物1')
  assert.equal(s.beats[0].event, '人物1が坂道を下りてくる')
})

test('外へ送る処理が、どのファイルにも無い', async () => {
  const { read } = await import('./load.mjs')
  for (const f of ['data.js', 'words.js', 'core.js', 'store.js', 'builder.js', 'validator.js', 'ai.js', 'app.js']) assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/.test(read(f)), f)
})

// 貼って点検：手持ちの文を、版の決まりと照らす
import test from 'node:test'
import assert from 'node:assert/strict'
import { K, pro } from './load.mjs'

const run = (text, o = {}) => K.TextCheck.run(text, { model: '2.6', sec: '', ...o })
const list = (text, o, level) => Array.from(run(text, o).issues).filter((x) => !level || x.level === level).map((x) => x.id)
const bad = (text, o) => Array.from(run(text, o).issues).filter((x) => x.level !== 'info').map((x) => x.id + ' ' + x.msg)
const issue = (text, id, o) => Array.from(run(text, o).issues).find((x) => x.id === id)
const cuts = (text) => Array.from(run(text).segs).map((s) => [s.from, s.to])

test('時刻の、いろいろな書き方を読む', () => {
  const want = [[0, 4], [4, 9]]
  for (const t of [
    '0-4s: 女の子が立つ\n4-9s: 歩く', '0〜4秒：女の子が立つ\n4〜9秒：歩く', '０〜４秒　女の子が立つ\n４〜９秒　歩く', '0ー4秒：女の子が立つ\n4ー9秒：歩く',
    '【0〜4秒】女の子が立つ\n【4〜9秒】歩く', '[0s-4s] A girl stands. [4s-9s] She walks.', '- [00:00 - 00:04] 女の子が立つ\n- [00:04 - 00:09] 歩く',
    '1. 0-4秒 女の子が立つ\n2. 4-9秒 歩く', '**0-4s** The girl stands.\n**4-9s** She walks.', '| 時間 | 内容 |\n|---|---|\n| 0-4秒 | 女の子が立つ |\n| 4-9秒 | 歩く |',
    'カット1（0〜4秒）：女の子が立つ\nカット2（4〜9秒）：歩く', 'Shot 1 (0-4s): Wide shot.\nShot 2 (4-9s): Close-up.', '0-4 seconds: A girl stands. 4-9 seconds: She walks.',
    'From 0 to 4 seconds, a girl stands. From 4 to 9 seconds, she walks.', '時間：0-4秒\n女の子が立つ。\n時間：4-9秒\n歩く。'
  ]) {
    assert.deepEqual(cuts(t), want, t)
    assert.ok(!list(t).some((x) => ['T1', 'T2', 'T3', 'T4', 'T8'].includes(x)), t + ' ' + list(t))
  }
})
test('時間割ではない数字を、時間割と読まない', () => {
  for (const t of ['A girl reaches out, 3-5 seconds later the camera pans left', '女の子が5〜10秒かけてゆっくり歩く', '2-3秒間隔でまばたきする', '2.39:1の画面。16:9。24fps。'])
    assert.equal(cuts(t).length, 0, t)
})
test('すき間・重なり・逆・小数', () => {
  assert.match(issue('0-3s: 歩く\n5-9s: 座る', 'T1').msg, /3〜5秒/)
  assert.ok(list('0-5s: 歩く\n4-9s: 座る', {}, 'error').includes('T2'))
  assert.ok(list('10-5秒：歩く', {}, 'error').includes('T2'))
  assert.ok(list('0-2.5s: 歩く\n2.5-6s: 座る').includes('T3'))
  assert.ok(list('0-3s: 歩く\n3-8s:\n8-12s: 海').includes('T4'))
})
test('長さは、版の決まりと、作る長さの両方に照らす', () => {
  assert.ok(list('0-20s: 歩く\n20-40s: 海', {}, 'error').includes('T5'))
  assert.ok(!list('0-15s: 歩く\n15-30s: 海', { sec: '30' }).includes('T5'))
  assert.ok(list('0-5s: 歩く\n5-10s: 海', { sec: '15' }).includes('T5'))
  for (const sec of ['3', '31']) assert.ok(list('女の子が歩く', { sec }, 'error').includes('T5'), sec)
  assert.doesNotThrow(() => run('女の子が歩く', { sec: 'あ' }))
})
test('素材の数は、版の上限ちょうどまで通し、1つ超えたら止める', () => {
  for (const m of K.MODELS) {
    const at = (n) => 'Use @Image 1 to @Image ' + n + ' in order as keyframes.'
    assert.ok(!list(at(m.lim.images), { model: m.v }).includes('T6'), m.v)
    assert.ok(list(at(m.lim.images + 1), { model: m.v }, 'error').includes('T6'), m.v)
  }
  assert.deepEqual(Array.from(run('画像1と2と3を参考に、女の子が歩く。').refs.image), [1, 2, 3])
  assert.deepEqual(Array.from(run('画像2枚を使う。動画3本。').refs.image), [], '枚数は番号ではない')
})
test('BGMなしと音楽、字幕なしと文字の矛盾。一部だけの指定は、全体に広げない', () => {
  assert.ok(list('女の子が歩く。BGMなし。\n(静かなピアノの曲)', {}, 'error').includes('T11'))
  assert.ok(!list('0-4s: 音楽なし、足音だけ。\n4-10s: (upbeat pop music) 女の子が踊る。').includes('T11'), '最初の区切りだけのBGMなし')
  assert.ok(list('0-5s: 女の子が踊る。(upbeat pop music)\n5-10s: 座る。\nBGMなし。', {}, 'error').includes('T11'), '最後の行のBGMなしは全体')
  assert.ok(list('字幕: ありがとう\n字幕なし').includes('T11'))
  assert.ok(!list('女の子がギターを弾く（ギターを手に持つ）。BGMなし。').includes('T11'), '（）でも音楽の指定ではない')
})
test('カメラの重なり', () => {
  assert.ok(list('0-5s: カメラが寄る。カメラが左へパンする。', {}, 'error').includes('T17'))
  assert.ok(list('カット1：カメラが寄る。カメラが左へパンする。\nカット2：歩く', {}, 'error').includes('T17'))
  assert.ok(!list('0-5s: カメラが寄る。\n5-9s: カメラが左へパンする。').includes('T17'), '区切りが別なら1つずつ')
  assert.ok(!list('0-5s: フライパンを持って、女の子が寄り添う。').includes('T17'), '似た字')
})
test('かっこの閉じ忘れ・せりふ・曖昧な言葉', () => {
  assert.ok(list('女の子が{またねと言う', {}, 'error').includes('T13'))
  assert.ok(!list('1) 立つ 2) 座る -> 笑う :)').includes('T13'))
  assert.ok(list('女の子が言う').includes('T14'))
  assert.ok(!list('「夜明け」という本を読む女の子').includes('T14'))
  assert.ok(list('すごい感動的な海').includes('T19'))
})
test('【 】は、見出しのときだけ注意する（画面に出す文字の印でもあるため）', () => {
  assert.ok(list('【カメラワーク】固定\n【登場人物】女の子').includes('T12'))
  for (const t of ['【色褪せた手紙】', '【第1章：旅立ち】', '【音のない世界】']) assert.ok(!list(t).includes('T12'), t)
})
test('編集と延長は、その版で通じる言葉があるかを見る', () => {
  assert.equal(run('動画1の背景を夜に変えて').kind, 'edit')
  assert.ok(list('動画1の背景を夜に変えて').includes('T10'))
  assert.ok(!list('Edit @Video 1. Replace the background with a night sea.', {}, 'warn').includes('T10'))
  assert.equal(run('@Video 1 の続きを作る。女の子が歩き出す').kind, 'extend')
  assert.ok(list('@Video 1 の服を赤に変えて。そのまま続きを5秒作る。', {}, 'error').includes('T10'), '2つは1回で頼まない')
  assert.notEqual(run('@Video 1 の動きを参考に、女の子が踊る。最後に花を足す。').kind, 'edit')
})
test('公式の書き方の例には、直す・注意を出さない', () => {
  for (const t of [
    '0-3 seconds: A cat walks. 3-7 seconds: It sits. 7-15 seconds: It sleeps. No BGM. No subtitles.',
    'Extend @Video 1 by 5 seconds. A bee flies in and lands on the flower. The camera follows it.',
    'Add some little animals to @Video 1; replace the character in @Video 1 with the character in @Image 1; remove the background music from @Video 1.',
    'Refer to the action of casting the spell in Video 1 and the wrap-around camera movement in Video 2.'
  ]) assert.deepEqual(bad(t), [], t)
})
test('この工房が作った文には、直す・注意を出さない', () => {
  for (const mode of ['lv0', 'lv1', 'lv2', 'edit', 'extend']) for (const lang of ['mix', 'ja']) for (const sym of [true, false]) {
    const s = pro(['女の子が坂道をゆっくり下りてくる', '防波堤に腰かけて、海の方へ顔を向ける'], 8)
    s.mode = mode; s.output.symbols = sym
    s.beats[0].move = 'locked-off'; s.beats[1].move = 'dolly in'; s.beats[0].sfx = '足音'
    if (mode !== 'lv0') {
      s.refs = [Object.assign(K.newRef('video'), { uses: '動きのリズム', notUses: '見た目' }), Object.assign(K.newRef('image'), { uses: '顔立ちと髪型', notUses: '背景・構図' })]
      s.extend.boundary = '女の子は座っている'
      s.edit.changes = [Object.assign(K.newChange('change'), { a: '背景', b: '夜の海' })]
      if (mode === 'lv2') s.opening = '立っている'
    }
    s.audio.dialogues = [{ id: 'a', speaker: '人物1', lang: 'Japanese', manner: 'quietly', at: 5, text: 'またね' }]
    assert.deepEqual(bad(K.Builder.build(s, lang), { sec: mode === 'edit' ? '' : '8' }), [], mode + lang + sym)
  }
})
test('見本には、よくある間違いが入っていて、まとめて直すと減る', () => {
  const ids = list(K.CHECK_SAMPLE)
  for (const id of ['T1', 'T7', 'T11', 'T12', 'T14', 'T17']) assert.ok(ids.includes(id), id)
  const a = K.TextCheck.applyAll({ text: K.CHECK_SAMPLE, model: '2.6', sec: '12' })
  assert.equal(a.done.length, 4)
  assert.deepEqual(list(a.text).filter((x) => ['T1', 'T7', 'T12', 'T14'].includes(x)), [])
  assert.match(a.text, /@Image 1 の女の子/)
  for (const w of ['手すりの前に立ち', '顔を上げる', '夕日が見える', '小さく手を振る']) assert.ok(a.text.includes(w), w + ' が消えた')
  let cur = { text: a.text, model: '2.6', sec: '12' }
  for (let i = 0; i < 6; i++) {
    const x = Array.from(run(cur.text).issues).find((y) => y.level === 'error' && y.fixes.length)
    if (!x) break
    cur = K.TextCheck.apply(cur, x.fixes[0])
  }
  assert.deepEqual(list(cur.text, {}, 'error'), [], cur.text)
})
test('台本のかぎかっこを、だれのせりふか分かる形に直す', () => {
  const a = K.TextCheck.applyAll({ text: '0-4秒：少女「行こう」少年「うん」\n4-8秒：ふたりが走る', model: '2.6', sec: '' })
  assert.equal(a.text.split('\n')[0], '0-4秒：少女が日本語で{行こう}と話す。少年が日本語で{うん}と話す')
})
test('どの直すボタンも、押すとその指摘が消えるか減り、同じ文なら同じ答えになる', () => {
  const parts = ['0-3s: 女の子が歩く', '5-9秒：カメラが寄る。カメラが右へ回り込む。', '8-12s: She sits.', '【映像】手描き風', '画像1の女の子', 'BGMなし。', '(静かなピアノの曲)', '字幕: ありがとう', '字幕なし', '女の子が「またね」と言う', '動画1の背景を夜に変える', '{さよなら', 'avoid: jitter, bent limbs', '--ar 16:9', '12.5-15秒：海', '4K', '写真2の服', '歌う女の子']
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let n = 0; n < 300; n++) {
    const text = parts.filter(() => rnd() < 0.35).join(rnd() < 0.8 ? '\n' : ' ')
    const cur = { text, model: K.MODELS[n % 4].v, sec: rnd() < 0.3 ? '12' : '' }
    const r = K.TextCheck.run(text, cur)
    if (r.empty) continue
    assert.deepEqual(JSON.stringify(K.TextCheck.run(text, cur)), JSON.stringify(r))
    for (const x of r.issues) {
      if (x.at) assert.ok(x.at[0] >= 0 && x.at[1] <= text.length && x.at[0] <= x.at[1], x.id + ' ' + x.at)
      for (const f of x.fixes) {
        if (f.go) continue
        const b = K.TextCheck.apply(cur, f)
        assert.notDeepEqual([b.text, b.sec, b.model], [cur.text, cur.sec, cur.model], x.id + ' ' + f.label + '\n' + text)
        const same = (q) => Array.from(q.issues).filter((y) => y.id === x.id && y.msg === x.msg).length
        const after = K.TextCheck.run(b.text, b)
        /* 「avoid:」は、分かる言葉だけを替える。分からない言葉は残すので、指摘も残る */
        assert.ok(after.empty || same(after) < same(r) || (x.id === 'T21' && !b.text.includes('jitter')), x.id + '「' + f.label + '」を押しても消えない\n' + text + '\n---\n' + b.text)
      }
    }
    const all = K.TextCheck.applyAll(cur)
    assert.equal(K.TextCheck.applyAll({ ...cur, text: all.text }).text, all.text, '2回押しても変わらない\n' + text)
  }
})
test('空の文・長い文でも止まらない', () => {
  assert.ok(run('').empty && run('  \n　').empty)
  const t0 = Date.now()
  run(('0-3s: 女の子が歩く。カメラが寄る。(静かな曲) {ねえ} 【海】\n').repeat(400))
  for (const t of ['「'.repeat(5000), '0-'.repeat(5000), '('.repeat(5000), ' '.repeat(20000) + 'a']) run(t)
  assert.ok(Date.now() - t0 < 3000, String(Date.now() - t0))
})
test('4つの版をまとめて見る', () => {
  const m = Array.from(K.TextCheck.byModel({ text: '@Image 1 から @Image 12 を順番に使う。', sec: '' }))
  assert.deepEqual(m.map((x) => x.v), Array.from(K.MODELS).map((x) => x.v))
  assert.deepEqual(m.map((x) => x.error > 0), Array.from(K.MODELS).map((x) => x.lim.images < 12))
})
test('控えの形：点検の文も、作品のファイルから戻る。8月のファイルでも開ける', () => {
  const s = K.migrate({ ui: 'check', check: { text: 'あ', sec: 12, model: 'zzz', history: [{ text: 'い' }, 3, null] } })
  assert.equal(s.ui, 'check')
  assert.equal(s.check.text, 'あ')
  assert.equal(s.check.sec, '12')
  assert.equal(s.check.model, '')
  assert.equal(s.check.history.length, 1)
  assert.equal(K.migrate({ mode: 'lv0', beats: [] }).check.text, '')
})

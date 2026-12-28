// できたプロンプトの日本語の説明
import test from 'node:test'
import assert from 'node:assert/strict'
import { K, pro, simple } from './load.mjs'

const all = (s) => JSON.stringify(K.Explain.sections(s))
test('書いたことが、日本語の説明にも全部ある', () => {
  const s = pro(['女の子が坂道を下りてくる', '防波堤に腰かける'], 8)
  s.beats[1].move = 'dolly in'; s.beats[0].sfx = '足音'
  s.audio.dialogues = [{ id: 'a', speaker: '人物1', lang: 'Japanese', manner: 'quietly', at: 5, text: 'またね' }, { id: 'b', speaker: '人物1', lang: 'Japanese', manner: '', at: '', text: 'さよなら' }]
  s.audio.captions = '第1章'
  const t = all(s)
  for (const w of ['8秒', '0〜4秒', '4〜8秒', '女の子が坂道を下りてくる', '寄る', '足音', '「またね」', '「さよなら」', '第1章']) assert.ok(t.includes(w), w + '\n' + t)
  assert.equal(t.split('「またね」').length, 2, 'せりふが2回出ない')
})
test('選んだ言葉の英語は、日本語に直して出す', () => {
  const t = all(simple('昼の教室で窓の外を見る\n夕焼けの帰り道を歩く'))
  assert.doesNotMatch(t, /dolly|locked|wide shot|line art|slow/)
})
test('編集は、変えることと変えないこと。時間の流れは出さない', () => {
  const s = pro()
  s.mode = 'edit'
  s.refs = [K.newRef('video')]
  s.edit.changes = [Object.assign(K.newChange('change'), { a: '背景', b: '夜の海', from: 2, to: 5 }), Object.assign(K.newChange('remove'), { a: 'BGM' })]
  const heads = Array.from(K.Explain.sections(s)).map((x) => x.head), t = all(s)
  assert.ok(heads.includes('変えるところ') && !heads.includes('時間の流れ'))
  assert.match(t, /2〜5秒だけ：背景 を、夜の海 に変える/)
  assert.match(t, /BGM を消す/)
  assert.match(t, /直す元の動画/)
})
test('延長は、前か後ろか・使わない素材', () => {
  const s = pro()
  s.mode = 'extend'
  s.refs = [K.newRef('video'), Object.assign(K.newRef('image'), { unused: true })]
  assert.match(all(s), /続きを 8秒作る/)
  assert.match(all(s), /今回は使わない/)
  s.extend.direction = 'forward'
  assert.match(all(s), /始まる前の 8秒/)
})
test('空の作品・8月の作品でも止まらない', () => {
  assert.doesNotThrow(() => K.Explain.sections(K.freshState()))
  assert.doesNotThrow(() => K.Explain.sections(K.migrate({ mode: 'extend', refs: [{ kind: 'image' }], audio: null })))
})

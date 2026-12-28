import test from 'node:test'
import assert from 'node:assert/strict'
import { K, pro, ids, simple, plain } from './load.mjs'

const refs = (k, n) => Array.from({ length: n }, () => Object.assign(K.newRef(k), { uses: '見本', notUses: '背景', groupTag: 'x' }))

test('まっさらな画面に、エラーを並べない', () => {
  assert.deepEqual(ids(K.freshState()), ['V0'])
  assert.deepEqual(ids(K.migrate({})), ['V0'])
})

test('ふつうに書いた作品は、エラーも注意も無い', () => {
  const s = pro(['女の子が坂道をゆっくり下りてくる', '防波堤に腰かけて、海の方へ顔を向ける'], 8)
  assert.deepEqual(plain(K.Validator.run(s)).filter((x) => x.level !== 'info'), [])
})

test('版ごとの上限：ちょうどは通し、1つ超えたら止める', () => {
  for (const m of K.MODELS) {
    const s = pro(); s.mode = 'lv1'; s.meta.model = m.v; s.meta.resolution = m.res[0]
    for (const [k, key] of [['image', 'images'], ['video', 'videos'], ['audio', 'audios']]) {
      s.refs = refs(k, m.lim[key]); assert.ok(!ids(s).includes('V14') || !ids(s, 'error').includes('V14'), m.v + k)
      s.refs = refs(k, m.lim[key] + 1); assert.ok(ids(s, 'error').includes('V14'), m.v + k)
    }
    for (const r of K.RES_ORDER) { s.refs = []; s.meta.resolution = r; assert.equal(ids(s).includes('V26'), !m.res.includes(r), m.v + r) }
  }
})

test('長さ：4〜30秒の整数だけ。直すボタンで直る', () => {
  for (const [d, ng] of [[4, 0], [30, 0], [12, 0], [3, 1], [31, 1], [4.5, 1], [180, 1]]) {
    const s = pro(['海を見る'], 8); s.meta.duration = d; s.beats[0].sec = d
    assert.equal(ids(s).includes('V30'), !!ng, String(d))
    if (ng) { K.applyFix(s, K.Validator.run(s).find((x) => x.id === 'V30').fix); assert.ok(!ids(s).includes('V30')) }
  }
})

test('合計のずれ・小数の秒は、ボタンで合わせられる', () => {
  const s = pro(['海を見る', '笑う'], 8)
  s.beats[0].sec = 7
  let x = K.Validator.run(s).find((y) => y.id === 'V1')
  K.applyFix(s, x.fix); assert.ok(!ids(s).includes('V1')); assert.equal(K.totalSec(s.beats), 8)
  s.beats[0].sec = 2.5; s.beats[1].sec = 5.5
  x = K.Validator.run(s).find((y) => y.id === 'V31')
  K.applyFix(s, x.fix); assert.ok(!ids(s).includes('V31')); assert.equal(K.totalSec(s.beats), 8)
})

test('付いているボタンは、押したら必ずその指摘が消える', () => {
  const make = [
    () => { const s = pro(); s.meta.resolution = '2K'; return s },
    () => { const s = pro(); s.meta.aspect = '2.39:1'; return s },
    () => { const s = pro(); s.meta.model = '2.6'; s.meta.place = 'capcut'; return s },
    () => { const s = pro(); s.audio.music = 'ピアノ'; return s },
    () => { const s = pro(); s.look.textures = ['35mm film']; return s },
    () => { const s = pro(['カメラが右へパンする']); s.beats[0].move = 'dolly in'; return s },
    () => { const s = pro(); s.mode = 'lv1'; s.refs = refs('image', 1); s.characters = [Object.assign(K.newCharacter(1), { build: 'a', hair: 'b', face: 'c' })]; return s },
    () => { const s = pro(); s.audio.dialogues = [{ id: 'a', speaker: '', lang: 'French', manner: '', at: 1, text: 'Bonjour' }]; return s },
    () => { const s = pro(); s.mode = 'lv1'; s.refs = refs('image', 2); Object.assign(s.frames, { mode: 'strict', first: s.refs[0].id, last: s.refs[1].id }); s.meta.place = 'domoai'; return s },
    () => { const s = pro(); s.mode = 'lv1'; s.refs = [Object.assign(K.newRef('audio'), { uses: '音楽', notUses: '声' })]; return s },
  ]
  for (const f of make) {
    const s = f(), list = K.Validator.run(s).filter((x) => x.fix)
    assert.ok(list.length, 'ボタンが無い ' + f)
    for (const x of list) {
      const t = plain(s)
      K.applyFix(t, x.fix)
      assert.ok(!K.Validator.run(t).some((y) => y.id === x.id && y.msg === x.msg), x.id + ' ' + x.msg)
    }
  }
})

test('歌うカット：版ごとに、歌に口が合うかを伝える', () => {
  const s = pro(['少女がステージで歌う'])
  let x = K.Validator.run(s).find((y) => y.id === 'V27')
  assert.equal(x.level, 'info'); assert.match(x.msg, /口パク/); assert.match(x.hint, /Talking Avatar/)
  s.meta.model = '2.5'
  x = K.Validator.run(s).find((y) => y.id === 'V27')
  assert.equal(x.level, 'warn'); assert.match(x.msg, /合わないことがよくあります/)
})

test('顔写真：実写で顔の参照を入れたら、使えないことと代わりの方法を出す。アニメでは出さない', () => {
  const s = pro(); s.mode = 'lv1'; s.meta.style = 'real'
  s.refs = [Object.assign(K.newRef('image'), { role: 'face', uses: '顔立ちと髪型', notUses: '背景' })]
  const x = K.Validator.run(s).find((y) => y.id === 'V28')
  assert.match(x.hint, /アニメ・イラスト/)
  s.meta.style = 'anime'
  assert.ok(!ids(s).includes('V28'))
})

test('ぴったりの方式：ほかの参照と一緒に使えない・最後だけは不可・場所に無い', () => {
  const s = pro(); s.mode = 'lv1'; s.refs = refs('image', 3)
  Object.assign(s.frames, { mode: 'strict', first: s.refs[0].id, last: s.refs[1].id })
  assert.ok(ids(s, 'warn').includes('V34'))
  s.refs.pop(); assert.ok(!ids(s).includes('V34'))
  s.frames.first = ''; assert.ok(ids(s, 'error').includes('V34'))
  s.frames.first = s.refs[0].id; s.meta.model = '2.5'; s.meta.place = 'domoai'
  assert.ok(!ids(s, 'error').includes('V34'))
})

test('編集：元の動画・変えるところ・時刻', () => {
  const s = pro(); s.mode = 'edit'; s.refs = []
  assert.equal(ids(s, 'error').filter((x) => x === 'V15').length, 2)
  s.refs = [K.newRef('video')]
  s.edit.changes = [Object.assign(K.newChange('replace'), { a: '帽子', b: '' })]
  assert.ok(ids(s, 'error').includes('V15'))
  s.edit.changes[0].b = 'リボン'
  assert.deepEqual(ids(s, 'error'), [])
  s.edit.srcSec = '25'; assert.ok(ids(s, 'warn').includes('V15'))
  s.edit.srcSec = '31'; assert.ok(ids(s, 'error').includes('V15'))
  s.edit.srcSec = '10'; s.edit.changes[0].from = '8'; s.edit.changes[0].to = '4'; assert.ok(ids(s, 'error').includes('V15'))
})

test('せりふの時刻は、動画の中だけ', () => {
  const s = pro()
  s.audio.dialogues = [{ id: 'a', speaker: '少女', lang: 'Japanese', manner: '', at: 7, text: 'またね' }]
  assert.ok(!ids(s).includes('V22'))
  s.audio.dialogues[0].at = 8
  assert.ok(ids(s, 'error').includes('V22'))
})

test('点検の言葉：英語の内部の値や、効果の約束を画面に出さない', () => {
  const s = pro(['美しい少女が走って、立ち上がって、振り向いて、笑って、泣いて、歌う'], 5); s.mode = 'lv1'
  s.refs = refs('image', 11); s.meta.model = '2.6-flash'; s.look.textures = ['cinematic']; s.characters = [K.newCharacter(1)]; s.guards.avoid = K.AVOID_TAGS.map((a) => a.en)
  const text = K.Validator.run(s).map((x) => x.msg + x.hint + (x.fix ? x.fix.label : '')).join('\n')
  assert.ok(!/dolly|undefined|null|NaN|必ず成功|確実に直|jitter|cinematic/.test(text), text)
})

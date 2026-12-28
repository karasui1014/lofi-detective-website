import test from 'node:test'
import assert from 'node:assert/strict'
import { K, pro, ids, simple } from './load.mjs'

const img = (over) => Object.assign(K.newRef('image'), { uses: '顔立ちと髪型', notUses: '背景・構図' }, over)

test('順番は、参照の役割 → 要約 → 時刻ごと → 補足（公式の順）', () => {
  const s = pro(); s.mode = 'lv1'; s.refs = [img()]
  const t = K.Builder.build(s)
  const at = ['[素材参照]', '[一文要約]', '[ショット／時系列]', '[音声]', '[一貫性]'].map((h) => t.indexOf(h))
  assert.ok(at.every((x) => x >= 0), t)
  assert.deepEqual([...at].sort((a, b) => a - b), at)
})

test('長さ・比率・解像度は、本文に混ぜず設定に出す', () => {
  const s = pro()
  const t = K.Builder.build(s), set = K.Builder.settings(s)
  assert.ok(!/16:9|720p/.test(t))
  assert.match(set, /版: Seedance 2\.6[\s\S]*長さ: 8秒[\s\S]*比率: 16:9[\s\S]*解像度: 720p/)
})

test('順番どおりのコマは、いちばん最初の一文に書く', () => {
  const s = pro(); s.mode = 'lv1'
  s.refs = [img({ uses: '' }), img({ uses: '' }), img({ uses: '' })]
  s.frames.mode = 'keyframes'
  assert.ok(K.Builder.build(s).startsWith('Use Images 1 to 3 in order as keyframes.'))
  s.frames.keyFrom = s.refs[2].id; s.frames.keyTo = s.refs[1].id        // 逆に選んでも、小さい番号から
  assert.ok(K.Builder.build(s).startsWith('Use Images 2 to 3 in order as keyframes.'))
  assert.ok(!ids(s, 'error').includes('V3') || s.frames.keyFrom)
})

test('最初と最後の絵：似せる方式は本文に、ぴったりの方式は設定に', () => {
  const s = pro(); s.mode = 'lv1'
  s.refs = [img({ uses: '' }), img({ uses: '' })]
  Object.assign(s.frames, { mode: 'semantic', first: s.refs[0].id, last: s.refs[1].id })
  assert.match(K.Builder.build(s), /@Image 1 is the first frame, and @Image 2 is the last frame\./)
  s.frames.mode = 'strict'; s.meta.place = 'byteplus'
  assert.ok(!/first frame/.test(K.Builder.build(s)))
  assert.match(K.Builder.settings(s), /content\.role=first_frame/)
  assert.match(K.Builder.settings(s), /比率: 自動（最初の絵と同じ/)
  s.meta.model = '2.5'; s.meta.place = 'domoai'
  assert.match(K.Builder.settings(s), /Frames to Video/)
})

test('編集：きっかけの言葉・A→B・自動の長さと比率（公式の型）', () => {
  const s = pro(); s.mode = 'edit'
  s.refs = [K.newRef('video')]
  s.edit.changes = [Object.assign(K.newChange('replace'), { a: '赤いマフラー', b: '紺色のマフラー', from: '3', to: '6' }), Object.assign(K.newChange('remove'), { a: 'BGM' }),
    Object.assign(K.newChange('add'), { a: '机の右', b: 'マグカップ' }), Object.assign(K.newChange('change'), { a: '空', b: '夕焼け' })]
  const t = K.Builder.build(s), set = K.Builder.settings(s)
  assert.match(t, /This is a video editing task\. Edit the video @Video 1/)
  assert.match(t, /3-6s: Replace: 赤いマフラー を、紺色のマフラー に入れ替える。/)
  assert.match(t, /Remove: BGM を消す。/)
  assert.match(t, /Add: 机の右 に、マグカップ を足す。/)
  assert.match(t, /Change: 空 を、夕焼け に変える。/)
  assert.match(set, /長さ: 自動/); assert.match(set, /比率: 自動/); assert.match(set, /mov/)
  assert.ok(!/2D hand-drawn/.test(t))                           // 元の動画の絵柄を変えさせない
  assert.ok(!ids(s).includes('V1') && !ids(s).includes('V17'))   // カットの合計は編集では見ない（D6）
  s.edit.srcSec = '12'
  assert.deepEqual(ids(s, 'error'), [])
})

test('延長：向きを言い切る。2本目は必ず続きになる', () => {
  const s = pro(); s.mode = 'extend'; s.refs = [K.newRef('video')]
  assert.match(K.Builder.build(s), /Extend the video: continue from the end of @Video 1\./)
  s.extend.direction = 'forward'
  assert.match(K.Builder.build(s), /generate the 8 seconds that come right before the start of @Video 1/)
  s.mode = 'edit'; s.edit.thenExtend = true
  s.stage2.beats = [Object.assign(K.newBeat(10), { event: '空を見上げる', sfx: '風' })]
  const t = K.Builder.buildStage2(s)
  assert.match(t, /continue from the end of @Video 1/)
  assert.ok(!/before the start/.test(t))
  assert.match(K.Builder.settings(s), /プロンプト2（延長）の設定[\s\S]*長さ: 10秒/)
})

test('せりふ：言語を先に書き、話し方で動詞を変える。{ } の中は話す言葉だけ', () => {
  const s = pro()
  s.audio.dialogues = [{ id: 'a', speaker: 'おばあさん', lang: 'Japanese', manner: 'warmly', at: 4, text: 'ありがとうね' }, { id: 'b', speaker: '', lang: 'Japanese', manner: 'shouting', at: '', text: '待って' }]
  const t = K.Builder.build(s)
  assert.match(t, /In Japanese, at 4s, おばあさん says warmly: \{ありがとうね\}/)
  assert.match(t, /In Japanese, the character shouts: \{待って\}/)
  assert.match(t, /No BGM; generate only dialogue, environmental sounds/)
  s.output.symbols = false
  assert.match(K.Builder.build(s), /せりふ（4秒・日本語・おばあさん・優しく）「ありがとうね」/)
})

test('字幕を出すときは「それ以外の字幕なし」になる', () => {
  const s = pro(); s.audio.captions = '第1章'
  assert.match(K.Builder.build(s), /【第1章】[\s\S]*No subtitles except the text specified above\./)
})

test('最初と最後の状態・人物は、素材なしでも出る（D4）', () => {
  const s = pro(); s.opening = '坂の上に立っている'; s.closing = '海が広がる'
  s.characters = [Object.assign(K.newCharacter(1), { build: '10代', hair: '銀髪', face: '水色の瞳' })]
  const t = K.Builder.build(s)
  assert.match(t, /\[最初の状態\]\n坂の上に立っている。/); assert.match(t, /\[最後の状態\]\n海が広がる。/)
  assert.match(t, /人物1 ＝ 10代、銀髪、水色の瞳。/)
})

test('崩れを防ぐ言葉は、こうあってほしい姿で書く（S9）', () => {
  const s = pro(); s.guards.avoid = ['jitter', 'bent limbs']
  const t = K.Builder.build(s)
  assert.match(t, /Smooth, steady footage, natural arms and legs\./)
  assert.ok(!/avoid|jitter|bent/.test(t))
  for (const a of K.AVOID_TAGS) assert.ok(a.pos.en && a.pos.ja, a.en)
})

test('全部日本語にしたとき、英語の選択肢の言葉が残らない', () => {
  const s = simple('女の子が海を見る\n「行こう」と言う')
  s.output.symbols = false
  const t = K.Builder.build(s, 'ja')
  assert.deepEqual((t.match(/[A-Za-z]{3,}/g) || []).filter((w) => w !== 'BGM'), [], t)
})

test('文のつなぎ：「。。」や空のかっこが出ない', () => {
  for (const sc of ['海を見る。\n笑う。', 'おばあさんが「ありがとう。」と笑う。', '海']) {
    for (const l of ['mix', 'ja']) {
      const t = K.Builder.build(simple(sc, { subjectName: '少女', place: '海辺' }), l)
      assert.ok(!/。。|（）|\[\]|undefined|null|NaN|、。|。、/.test(t), t)
    }
  }
})

test('編集で頼む変更と、ぶつかる「変えない」は入れない', () => {
  const s = pro(); s.mode = 'edit'; s.refs = [K.newRef('video')]
  s.guards.locks = ['顔立ち・髪型は最後まで同一に保つ', '全体の色味と明るさを変えない', '衣装は途中で変えない']
  s.edit.changes = [Object.assign(K.newChange('change'), { a: '時間帯と光', b: '夕方' })]
  let t = K.Builder.build(s)
  assert.ok(!/色味と明るさを変えない/.test(t)); assert.match(t, /衣装は途中で変えない/)
  s.edit.changes = [Object.assign(K.newChange('change'), { a: '人物の衣装', b: '浴衣' })]
  t = K.Builder.build(s)
  assert.match(t, /色味と明るさを変えない/); assert.ok(!/衣装は途中で変えない/.test(t))
})

test('役割が空の参照があっても、作業用の言葉を貼り付ける文に入れない', () => {
  const s = pro(); s.mode = 'lv1'; s.refs = [K.newRef('image')]
  const t = K.Builder.build(s)
  assert.ok(!/未記入/.test(t)); assert.match(t, /@Image 1 を参考にする。/)
  assert.ok(ids(s, 'error').length)
})

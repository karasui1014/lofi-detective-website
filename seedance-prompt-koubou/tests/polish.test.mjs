// 最後の磨き：プロンプトのことば（日英・日本語・英語）と、台本の読み違い。台本は自分で書いた12本から
import test from 'node:test'
import assert from 'node:assert/strict'
import { K, simple, pro, plain, read, ids } from './load.mjs'

const S = {
  歌う人: ['マイクの前に立つ女の子が、目を閉じて息を吸う\n顔を上げて、サビを歌い上げる\n歌い終えて、小さく笑う', { purpose: 'mv', subjectKind: 'chara', subjectName: '歌う女の子', place: 'ライブ会場' }],
  会話: ['夕方の駅のホーム。男の子と女の子がベンチに座っている\n女の子「明日、引っ越すんだ」\n男の子「…そっか」\n電車が来て、女の子が立ち上がる\n男の子「またな」と手を振る', { purpose: 'drama', duration: 20, subjectKind: 'person', place: '駅のホーム' }],
  乗り物: ['赤いスポーツカーが、海沿いのカーブを曲がってくる\nタイヤが砂を巻き上げる\n運転席の男がギアを入れる', { purpose: 'mv' }],
  食べ物: ['鉄板の上で、ハンバーグがじゅうじゅう焼ける\nナイフを入れると、肉汁があふれる\n「焼きたてを、どうぞ。」', { purpose: 'cm', subjectKind: 'product', subjectName: 'ハンバーグ' }],
  風景: ['朝霧の湖に、光が差しこむ\n水面をさざ波が広がっていく', { purpose: 'image', duration: 12, subjectKind: 'place', place: '山の湖' }],
  戦い: ['廃墟で、剣を持った少女と黒い騎士がにらみ合う\n騎士が大剣を振り下ろす\n少女が横に跳んでかわす', { purpose: 'mv', subjectKind: 'chara' }],
  和風: ['満月の夜、着物の女性が縁側で三味線を弾いている\n女性が手を止めて、月を見上げる', { purpose: 'mv' }],
  SF: ['宇宙船の窓の外に、青い惑星が近づいてくる\n乗組員「着陸する。つかまれ！」と叫ぶ\n船が雲を突き抜ける', { purpose: 'drama', subjectKind: 'chara' }],
  動物: ['子猫が、窓辺で丸くなって寝ている\nあくびをして、のびをする', { purpose: 'sns', subjectKind: 'chara', subjectName: '茶トラの子猫' }],
  商品: ['白い机の上に、ガラスの香水びんが置いてある\n手が伸びて、びんを持ち上げる\nひと吹きすると、細かい霧が広がる\n「夜を、まとう。」', { purpose: 'product', subjectKind: 'product', subjectName: '香水' }],
  ダンス: ['夜の交差点で、フードの少年が踊り出す\nカメラが少年のまわりを回る\n最後のポーズで止まる', { purpose: 'mv', subjectKind: 'person' }],
  別れ: ['雨のバス停。傘を差した彼女が、彼に指輪を返す\n彼は何も言わずにうつむく\nバスが遠ざかり、彼だけが残る', { purpose: 'mv', duration: 20, subjectKind: 'person' }]
}
const of = k => simple(...S[k])
const said = s => plain(s.audio.dialogues).map(d => `${d.speaker}：${d.text}`)

test('かぎかっこのすぐ前の人が話す。話す人を取り違えない', () => {
  assert.deepEqual(said(of('会話')), ['女の子：明日、引っ越すんだ', '男の子：…そっか', '男の子：またな'])
  assert.equal(of('会話').beats.at(-1).event, '男の子が手を振る')
  assert.deepEqual(said(of('SF')), ['乗組員：着陸する。つかまれ！']); assert.ok(of('SF').beats.some((b) => b.event === '乗組員が叫ぶ'))
  assert.equal(simple('看板「営業中」が光る').audio.dialogues.length, 0)
})
test('商品・風景・体の一部は、しゃべらない', () => {
  assert.deepEqual(said(of('食べ物')), ['ナレーション：焼きたてを、どうぞ。']); assert.deepEqual(said(of('商品')), ['ナレーション：夜を、まとう。'])
  assert.match(K.Builder.build(simple('歌手が立つ\n「聴いて」')), /歌手 says/)
})
test('場面だけの短い文は、何も起きないカットにせず、次の文につなげる', () => {
  assert.equal(of('別れ').beats[0].event, '雨のバス停、傘を差した彼女が、彼に指輪を返す'); assert.equal(of('会話').beats.length, 5)
  assert.equal(simple('夜の海\n少女が歩く').beats.length, 2, '自分で行を分けたものは、そのまま')
})
test('「主役は人物」のような、だれか分からない言葉を書かない', () => {
  for (const k of Object.keys(S)) assert.doesNotMatch(K.Builder.build(of(k)), /主役は(?:人物|キャラクター|風景・場所|商品・モノ)[、。]/, k)
  assert.match(of('会話').meta.summary, /主役は男の子と女の子/); assert.match(of('戦い').meta.summary, /剣を持った少女と黒い騎士/); assert.doesNotMatch(of('ダンス').meta.summary, /最後は、最後/)
})
test('人が出ない台本に、顔や衣装の固定を入れない。人が出れば入れる', () => {
  for (const k of ['食べ物', '風景', '商品']) assert.doesNotMatch(K.Builder.build(of(k)), /顔立ち|same face|facial/, k)
  for (const k of ['歌う人', '会話', '動物', '戦い']) assert.match(K.Builder.build(of(k)), /顔立ち/, k)
  assert.match(K.Builder.build(of('商品')), /five fingers/, '手が映るなら、指の言葉は残す')
})
test('光は、せりふの言葉や、霧吹きの霧に引っぱられない。戦いやダンスを「ゆっくり」にしない', () => {
  assert.deepEqual(plain(of('商品').look.lighting), ['soft window light']); assert.equal(of('戦い').look.pace, 'brisk'); assert.equal(of('ダンス').look.pace, 'brisk'); assert.equal(of('和風').look.pace, 'slow')
  assert.deepEqual(plain(simple('朝霧の中を少女が歩く').look.lighting), ['golden hour']); assert.equal(of('ダンス').beats.find((b) => /まわりを/.test(b.event)).move, '', '台本にカメラが書いてあれば、足さない')
})
test('自分で作ったかんたんの下書きが、自分の点検で「直す・注意」を出さない', () => {
  for (const k of Object.keys(S)) for (const l of ['mix', 'ja', 'en']) {
    const s = of(k), t = K.Builder.build(s, l); assert.deepEqual([...ids(s, 'error'), ...ids(s, 'warn')], [], k)
    assert.deepEqual(Array.from(K.TextCheck.run(t, { text: t, model: '2.6', sec: String(s.meta.duration) }).issues).filter((x) => x.level !== 'info').map((x) => x.id + x.msg), [], k + l)
  }
})

/* ---------- ことば ---------- */
const MINE = /[ぁ-んァ-ヶ一-龠]/
/** 全部の節が出る作品。自分で書いた所には 1字だけの印（Ж）を入れて、このツールの日本語と見分ける */
function full(mode, sym) {
  const s = pro(['Ж', 'Ж']); s.mode = mode; s.output.symbols = sym; s.output.lang = 'en'
  s.meta.summary = 'Ж'; s.meta.purpose = 'ショートドラマ'; s.opening = 'Ж'; s.closing = 'Ж'
  s.beats.forEach((b) => { b.move = 'dolly in'; b.sfx = 'Ж' })
  Object.assign(s.look, { startSize: 'wide shot', endSize: 'close-up', height: 'eye level', pace: 'slow', lighting: ['neon', 'moonlight'], textures: ['clean line art'], colors: ['pastel'] })
  s.guards.locks = [...K.LOCKS, ...K.FIX_TARGETS.map((f) => f.lock)]; s.guards.avoid = ['jitter', 'bent limbs']
  s.characters = [Object.assign(K.newCharacter(1), { label: 'Ж', hair: 'Ж', face: 'Ж' })]
  const ref = (kind, o) => Object.assign(K.newRef(kind), o)
  s.refs = [ref('video', { uses: K.REF_ROLE_PRESETS.video[0], notUses: K.REF_NOTUSE_PRESETS[1] }),
    ...K.IMAGE_ROLES.map((r) => ref('image', { uses: r.uses, notUses: r.notUses, keyAt: 3, groupTag: 'Ж' })), ...K.REF_ROLE_PRESETS.image.map((u, i) => ref('image', { uses: u, notUses: K.REF_NOTUSE_PRESETS[i] || '' })), ...K.REF_ROLE_PRESETS.audio.map((u) => ref('audio', { uses: u })),
    ...K.SPECIALTY_KINDS.slice(1).map((k) => ref('image', { specialty: k.v, uses: k.uses, notUses: k.notUses, sbPanels: 'Ж\nЖ', sbOrder: 'Ж', boCarry: k.carryHint || '' })), ref('image', { unused: true })]
  s.frames.mode = 'semantic'; s.frames.first = s.refs[1].id; s.frames.last = s.refs[2].id
  s.audio.ambience = 'Ж'; s.audio.music = 'Ж'; s.audio.captions = 'Ж'
  s.audio.dialogues = [{ id: 'a', speaker: 'Ж', lang: 'Japanese', manner: 'quietly', at: 2, text: 'またね' }, { id: 'b', speaker: 'ナレーション', lang: 'Japanese', manner: '', at: 5, text: 'つづく' }]
  s.edit.keep = 'Ж'; s.edit.changes = [...K.EDIT_KINDS.map((k) => Object.assign(K.newChange(k.v), { a: 'Ж', b: 'Ж' })), ...K.EDIT_QUICK.map((q) => Object.assign(K.newChange(q.kind), { a: q.a, b: 'Ж' }))]
  s.edit.thenExtend = true; s.stage2.beats = [Object.assign(K.newBeat(10), { event: 'Ж', move: 'pan left', sfx: 'Ж' })]; s.extend.boundary = 'Ж'
  return s
}
test('英語でそろえると、このツールが足す言葉に日本語が残らない（せりふは話す言葉のまま）', () => {
  for (const mode of ['lv0', 'lv1', 'lv2', 'edit', 'extend']) for (const sym of [true, false]) for (const dir of ['backward', 'forward']) {
    const s = full(mode, sym); s.extend.direction = dir
    const t = K.Builder.build(s, 'en') + '\n' + K.Builder.buildStage2(s, 'en')
    assert.equal(K.Builder.hasJapanese(t), false, `${mode} ${sym}\n` + t.split('\n').filter((l) => K.Builder.hasJapanese(l)).join('\n'))
    if (mode !== 'edit') { assert.match(t, /またね/); assert.match(t, /つづく/) }
    assert.doesNotMatch(t, /undefined|null|NaN|\.\.|, \.|、|\(\)/, t)
  }
})
test('自分で書いた日本語は消さず、英語に直してもらう文に入る。中身は送らず、書き換えない決まりも入る', () => {
  const s = of('会話'), t = K.Builder.build(s, 'en'), ask = K.Builder.askEnglish(t)
  assert.ok(K.Builder.hasJapanese(t)); assert.ok(ask.endsWith(t)); assert.match(ask, /せりふ/); assert.match(t, /Main subject: 男の子と女の子/); assert.match(t, /\{明日、引っ越すんだ\}/)
})
test('ことばは作品といっしょに残り、前の作品や知らない値は、これまでの形で開く', () => {
  const s = K.freshState(); assert.equal(K.Builder.langOf(s), 'mix'); s.output.lang = 'en'
  assert.equal(K.Builder.langOf(K.migrate(plain(s))), 'en')
  const old = plain(s); delete old.output.lang; assert.equal(K.Builder.langOf(K.migrate(old)), 'mix'); old.output.lang = '<b>'; assert.equal(K.Builder.langOf(K.migrate(old)), 'mix')
})
test('公式に無いことを「推奨」と書かず、確認日と出典を持つ', () => {
  assert.doesNotMatch(JSON.stringify(K.PROMPT_LANGS) + read('index.html').match(/id="lang-block"[\s\S]*?<details/)[0], /推奨|おすすめ/)
  assert.match(K.LANG_FACTS.checkedAt, /^2026-/); assert.ok(K.LANG_FACTS.sources.every((u) => u.startsWith('https://docs.byteplus.com/')))
  for (const v of Object.values(K.JA_EN)) assert.ok(!MINE.test(v), v)
})

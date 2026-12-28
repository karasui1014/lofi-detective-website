import test from 'node:test'
import assert from 'node:assert/strict'
import { K, plain, simple, pro, ids } from './load.mjs'

/* ---------- 古い保存データ（D9） ---------- */
const OLD = {
  version: 1, ui: 'pro', mode: 'lv1',
  simple: { purpose: 'cm', script: '', duration: 15, aspect: '16:9', fixes: [] },
  meta: { name: '夏の歌', purpose: 'MV', summary: '海辺を歩く', duration: 10, aspect: '4:5', resolution: '2K' },
  characters: [{ id: 'c1', label: '<人物1>', build: '10代', hair: '銀髪', face: '', wardrobe: '', props: '' }],
  refs: [{ id: 'r1', kind: 'image', uses: '顔立ちと髪型', notUses: '背景', boundTo: '<人物1>', groupTag: '' }],
  beats: [{ id: 'b1', sec: 10, event: '海辺を歩く', move: 'tracking', sfx: '' }],
  look: { startSize: '', endSize: '', height: '', pace: '', lighting: [], textures: ['anime style'], colors: [] },
  audio: { ambience: '', music: '静かなピアノ', silence: true, dialogues: [], captions: '' },
  guards: { avoid: ['jitter'], locks: [] }, edit: { keep: '' }, extend: { direction: 'forward', boundary: '' },
  frames: { mode: '', first: '', last: '' }, output: { symbols: true, timestamps: true },
}

test('8月の保存データ：2.5 として開き、中身を勝手に変えない', () => {
  const s = K.migrate(plain(OLD))
  assert.equal(s.meta.model, '2.5')
  assert.equal(s.meta.style, '')
  assert.equal(s.meta.resolution, '2K')
  assert.equal(s.meta.aspect, '4:5')
  assert.equal(s.characters[0].label, '<人物1>')
  assert.equal(s.audio.music, '静かなピアノ')
  assert.ok(s.audio.noBgm && s.audio.noSubs && s.audio.noNarration)
  assert.equal(s.source, 'pro')
  // 選べない値は、直すボタンつきで知らせる
  const list = K.Validator.run(s)
  assert.equal(list.find((x) => x.id === 'V26').fix.label, '1080p にする')
  assert.equal(list.find((x) => x.id === 'V29').fix.arg, '3:4')
})

test('足りない項目・壊れた形でも、既定値が入って落ちない', () => {
  const junk = [null, undefined, 5, 'x', [], {}, { meta: { name: 'a' } }, { meta: null, beats: null, refs: 'x', look: [], audio: { dialogues: 'x' }, guards: null, stage2: { beats: [null, 3] } },
    { beats: [null, 1, { event: null }, { sec: '3' }], refs: [{ kind: 'zip' }, null], characters: [{}] }, { simple: null, ui: 'zzz', mode: 'zzz', meta: { model: '9.9', place: 'x', style: 'y' } }]
  for (const j of junk) {
    const s = K.migrate(j)
    assert.equal(s.meta.duration, 15)
    assert.ok(K.Builder.build(s, 'mix').length >= 0)
    K.Builder.settings(s); K.Validator.run(s)
    if (s.source === 'simple') K.applySimple(s)
  }
  assert.equal(K.migrate({ meta: { name: 'a' } }).meta.aspect, '16:9')
  assert.equal(K.migrate({ meta: { name: 'a' } }).meta.name, 'a')
})

test('同じ id が2つあっても、別々に直せるようにする', () => {
  const s = K.migrate({ beats: [{ id: 'x', event: 'あ' }, { id: 'x', event: 'い' }] })
  assert.notEqual(s.beats[0].id, s.beats[1].id)
})

test('新しいデータは、読み直しても変わらない', () => {
  for (const s of [K.freshState(), simple('海を見る\n笑う'), pro()]) {
    const a = plain(s)
    assert.deepEqual(plain(K.migrate(plain(s))), a)
  }
})

test('作り方の印が無いデータ：かんたんの台本と同じなら simple、手を入れてあれば pro', () => {
  const s = plain(simple('女の子が坂道を下りる\n海を見る'))
  delete s.source
  assert.equal(K.migrate(plain(s)).source, 'simple')
  s.beats[1].event = '海を見て、髪を耳にかける'
  assert.equal(K.migrate(plain(s)).source, 'pro')
})

test('編集の古いデータ：カット表に書いた変更を、いまの欄へ写す（元も残す）', () => {
  const s = K.migrate({ mode: 'edit', beats: [{ sec: 4, event: '変更なし' }, { sec: 3, event: 'マフラーを赤にする', move: '', sfx: '風' }] })
  assert.equal(s.edit.changes.length, 1)
  assert.equal(s.edit.changes[0].from, '4')
  assert.equal(s.edit.changes[0].to, '7')
  assert.match(K.Builder.build(s), /4-7s: Modify: マフラーを赤にする（音：風）/)
  assert.equal(s.beats.length, 2)
})

/* ---------- かんたんの読み取り ---------- */
const parse = (t) => plain(K.parseScript(t))

test('かぎかっこの中の「。」で切らない。せりふでない かっこ は残す', () => {
  assert.deepEqual(parse('おばあさんが「ありがとう。またね」と笑う'), [{ text: 'おばあさんが笑う', said: [{ text: 'ありがとう。またね', speaker: 'おばあさん' }] }])
  assert.deepEqual(parse('看板に「営業中」と書いてある')[0].said, [])
  assert.match(parse('看板に「営業中」と書いてある')[0].text, /「営業中」/)
  assert.deepEqual(parse('ラジオから「夜明け」という歌が流れる')[0].said, [])
  assert.deepEqual(parse('海を見る\n「きれいだね」')[0].said, [{ text: 'きれいだね', speaker: '' }])
  assert.equal(parse('少女：「行こう」')[0].said[0].speaker, '少女')
  assert.equal(parse('少女が「行こう」')[0].text, '少女が口を開いて話す')
  assert.equal(parse('「行こう」')[0].text, '口を開いて話しはじめる')
  assert.equal(parse('少年は小さな声で「待って」と言う')[0].said[0].speaker, '少年')
})

test('要約は、主役・場所・始まり・終わりの順の文になる', () => {
  const s = simple('坂道を下りてくる\n海を見る', { subjectName: '青いギターの女の子', place: '夕方の海辺の町' })
  assert.equal(s.meta.summary, '主役は青いギターの女の子、場所は夕方の海辺の町。坂道を下りてくる。最後は、海を見る。')
})

test('カットの合計は、いつも長さと同じ。長い台本はまとめる', () => {
  for (const d of [4, 5, 7, 13, 15, 30]) {
    for (const n of [1, 2, 3, 5, 9, 14]) {
      const s = simple(Array.from({ length: n }, (_, i) => '場面' + i).join('\n'), { duration: d })
      assert.equal(K.totalSec(s.beats), d)
      assert.ok(s.beats.every((b) => Number.isInteger(Number(b.sec))))
      assert.equal(s.beats.map((b) => b.event).join('、').split('、').length, n)   // 1行も捨てない
    }
  }
})

test('アニメのMVが最初：アニメの画風・BGMなし・字幕なし。実写の言葉は入らない', () => {
  const s = simple('女の子が海を見る')
  const t = K.Builder.build(s, 'mix')
  assert.match(t, /2D hand-drawn anime style, not live-action, not 3D/)
  assert.match(t, /No BGM; generate only environmental sounds and action sounds\./)
  assert.match(t, /No subtitles\./)
  assert.ok(!/35mm|cinematic|Photoreal/.test(t))
  assert.deepEqual(ids(s, 'error'), [])
})

test('かんたんで作るとき、画面に出ていない前の作品の音楽・字幕・人物を混ぜない（D8）', () => {
  const s = simple('海を見る')
  Object.assign(s.audio, { music: '静かなピアノ', captions: '前の字幕', ambience: '雨' })
  s.characters.push(K.newCharacter(1)); s.opening = '前の始まり'
  K.applySimple(s)
  assert.ok(!/ピアノ|前の字幕|前の始まり|人物1/.test(K.Builder.build(s)))
})

test('台本にカメラの動きが書いてあれば、そちらを使う', () => {
  const s = simple('カメラが少女の顔に寄る')
  assert.equal(s.beats[0].move, '')
  assert.ok(!ids(s).includes('V2'))
})

test('同じ入力なら、同じ答え', () => {
  const a = K.Builder.build(simple('海を見る\n「行こう」と言う'), 'mix'), b = K.Builder.build(simple('海を見る\n「行こう」と言う'), 'mix')
  assert.equal(a, b)
})

test('秒数を合わせる：比率を保って、ちょうどにする', () => {
  assert.deepEqual(plain(K.fitSeconds([2, 2, 2], 9)).reduce((a, b) => a + b), 9)
  assert.deepEqual(plain(K.fitSeconds([2.5, 2.5], 5)).reduce((a, b) => a + b), 5)
  assert.deepEqual(plain(K.fitSeconds([10, 5], 6)), [4, 2])
})

test('光と色は、台本の時間や場所に合わせる', () => {
  const look = (t, o) => plain(simple(t, o).look)
  assert.deepEqual(look('夕焼けの海が画面いっぱいに広がる').lighting, ['golden hour'])
  assert.deepEqual(look('ネオンの街を歩く').lighting, ['neon', 'rim light'])
  assert.deepEqual(look('夜の部屋で机に向かう').lighting, ['practical light'])
  assert.deepEqual(look('窓辺で本を読む').lighting, ['soft window light'])
  assert.deepEqual(look('歩く', { place: '夕方の商店街' }).lighting, ['golden hour'])
  assert.ok(!look('歩く').lighting.includes('neon'))
  assert.deepEqual(look('坂を下りる\n海が画面いっぱいに広がる').endSize, 'wide shot')
})

test('夜のライブ会場はネオン。かぎかっこだけの行は、前の行の人が話す', () => {
  assert.deepEqual(plain(simple('夜のライブ会場に立つ').look).lighting, ['neon', 'rim light'])
  assert.equal(parse('配達員がお辞儀をする\n「また来ます」')[0].said[0].speaker, '配達員')
  assert.equal(parse('風が吹く\n「寒いね」')[0].said[0].speaker, '')
})

test('光の読み違いをしない（似た言葉）・途中で時間が変わる台本は決めつけない', () => {
  const l = (t) => plain(simple(t).look.lighting)[0] || ''
  for (const [t, v] of [['人のぬくもり', 'natural light'], ['ライブラリで本を探す', 'natural light'], ['炎天下を歩く', 'natural light'], ['夜が明ける海', 'golden hour'],
    ['夏の夕方の坂道', 'golden hour'], ['夏の夜の神社', 'practical light'], ['夏祭りの花火を見上げる', 'firelight'], ['夜空に花火が上がる', 'moonlight'], ['雨の日のカフェ', 'overcast diffused light'],
    ['晴れ着の少女', 'natural light'], ['朝顔に水をやる', 'natural light'], ['夜行バスに乗る', 'practical light']]) assert.equal(l(t), v, t)
  const s = simple('昼の教室で窓の外を見る\n夕焼けの帰り道を歩く\n夜の部屋でギターを弾く')
  assert.equal(s.look.lighting.length, 0)
  assert.ok(!s.guards.locks.some((x) => /色味/.test(x)))
  assert.ok(!/光は|undefined/.test(K.Builder.build(s)))
  assert.deepEqual(ids(s, 'error'), [])
})

test('身近な頼み方・ばらばらな書き方でも、空や壊れた文にならない', () => {
  for (const t of ['結婚式で流す感動的な映像', '運動会で走る子どもたち', '雨の日のカフェ', '「君の名は。」みたいな空', 'ホラーっぽい不気味な廊下', '1. 朝の駅\n2. 電車が来る', '・海\n・山\n・空', '①歩く②走る', 'She walks in the rain.', '　　海　　\n\n\n　山', '「', '」」', '。。。', '少女「おはよう」少年「うん」',
    '最初は静かで、最後に爆発する']) {
    const s = simple(t), x = K.Builder.build(s)
    assert.ok(!/undefined|null|NaN|。。|、、|「」|\{\}/.test(x), t + '\n' + x)
  }
})

test('台本のいろいろな書き方：番号・記号・時間・名前つきのせりふ', () => {
  const texts = (t) => parse(t).map((x) => x.text)
  assert.deepEqual(texts('1. 朝の駅\n2) 電車が来る\n３．扉が開く'), ['朝の駅', '電車が来る', '扉が開く'])
  assert.deepEqual(texts('①歩く②走る'), ['歩く', '走る'])
  assert.deepEqual(texts('・海\n- 山\nカット3：空'), ['海', '山', '空'])
  assert.deepEqual(texts('10:30の駅\n3.5メートルの波\n2人が歩く\n5月の風'), ['10:30の駅', '3.5メートルの波', '2人が歩く', '5月の風'])
  assert.deepEqual(parse('少女「おはよう」少年「うん」'), [{ text: '少女と少年が向かい合って話す', said: [{ text: 'おはよう', speaker: '少女' }, { text: 'うん', speaker: '少年' }] }])
  assert.equal(parse('少女「行こう」')[0].text, '少女が口を開いて話す')
  const s = simple('0-3秒：海を見る\n3〜11秒 坂を下りる\n11-15秒 笑う')
  assert.deepEqual(plain(s.beats.map((b) => [b.sec, b.event])), [[3, '海を見る'], [8, '坂を下りる'], [4, '笑う']])
  assert.equal(K.totalSec(simple('0-5秒 海\n5-10秒 山').beats), 15)
  assert.equal(simple('0-5秒 海を見る\n山が見える').beats[0].event, '0-5秒 海を見る')   // 一部だけなら勝手に外さない
})

test('人が出てこない台本の言葉は、画面の外の声にする', () => {
  const t = K.Builder.build(simple('コーヒーを注ぐ\n湯気が上がる\n「ほっとする時間を。」'))
  assert.match(t, /an off-screen narrator says: \{ほっとする時間を。\}/)
  assert.ok(!/No narration|the character/.test(t))
  assert.match(K.Builder.build(simple('少女が歩く\n「行こう」')), /少女 says[\s\S]*No narration/)
})

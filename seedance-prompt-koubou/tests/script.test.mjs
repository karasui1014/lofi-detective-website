// 台本の読み違い：話す人・断りの行・言わなかった言葉・せりふではないかぎかっこ
import test from 'node:test'
import assert from 'node:assert/strict'
import { K, simple, plain, ids } from './load.mjs'

const said = (s) => plain(s.audio.dialogues).map((d) => `${d.speaker}：${d.text}`)
const read = (t, o = {}) => simple(t, { purpose: 'drama', ...o })
const events = (s) => plain(s.beats).map((b) => b.event)
const moves = (s) => plain(s.beats).map((b) => b.move)
const notes = (t, o = {}) => { const s = K.freshState(); Object.assign(s.simple, { purpose: 'drama', ...o, script: t }); return Array.from(K.applySimple(s).notes).join('\n') }
const NAMES = ['少年', '男の子', '母', '娘', '息子', '店主', '店員', 'ロボット', '騎士', '乗組員', '先生', '医者', '王様', '魔法使い', '猫', 'アナウンサー', 'ヒーロー', 'ユイ', '太郎', '佐藤さん', 'おじいさん', '主人公', '探偵', '運転手', '姫',
  'はると', 'さくら', '花子', '店長', '魔女', '飼い主', '警察官A', 'A', '神様', 'みんな', 'おばあちゃん', 'ライダー']

test('かぎかっこのすぐ前の呼び名が話す。前の行の別の人にも、「居間で母」にもならない', () => {
  for (const n of NAMES) for (const place of ['', '居間で', '夜の部屋で']) for (const [tail, act] of [['', 'が口を開いて話す'], ['と言う', 'が言う'], ['と笑う', 'が笑う'], ['と叫ぶ', 'が叫ぶ']]) {
    const t = `夜の部屋で少年が立っている\n${place}${n}「やっと会えたね」${tail}`, s = read(t)
    assert.deepEqual(said(s), [`${n}：やっと会えたね`], t)
    assert.equal(events(s)[1], place + n + act, t)
    assert.equal(notes(t), '', t)
  }
})
test('いろいろな台本の書き方で、話す人を取り違えない', () => {
  for (const [t, want] of [
    ['居間で母が「ごはんよ」と言う\n娘「いらない」と言う', ['母：ごはんよ', '娘：いらない']],
    ['居間では母が「ごはんよ」と言う', ['母：ごはんよ']],
    ['教室に先生「席について」', ['先生：席について']],
    ['母（怒って）「早くしなさい」', ['母：早くしなさい']],
    ['太郎「行くぞ」花子「うん」', ['太郎：行くぞ', '花子：うん']],
    ['少女が立っている\n突然「危ない！」と叫ぶ', ['少女：危ない！']],
    ['少女が小さな声で「ありがとう」', ['少女：ありがとう']],
    ['店員が言う「お待たせしました」', ['店員：お待たせしました']],
    ['魔女が「さあ」と杖を振る', ['魔女：さあ']],
    ['「おはよう」と母。「うん」と娘', ['母：おはよう', '娘：うん']],
    ['「おはよう」と母が言う', ['母：おはよう']],
    ['少女「ねえ、『またね』って言って」', ['少女：ねえ、『またね』って言って']],
    ['少女の声「助けて」\n少年が走り出す', ['少女の声：助けて']],
    ['ユイ「やあ」\n「元気？」', ['ユイ：やあ', 'ユイ：元気？']],
    ['ナレーション「時を、動かせ」\n時計が回る', ['ナレーション：時を、動かせ']]
  ]) assert.deepEqual(said(read(t)), want, t)
  assert.equal(events(read('少女の声「助けて」\n少年が走り出す'))[0], '少女の声が聞こえる')
  assert.deepEqual(events(read('ナレーション「時を、動かせ」\n時計が回る')), ['時計が回る'], '語りのために、だれかの口を開かせない')
  assert.deepEqual(said(read('麺を持ち上げる\n店主「へい、お待ち！」', { purpose: 'cm', subjectKind: 'product', subjectName: 'ラーメン' })), ['店主：へい、お待ち！'])
})
test('看板・題名・歌・手紙・心の中は、せりふにしない。入れなかったことを知らせる', () => {
  for (const [t, q] of [['看板「営業中」が光る', '営業中'], ['看板：「営業中」', '営業中'], ['歌「夜明け」', '夜明け'], ['題名「春の手紙」', '春の手紙'], ['手紙に「さよなら」と書いてある', 'さよなら'], ['居酒屋「さくら」の前に男が立つ', 'さくら'],
    ['鐘「ゴーン」', 'ゴーン'], ['テロップ「3年後」', '3年後'], ['「ポチ」と呼ばれる犬が走る', 'ポチ'], ['少女が「帰りたい」と思う', '帰りたい'], ['スマホの画面に「着信：母」', '着信：母'], ['少女が日記に「楽しかった」と書く', '楽しかった']]) {
    assert.deepEqual(said(read(t)), [], t)
    assert.match(notes(t), new RegExp('「' + q + '」は、.*せりふ(?:には入れて|として入れて)いません'), t)
  }
})
test('言わなかった言葉はせりふにせず、見える動きに直す', () => {
  for (const [t, ev] of [
    ['彼は「行かないで」と言えなかった', '彼は口を開きかけて、言葉を飲みこむ'], ['少女は「好き」と言おうとしてやめる', '少女は口を開きかけて、言葉を飲みこむ'],
    ['彼女は「ありがとう」と言えずに、改札を抜ける', '彼女は口を開きかけて言葉を飲みこみ、改札を抜ける'], ['少女は「好き」と言いたげに少年を見つめる', '少女は何か伝えたそうに少年を見つめる'],
    ['少年は「ごめん」とは言わない', '少年は口を開きかけて、言葉を飲みこむ'], ['母「ごめんね」と言えない', '母が口を開きかけて、言葉を飲みこむ']
  ]) {
    const s = read(t); assert.deepEqual(said(s), [], t); assert.equal(events(s)[0], ev)
    assert.match(notes(t), /口に出さなかった言葉/); assert.deepEqual([...ids(s, 'error'), ...ids(s, 'warn')], [], t)
  }
  assert.deepEqual(said(read('少年が「あの…」と言いかけて黙る')), ['少年：あの…'], '途中まで声に出している')
})
test('「カメラは動かさない」は、全部のカットを固定にして、カットに数えない', () => {
  for (const c of ['カメラは動かさない。', 'カメラを動かさないで。', 'カメラは固定。', 'カメラ固定で、', '固定カメラで、', '固定カメラで', '固定カメラ。', '定点カメラ。', 'カメラは動かさず、', 'ズームはしない。', 'カメラは寄らない\n', '※カメラは動かさないでください\n', 'カメラは最後まで動かさない\n']) {
    const s = read(c + '老人が暖炉の前で本を閉じる\n火が消える'), t = c.trim()
    assert.deepEqual(events(s), ['老人が暖炉の前で本を閉じる', '火が消える'], t); assert.deepEqual(moves(s), ['locked-off', 'locked-off'], t)
    assert.equal(s.look.startSize, s.look.endSize, '画角の変化も頼まない'); assert.match(notes(c + '老人が座る'), /全部のカットを固定/)
    for (const l of ['mix', 'ja', 'en']) assert.doesNotMatch(K.Builder.build(s, l), /動かさ|dolly|arc |ドリー|回り込み|one camera move|カメラの動きは/, t + l)
  }
  assert.deepEqual(moves(read('少女が歩く\n固定カメラで、少年が座る\n少女が笑う')).map((m) => m === 'locked-off'), [true, true, false], '途中の行に付けたときは、そのカットだけ')
  assert.deepEqual(moves(read('カメラは動かさない\n少女が歩く\nカメラが少女に寄る')), ['locked-off', ''], '台本に書いた動きは残す')
  assert.equal(events(read('0-5秒：少女が歌う\n5-10秒：少女が座る\nカメラは動かさない')).length, 2)
})
test('「〜は出さない」はカットに数えず、言いかえるか、入れていないと知らせる', () => {
  const s = read('朝日が昇る山頂\n雲海がゆっくり流れる\n人は出さない', { subjectKind: 'place', purpose: 'image' })
  assert.deepEqual(events(s), ['朝日が昇る山頂', '雲海がゆっくり流れる'])
  for (const l of ['mix', 'ja', 'en']) assert.doesNotMatch(K.Builder.build(s, l), /出さない|顔|目鼻|same face|facial|hairstyle|人は/, l)
  assert.match(K.Builder.build(s, 'ja'), /画面に映るのは、上に書いたものだけ/); assert.match(K.Builder.build(s, 'en'), /Only what is described above is in the frame/)
  for (const c of ['血は出さない', '車は映さないで', '看板は入れない', '通行人はなし', '武器は描かないでください']) {
    const t = `二人の剣士が竹林で斬り合う。${c}\n片方の刀が折れる`
    assert.deepEqual(events(read(t)), ['二人の剣士が竹林で斬り合う', '片方の刀が折れる'], c); assert.match(notes(t), new RegExp('「' + c + '」は、カットにも文にも入れていません'))
  }
  const q = K.freshState(); q.audio.noSubs = false; q.audio.noBgm = false; q.simple.script = '少女が歌う（字幕なし）\nBGMは入れない'; K.applySimple(q)
  assert.deepEqual(events(q), ['少女が歌う']); assert.equal(q.audio.noSubs, true); assert.equal(q.audio.noBgm, true)
  assert.match(notes('カットは割らない\n少女が走る'), /ひと続き/)
})
test('演技や場面の「〜ない」は、断りとまちがえずに残す', () => {
  for (const t of ['涙は出さない', '彼女は涙を見せない', '店主は暖簾を出さない', 'ロボットは動かない', '少年は何も言わない', '誰もいない教室', '彼は手を出さない']) assert.deepEqual(events(read(t + '\n少女が笑う'))[0], t)
})

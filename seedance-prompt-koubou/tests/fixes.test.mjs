// 公開前の見直しで見つかった不具合が、もう一度起きないようにするテスト（R番号は見直しの番号）
import test from 'node:test'
import assert from 'node:assert/strict'
import { K, pro, ids, simple, plain } from './load.mjs'

const img = (over) => Object.assign(K.newRef('image'), { uses: '顔立ち', notUses: '背景' }, over)
const framesOn = (mode) => {
  const s = pro(); s.mode = 'lv1'
  s.refs = [img(), img(), K.newRef('video')]; s.refs[2].uses = '動き'; s.refs[2].notUses = '音'; s.refs[0].keyAt = 3
  Object.assign(s.frames, { mode, first: s.refs[0].id, last: s.refs[1].id })
  return s
}
const FRAME_WORDS = /first frame|last frame|keyframes|秒の時点の画/

test('最初と最後の絵は、「延長」「編集」「文だけ」に替えたら効かない。戻せばまた使える（R2）', () => {
  for (const mode of ['semantic', 'strict', 'keyframes']) for (const next of ['extend', 'edit', 'lv0']) {
    const s = framesOn(mode), before = K.Builder.build(s) + K.Builder.settings(s)
    s.mode = next
    if (next === 'lv0') s.refs[0].keyAt = ''
    const t = K.Builder.build(s)
    assert.ok(!FRAME_WORDS.test(t), mode + next + t)
    assert.ok(!/first_frame|Frames to Video|最初の絵/.test(K.Builder.settings(s)), mode + next)
    assert.ok(!ids(s).some((x) => x === 'V20' || x === 'V34'), mode + next)
    assert.ok(!/最初の絵|最後の絵|順番に通る/.test(JSON.stringify(K.Explain.sections(s))), mode + next)
    s.mode = 'lv1'; if (next === 'lv0') s.refs[0].keyAt = 3
    assert.equal(K.Builder.build(s) + K.Builder.settings(s), before)
  }
})

test('画面にない欄の時刻では、注意を出さない（R2）', () => {
  const s = framesOn(''); s.refs[0].keyAt = 20
  assert.ok(ids(s).includes('V22'))
  for (const m of ['extend', 'edit']) { s.mode = m; assert.ok(!ids(s).includes('V22'), m) }
})

test('キャラクターが主役のせりふを、画面の外の声にしない（R3）', () => {
  const s = simple('ロボットが丘の上で空を見上げる\n「行こう」', { subjectKind: 'chara' })
  assert.ok(!/narrator/.test(K.Builder.build(s)))
  const p = simple('カップから湯気が立つ\n「ひと息、どうぞ」', { subjectKind: 'product' })
  assert.match(K.Builder.build(p), /narrator/)
  // 主役の種類は、選択肢にあるものだけを見る
  for (const k of K.SUBJECT_KINDS) assert.ok(['person', 'product', 'place', 'chara'].includes(k.v))
})

test('せりふが長さに入りきらないときは知らせる。入るときは言わない（R4）', () => {
  const talk = '少女が振り向く\n「おはよう」\n「いい天気だね」\n「行こうか」\n「うん」\n「待って」'
  const s = simple(talk, { duration: 4 })
  assert.ok(ids(s, 'warn').includes('V37'))
  assert.match(K.Validator.run(s).find((x) => x.id === 'V37').hint, /長さを延ばすか、せりふを減らして/)
  assert.ok(!ids(simple(talk, { duration: 15 })).includes('V37'))
  const long = pro(); long.audio.dialogues = [{ id: 'a', speaker: '', lang: 'Japanese', manner: '', at: 0, text: 'あ'.repeat(100) }]
  assert.ok(ids(long, 'warn').includes('V37'))
  assert.ok(!ids(simple('少女が海を見る\n「行こう」と言う', { duration: 5 })).includes('V37'))
})

test('入る長さなら、せりふの時刻は重ならず、動画の外にも出ない（R4）', () => {
  for (const dur of [4, 5, 8, 10, 15, 30]) for (const n of [1, 2, 3, 4]) {
    const s = simple('少女が振り向く\n' + Array.from({ length: n }, (_, i) => '「はい' + i + '」').join('\n'), { duration: dur })
    const at = s.audio.dialogues.map((d) => d.at)
    assert.equal(new Set(at).size, n, dur + '秒' + n + '個 ' + at); assert.ok(Math.max(...at) < dur)
  }
})

test('費用：長さが分からないときに「約0」と言わない（R5）', () => {
  const s = pro(); s.mode = 'edit'; s.meta.place = 'domoai'; s.refs = [K.newRef('video')]
  assert.equal(K.estimateCosts(s)[0].text, '1秒あたり約35クレジット')
  s.edit.srcSec = '10'; assert.equal(K.estimateCosts(s)[0].text, '約350クレジット')
})

test('費用：動画を渡す作り方かどうかを見分ける（R6）', () => {
  const s = pro(); assert.equal(K.usesVideo(s), false)
  s.mode = 'edit'; assert.equal(K.usesVideo(s), true); s.mode = 'extend'; assert.equal(K.usesVideo(s), true)
  s.mode = 'lv1'; s.refs = [img()]; assert.equal(K.usesVideo(s), false)
  s.refs.push(K.newRef('video')); assert.equal(K.usesVideo(s), true)
  s.refs[1].unused = true; assert.equal(K.usesVideo(s), false)
})

test('自動で足した空の動画は、AIの案を読み込んだら外れる。使うところを書いた動画は残る（R10）', () => {
  const reply = JSON.stringify({ summary: '少女が港を歩く', beats: [{ sec: 5, event: '少女が歩く', move: 'tracking' }] })
  const s = pro(); s.mode = 'edit'; s.ai.duration = 5
  s.refs = [Object.assign(K.newRef('video'), { auto: true, fileName: 'a.mp4' })]
  K.importAiReply(s, reply)
  assert.equal(s.refs.length, 0); assert.equal(s.mode, 'lv0'); assert.ok(!/@Video/.test(K.Builder.build(s)))
  s.refs = [Object.assign(K.newRef('video'), { auto: true, uses: '歩き方' }), K.newRef('image')]
  K.importAiReply(s, reply); assert.equal(s.refs.length, 2)
})

test('せりふだけの行でも、だれが話すかを書く（R14）', () => {
  const s = simple('女の子が坂を下りる\n「行こう」と言う')
  assert.equal(s.beats.map((b) => b.event).join('/').includes('女の子が口を開いて言う'), true)
  assert.equal(s.audio.dialogues[0].speaker, '女の子')
  assert.equal(simple('少女が窓辺に座る\n「行こう」と言う', { duration: 4 }).beats[0].event, '少女が窓辺に座る、口を開いて言う')   // 1カットにまとまるときは、くり返さない
  // 人でない行をはさんでも、前の人を覚えている
  assert.equal(K.parseScript('少年が立つ\n風が吹く\n「さむい」とつぶやく')[2].text, '少年が口を開いてつぶやく')
  // 「小さく言う」「笑う」のように、話し方が付いていても同じ
  assert.equal(K.parseScript('女の子が坂を下りる\n「ただいま」と小さく言う')[1].text, '女の子が小さく言う')
  assert.equal(K.parseScript('女の子が坂を下りる\n「またね」と手を振る')[1].text, '女の子が手を振る')
  assert.equal(K.parseScript('女の子が坂を下りる\n少年が「またね」と笑う')[1].text, '少年が笑う')
  assert.equal(K.parseScript('女の子が立つ\n「おーい」と遠くから声が聞こえる')[1].text, '遠くから声が聞こえる')
  // だれも出てきていなければ、作り話で人を足さない
  assert.equal(K.parseScript('風が吹く\n「さむい」と言う')[1].text, '口を開いて言う')
})

test('全体の説明を「最後は、口を開いて言う」で終わらせない（R14）', () => {
  assert.equal(simple('女の子が坂を下りる\n海が見える\n「行こう」と言う').meta.summary, '女の子が坂を下りる。最後は、海が見える。')
  assert.equal(simple('女の子が坂を下りる\n「行こう」と言う').meta.summary, '女の子が坂を下りる。')
  assert.equal(simple('女の子が坂を下りる\n「ただいま」と小さく言う').meta.summary, '女の子が坂を下りる。')
  assert.ok(simple('「行こう」と言う').meta.summary.length > 3)
})

const check = (text, o = {}) => K.TextCheck.run(text, { model: '2.6', sec: '', ...o })
const found = (text, id, o) => Array.from(check(text, o).issues).find((x) => x.id === id)
const cuts = (text) => Array.from(check(text).segs).map((x) => [x.from, x.to, x.text])

test('点検：1行に続けて書いた時間割を、最後まで読む（R7）', () => {
  assert.deepEqual(cuts('0〜3秒は歩く、3〜5秒は走る、5〜8秒は止まる').map((x) => x.slice(0, 2)), [[0, 3], [3, 5], [5, 8]])
  assert.ok(!found('0〜3秒は歩く、3〜5秒は走る', 'T5'))
  assert.equal(cuts('0〜3秒は歩く、3〜5秒は走る')[1][2], '走る')
  assert.ok(found('0〜3秒は歩く、4〜6秒は走る', 'T1'))
  assert.equal(cuts('0-3s she walks, 3-6s she runs').length, 2)
  // 前の区切りの中の細かい時刻や、長さの話は、区切りにしない
  assert.equal(cuts('0〜5秒：歩く、2〜3秒で立ち止まる').length, 1)
  assert.equal(cuts('0〜5秒：歩く、5〜10秒かけて振り向く').length, 1)
})

test('点検：読み取れない時刻が残っているときは、「短すぎる」と言い切らず、時刻を書き替えない（R7）', () => {
  for (const [t, o] of [['0〜3秒は歩く、次の5秒で走る', {}], ['0〜3秒は歩いて坂を下りながら5〜8秒あたり走る', {}], ['0〜5秒：歩く。次の5秒で走る', { sec: '10' }]]) {
    const x = found(t, 'T5', o)
    assert.match(x.msg, /読み取れませんでした/, t); assert.equal(x.level, 'warn'); assert.equal(x.fixes.length, 0)
  }
  assert.match(found('0〜3秒：歩く', 'T5').msg, /いちばん短くても/)
})

test('点検：「BGMなし」と「BGMを流す」の食い違いに気づく（R8）', () => {
  for (const t of ['BGMを流す。BGMなし。', '静かな音楽を入れる。BGMなし。', 'ピアノの曲をつける。BGMなし。', 'No BGM. Add upbeat music.', 'No BGM. Play soft background music.', 'BGMをかける\nBGMなし'])
    assert.ok(found('0-5s: 歩く\n\n' + t, 'T11'), t)
  for (const t of ['BGMを流さない。', 'BGMなし。曲はあとで入れる。', 'BGMなし。あとから曲を入れます。', 'BGMなし。少女が音楽を流す。', 'No BGM. Do not add any music.', 'No BGM. Never play background music.', 'No BGM. Use the music box as a prop.', 'BGMなし。音楽を入れず、足音だけにする。'])
    assert.ok(!found('0-5s: 歩く\n\n' + t, 'T11'), t)
})

test('点検：同じ時刻を2回書いていたら知らせる。映像と音の別の時間割は、そのまま認める（R9）', () => {
  assert.match(found('0-5s: 歩く\n0-5s: 走る', 'T2').msg, /同じ時刻（0〜5秒）が、2回/)
  assert.ok(found('0-5s: 歩く\n5-10s: 走る\n5-10s: 座る', 'T2'))
  for (const t of ['0-5s: 歩く\n5-10s: 走る\n0-5s: 足音\n5-10s: 波', '[映像]\n0-5s: 歩く\n[音]\n0-5s: 足音', '0-5s: 歩く\n0-5s: 音は足音だけ'])
    assert.ok(!found(t, 'T2'), t)
})

test('「引き寄せる」はカメラの動きではない（R12）', () => {
  for (const t of ['スマホの画面を引き寄せる', '画面奥から駆け寄る', '画面左の引き出しを開ける', 'カメラが見守る中、抱き寄せる']) assert.equal(K.cameraMoves(t, '').moves.length, 0, t)
  assert.equal(K.cameraMoves('カメラが寄って、カメラが引く', '').sure, true)
  assert.equal(K.cameraMoves('The camera pulls back, then orbits her', '').sure, true)
  assert.equal(K.cameraMoves('slow push-in', '').moves[0].move, 'in'); assert.equal(K.cameraMoves('whip pan to the door', '').moves[0].move, 'pan')
})

test('話していない場面・地名・決まり文句で、注意を出さない（R15）', () => {
  for (const t of ['会話のない食卓に湯気が立つ', '会話もなく歩く', '言い争う声が隣の部屋から聞こえる', '遠くで話し声が響く']) assert.equal(K.mentionsSpeech(t), false, t)
  for (const t of ['二人が会話する', '二人が言い争う', '友だちと話す', '大声で叫ぶ']) assert.equal(K.mentionsSpeech(t), true, t)
  for (const t of ['美しが丘の駅で降りる', 'すごい勢いで雨が降る']) assert.equal(K.vagueWords(t).length, 0, t)
  assert.equal(K.vagueWords('美しい丘、すごい景色').length, 2)
})

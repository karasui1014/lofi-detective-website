import test from 'node:test'
import assert from 'node:assert/strict'
import { K, ids, pro } from './load.mjs'

const hit = (t) => K.cameraMoves(t, '').moves.length

test('ふつうの日本語・英語を、カメラの動きと読み違えない', () => {
  for (const t of ['カフェの窓辺で少女がパンを食べる', '右手でパンを食べる', '焼きたてのパン', 'おばあさんに寄り添う', '引き出しを開ける',
    'A girl in Japan searches the market', 'パンダが転がる', '手持ち花火をする', 'フライパンを振る', 'シャンパンを注ぐ', 'カーテンを引く',
    '友だちが駆け寄る', '潮が引いていく', '椅子を引いて座る', 'she tilts her head', 'a frying pan on the stove', 'a red truck passes', 'Zoom会議をする',
    '港のクレーンが動く', 'クレーン車が止まる', 'カメラを首から下げた少年', 'カメラを構える', 'カメラ目線で笑う', 'カメラマンが近づく', '猫がカメラに近づく',
    'フライパンで焼く', 'パンケーキにシロップをかける', 'パンツのポケット', 'スパンコールが光る', '犬が後を追う', '波が引く', 'オーケストラのティンパニ',
    '俯瞰で街を見せる', '空を見上げる', 'ピントの合った目', '左手にパンを持つ', '電車がホームに寄る'])
    assert.equal(hit(t), 0, t)
})

test('カメラの動きは見つける', () => {
  for (const t of ['カメラが右へパンする', 'ゆっくりパンして夜景を見せる', 'カメラが顔に寄る', 'カメラが一周しながらズームする', '少女に回り込む', 'the camera pans left',
    'dolly in on her face', 'カメラがゆっくり引いていく', '街を空撮で見せる', 'ズームインで瞳を見せる', 'ティルトアップで空へ', 'カメラが少女を追う', 'ドリーアウト', '視点が上昇する'])
    assert.ok(hit(t) >= 1, t)
})

test('2つ目の動き：はっきりしていればエラー、人の動きかもしれなければ注意、同じ動きなら何も言わない', () => {
  const run = (event, move) => { const s = pro([event]); s.beats[0].move = move; return s }
  assert.ok(ids(run('カメラが右へパンする', 'dolly in'), 'error').includes('V2'))
  assert.ok(!ids(run('男が背後に回り込む', 'dolly in'), 'error').includes('V2'))
  assert.ok(ids(run('男が背後に回り込む', 'dolly in'), 'warn').includes('V2'))
  assert.ok(!ids(run('カメラが顔に寄る', 'dolly in')).includes('V2'))
  assert.ok(!ids(run('女の子がパンを食べる', 'dolly in')).includes('V2'))
  assert.ok(!ids(run('カメラが顔に寄る', 'locked-off')).includes('V2'))
})

test('言い方の試験集（phrases.md A・B）と、似た言葉で止めない', () => {
  // このツールは音楽のジャンルを読まない。どれを書いても、間違った点検（V2・V9・V19・V27）が出ないこと
  for (const w of ['スラップベース', 'ハンドクラップをする', 'クラップ', 'トラップビート', 'ラッパを吹く', 'バロックの広間', 'ブロックを積む', 'アンロック', 'ロックダウン', 'テクノロジー',
    'ファンのための曲', 'ブルーの空', 'ブルーライト', '夜行バスが走る', 'バス停に立つ', 'データベース', 'ベースボール', 'ベースキャンプ', 'ドラム缶', 'ポップコーンを食べる',
    'メタルフレームの眼鏡', 'ソウルメイト', 'タイヤがパンクする', 'エモい夕焼け', '寂しい背中', 'さびしい', 'サビしい部屋', '彼女に贈る花', '少女漫画みたいな部屋', '男女が並んで座る']) {
    const got = ids(pro([w + '。女の子が目を細める']))
    for (const bad of ['V2', 'V9', 'V19', 'V27']) assert.ok(!got.includes(bad), w + ' → ' + bad)
  }
})

test('曖昧な言葉：評価の言葉だけを拾う', () => {
  const v = (t) => Array.from(K.vagueWords(t), (x) => x.l)
  assert.deepEqual(v('美しい夕焼け'), ['美しい'])
  assert.deepEqual(v('最高気温の札が立つ'), [])
  assert.deepEqual(v('皿をきれいに並べる'), [])
  assert.deepEqual(v('最高峰の雪'), [])
  assert.deepEqual(v('かっこいいギター'), ['かっこいい'])
  assert.equal(v('最高の夜')[0], '最高')
})

test('せりふが要る場面と、そうでない言葉', () => {
  for (const t of ['少女が友だちに話しかける', '「さよなら」と叫ぶ', '何か言う', 'she whispers']) assert.ok(K.mentionsSpeech(t), t)
  for (const t of ['電話が鳴る', '昔話の本を開く', '鐘が朝を告げる', '開始を告げる光', '電話して歩く', '答えのない空']) assert.ok(!K.mentionsSpeech(t), t)
})

test('歌うカット', () => {
  for (const t of ['少女がステージで歌う', '歌いながら歩く', '口ずさむ', 'リップシンク', 'she sings']) assert.ok(K.mentionsSinging(t), t)
  for (const t of ['歌詞カードを見る', '歌舞伎の舞台', 'a single tree', '歌わない', '歌手のポスター', 'using a pen']) assert.ok(!K.mentionsSinging(t), t)
})

test('気持ちの言葉・動作の数', () => {
  assert.ok(K.onlyAbstractEmotion('少女は悲しい'))
  assert.ok(!K.onlyAbstractEmotion('少女は悲しくて、肩を落とす'))
  assert.ok(!K.onlyAbstractEmotion('大切な手帳'))
  assert.equal(K.actionsIn('気持ちよさそうな顔立ちの少女').length, 0)
  assert.ok(K.actionsIn('走って、立ち上がって、振り向いて、笑う').length >= 4)
})

test('古い端末で読めない正規表現（後読み）を使っていない', async () => {
  const { read } = await import('./load.mjs')
  for (const f of ['data.js', 'words.js', 'core.js', 'store.js', 'builder.js', 'validator.js', 'ai.js', 'app.js']) assert.ok(!/\(\?<[=!]/.test(read(f)), f)
})

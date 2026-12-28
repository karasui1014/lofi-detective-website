// 時刻データの読み込みと、歌詞を書き換えたときの行の対応
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const T = createRequire(import.meta.url)('../timing.js')
const suno = { audio_id: 'x', status: 'complete', words: [
  { word: '[Verse]\n夜', start_s: 10, end_s: 10.2, success: true }, { word: 'の街', start_s: 10.2, end_s: 10.8, success: true },
  { word: '\n君', start_s: 14, end_s: 14.3, success: true }, { word: 'を探す', start_s: 14.3, end_s: 15, success: true },
  { word: '\n\n[Chorus]\nHello ', start_s: 20, end_s: 20.4, success: true }, { word: 'world', start_s: 20.4, end_s: 21, success: true }] }
const pairs = r => r.lines.filter(l => l.text).map(l => [l.text, +l.start.toFixed(2)])

test('Suno の語ごとの JSON：語の中のタグと改行を分け、行の頭の時刻を取る', () => {
  const r = T.parseTimed(JSON.stringify(suno)); assert.equal(r.unit, 'word'); assert.deepEqual(pairs(r), [['夜の街', 10], ['君を探す', 14], ['Hello world', 20]])
  assert.equal(T.timedToLyrics(r).text, '[Verse]\n夜の街\n君を探す\n\n[Chorus]\nHello world')
})
test('AI の返事ごと（説明文や ``` つき）貼っても読める', () => { assert.equal(T.parseTimed('取れました。\n```json\n' + JSON.stringify(suno, null, 1) + '\n```\n以上です').count, 3) })
test('形のちがう JSON：start/end・ミリ秒・配列・入れ子', () => {
  assert.deepEqual(pairs(T.parseTimed(JSON.stringify({ segments: [{ start: 1, end: 3, text: 'こんにちは' }, { start: 4, end: 6, text: 'さようなら' }] }))), [['こんにちは', 1], ['さようなら', 4]])
  assert.deepEqual(pairs(T.parseTimed(JSON.stringify([{ text: 'あいうえおかきくけ', start_ms: 12000, end_ms: 13000 }, { text: 'さしすせそたちつてと', start_ms: 14000, end_ms: 15000 }]))), [['あいうえおかきくけ', 12], ['さしすせそたちつてと', 14]])
  assert.deepEqual(pairs(T.parseTimed(JSON.stringify({ lines: [{ words: [{ word: 'I ', start: 1, end: 1.2 }, { word: 'go', start: 1.2, end: 2 }] }, { words: [{ word: 'home', start: 3, end: 4 }] }] }))), [['I go', 1], ['home', 3]])
})
test('LRC：くり返しの時刻・offset・拡張形式（語ごと）', () => {
  assert.deepEqual(pairs(T.parseTimed('[ti:曲]\n[offset:+500]\n[00:12.50]夜の街\n[00:16.2][01:16.2]くり返し')), [['夜の街', 12], ['くり返し', 15.7], ['くり返し', 75.7]])
  const e = T.parseTimed('[00:12.50]<00:12.50>夜<00:12.90>の<00:13.10>街\n[00:16.20]<00:16.20>Hello <00:16.60>world'); assert.equal(e.unit, 'word'); assert.deepEqual(pairs(e), [['夜の街', 12.5], ['Hello world', 16.2]])
})
test('SRT・VTT：2行の字幕は / に、飾りのタグは外す', () => {
  assert.deepEqual(pairs(T.parseTimed('1\r\n00:00:12,500 --> 00:00:15,000\r\n夜の街を\r\n歩いて\r\n\r\n2\r\n00:01:16,200 --> 00:01:18,000\r\n<i>くり返し</i>\r\n')), [['夜の街を/歩いて', 12.5], ['くり返し', 76.2]])
  assert.deepEqual(pairs(T.parseTimed('WEBVTT\n\nNOTE x\n\n00:12.500 --> 00:15.000 align:start\n夜の<00:13.000><c>街</c>\n\n00:16.000 --> 00:18.000\nつぎ')), [['夜の街', 12.5], ['つぎ', 16]])
})
test('ふつうの歌詞は時刻データとまちがえない／こわれたデータは理由を言う', () => {
  for (const s of ['夜の街を歩く\n君を探す', '12:30に駅で待つ\n[Verse]\n会えない', '[サビ]\n走れ\n(走れ)', '']) assert.equal(T.parseTimed(s), null)
  assert.match(T.parseTimed('{"words":[{"word":"夜","start_s":1').error, /途中/); assert.match(T.parseTimed('{"a":1}').error, /見つかりません/)
  assert.match(T.parseTimed('{"status":"processing","words":[]}').error, /終わっていない/)
})
test('手元の歌詞に時刻だけ借りる：表記がちがっても当て、データにない行は要確認', () => {
  const r = T.matchTimed(['夜の町', '', '君をさがす', '歌っていない行', 'ハロー ワールド'], T.parseTimed(JSON.stringify(suno)), 30)
  assert.equal(r.lines[0].t, 10); assert.equal(r.lines[1], null); assert.equal(r.lines[2].t, 14); assert.equal(r.lines[3].conf, 'check'); assert.ok(r.matched >= 2)
  assert.equal(T.matchTimed(['ぜんぜんちがう', 'べつの曲です'], T.parseTimed(JSON.stringify(suno)), 30).matched, 0)
})

test('lyrics.json（行の文字＋1文字ごとの時刻）：英語のつづりが割れず、区切りと終わりも残る', () => {
  const row = (text, start, end, section) => ({ start, end, text, section, chars: [...text].map((c, i) => ({ c, t: +(start + i * 0.1).toFixed(2) })) }), d = JSON.stringify({ lines: [row('夜の街を', 10, 11, 'Verse'), row('Hold on tight', 16, 18, 'サビ'), row('We are young', 22, 24, 'サビ')] }), r = T.parseTimed(d), o = T.timedToLyrics(r)
  assert.equal(o.text, '[Verse]\n夜の街を\n\n[サビ]\nHold on tight\nWe are young'); assert.deepEqual(o.lines.filter(Boolean).map(l => [l.t, l.tEnd, l.endSure]), [[10, 11, true], [16, 18, true], [22, 24, true]]); assert.equal(o.lines[4].ct.length, 13)
  const m = T.matchTimed(['夜の街を', 'Hold on tight', 'We are young'], r, 60).lines; assert.deepEqual(m.map(l => [l.t, l.conf]), [[10, 'ok'], [16, 'ok'], [22, 'ok']])
})
test('終わりの時刻がない行ごとの JSON：短い行がまじっても1行につながらない', () => {
  const rows = [[12.5, '夜明けの色を覚えてる'], [16.2, '駅のホームに残した声'], [20, 'きみの手'], [22, '走れ'], [24, 'もう一度'], [26, 'さあ']], r = T.parseTimed(JSON.stringify(rows.map(([time, text]) => ({ time, text }))))
  assert.deepEqual(pairs(r), rows.map(([t, x]) => [x, t])); assert.equal(r.unit, 'line'); assert.ok(r.lines.every(l => l.endSure === false), '終わりは分かっていない')
  assert.deepEqual(pairs(T.parseTimed(JSON.stringify([{ startTimeMs: '10000', words: '夜の街を' }, { startTimeMs: '15500', words: '君を探す' }]))), [['夜の街を', 10], ['君を探す', 15.5]])
})
test('語ごとの JSON で切れ目がないときは、1行になったと伝えられる', () => {
  const w = [...'夜の街を歩いて君を探してる'].map((c, i) => ({ text: c, start: 10 + i * 0.3, end: 10.3 + i * 0.3 })), r = T.parseTimed(JSON.stringify(w)); assert.equal(r.count, 1); assert.equal(r.joined, true); assert.equal(r.guessed, false)
  assert.equal(T.parseTimed(JSON.stringify('Hold on tight'.split(' ').map((x, i) => ({ word: x, start: i, end: i + 0.8 })))).lines[0].text, 'Hold on tight')
})
test('YouTube の自動字幕の VTT：先頭の行の時刻が正しく、同じ文が2回入らない', () => {
  const v = 'WEBVTT\nKind: captions\n\n00:00:01.000 --> 00:00:03.000 align:start\n\n夜の<00:00:01.500><c>街を</c>\n\n00:00:03.000 --> 00:00:03.010 align:start\n夜の街を\n \n\n00:00:03.010 --> 00:00:05.000 align:start\n夜の街を\n夜の<00:00:03.500><c>街を</c>\n\n00:00:05.000 --> 00:00:05.010\n夜の街を\n \n\n00:00:05.010 --> 00:00:07.000\n夜の街を\n君を<00:00:05.500><c>探す</c>\n'
  assert.deepEqual(pairs(T.parseTimed(v)), [['夜の街を', 1], ['夜の街を', 3.01], ['君を探す', 5.01]])   // 2回目の「夜の街を」は、本当にもう一度歌っている行
})
test('ふつうの字幕で同じ歌詞が続くときは、まとめない。空の字幕に次の番号を入れない', () => {
  const c = (n, a, b, x) => `${n}\n00:00:0${a},000 --> 00:00:0${b},000\n${x}\n\n`
  assert.deepEqual(pairs(T.parseTimed(c(1, 1, 3, '走れ') + c(2, 3, 5, '走れ') + c(3, 5, 7, '走れ'))), [['走れ', 1], ['走れ', 3], ['走れ', 5]]); assert.deepEqual(pairs(T.parseTimed('1\n00:00:01,000 --> 00:00:03,000\n\n' + c(2, 3, 5, '走れ') + c(3, 5, 7, '星'))), [['走れ', 3], ['星', 5]])
})
test('SRT の終わりは「画面から消える時刻」として持つ。1枚を2行に分けたら、前の行の終わりは推定', () => {
  const s = '1\n00:00:10,000 --> 00:00:16,000\n夜の街を歩いて君を探してる\n\n2\n00:00:18,000 --> 00:00:20,000\n走れ走れ\n', m = T.matchTimed(['夜の街を歩いて', '君を探してる', '走れ走れ'], T.parseTimed(s), 60).lines
  assert.deepEqual(m.map(l => !!l.cueEnd), [false, true, true]); assert.equal(m[1].tEnd, 16); assert.equal(m[2].tEnd, 20); assert.ok(T.timedToLyrics(T.parseTimed(s)).lines.every(l => l.cueEnd))
})
test('記号だけの行にも、前後から時刻を入れる', () => { const r = T.fillMissing(['夜の街', '♪♪♪', '君を探す'], [5, null, 15], 30); assert.ok(r[1].t > 5 && r[1].t < 15); assert.match(r[1].why, /記号/) })

const M = (a, b) => T.matchLines(a.split('|'), b.split('|'))
test('行を足す・消す・直す：ほかの行の時刻がずれない', () => {
  assert.deepEqual(M('a行|b行|c行', 'a行|新しい|b行|c行'), [0, -1, 1, 2]); assert.deepEqual(M('a行|b行|c行', 'a行|c行'), [0, 2])
  assert.deepEqual(M('夜の街を歩く|君を探す', '夜の街を歩いた|君を探す'), [0, 1])
})
test('くり返しのサビがあっても、順番どおりに対応を取る', () => {
  assert.deepEqual(M('サビ|A|サビ|B|サビ', 'サビ|A|サビ|B|追加|サビ'), [0, 1, 2, 3, -1, 4]); assert.deepEqual(M('サビ|A|サビ|B', 'サビ|A|B'), [0, 1, 3])
})
test('並べ替えた行を「書き直した行」と取り違えない', () => { const m = M('夜の街|君を探す|走れ|星が見える', '星が見える|君を探す|走れ|夜の街'); ['星が見える', '君を探す', '走れ', '夜の街'].forEach((t, i) => assert.ok(m[i] < 0 || ['夜の街', '君を探す', '走れ', '星が見える'][m[i]] === t)) })
test('別の曲に替えたら、前の時刻は渡さない', () => { assert.deepEqual(M('夜の街を歩く|君を探す|朝が来る', 'まったく別の歌|ちがう言葉です|これは三行目'), [-1, -1, -1]) })

test('[Verse] などのタグは字幕にしない', () => {
  for (const s of ['[Verse]', '[サビ]', '【間奏】', '[Guitar Solo: 8 bars]']) { const r = T.splitTag(s); assert.equal(r.text, '', s); assert.ok(r.tag, s) }
  assert.equal(T.splitTag('夜の街を歩く').text, '夜の街を歩く'); assert.equal(T.splitTag('(走れ)').text, '(走れ)')
})
test('時刻のない行だけを、前後から推定して埋める', () => {
  const r = T.fillMissing(['あ', 'いいい', '', 'う', 'え'], [1, null, null, null, 10], 20); assert.equal(r[2], null); assert.ok(r[1].t > 1 && r[1].t < r[3].t && r[3].t < 10); assert.equal(T.fillMissing(['あ'], [null], 20), null)
})
test('自分で決めた行は、自動の時刻合わせで動かさない', async () => {
  const r = await T.autoAlign(['夜の街', '君を探す'], { duration: 20, locked: { 0: 3.21 }, env: new Float32Array(2000), onsets: [], listen: async () => ({ chunks: [...'君を探す'].map((c, i) => ({ text: c, timestamp: [9 + i * 0.2, 9.2 + i * 0.2] })), wordLevel: true }) })
  assert.equal(r.lines[0].t, 3.21); assert.ok(r.lines[0].locked); assert.ok(Math.abs(r.lines[1].t - 9) < 0.5)
})
test('何も聞き取れない曲は「うまく合わなかった」と答える', async () => {
  const r = await T.autoAlign(['夜の街', '君を探す', '朝が来る'], { duration: 30, env: new Float32Array(3000), onsets: [], listen: async () => ({ chunks: [], wordLevel: true }) })
  assert.equal(r.verdict, 'bad'); assert.equal(r.heard, 0); assert.ok(r.lines.every(l => l.conf === 'check'))
})

test('画面：CSP・注意書き・制作者証明・部品の番号がそろっている', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.equal((h.match(/<h1[\s>]/g) || []).length, 1); assert.ok(h.includes('※第三者への無断譲渡・公開はNGです')); assert.ok(h.includes('karasui1014'))
  const v = [...h.matchAll(/timing\.js\?v=(\d+)/g)].map(m => m[1]); assert.equal(v.length, 2); assert.equal(v[0], v[1])   // 画面と AI 側で同じ版を使う
  assert.ok(h.includes('build' + v[0])); assert.match(h, /connect-src[^;"]*/); assert.ok(!/localStorage\.setItem\('(?!lyricTelop)/.test(h))
})

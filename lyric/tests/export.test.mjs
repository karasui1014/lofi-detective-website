// 渡し先ごとのファイルの形を確かめる。  node --test lyric/tests/export.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url), X = require('../export.js'), T = require('../timing.js')
const cue = (text, start, end, o = {}) => ({ text, start, end, singEnd: o.singEnd ?? end, section: null, part: false, ct: null, ...o })
const A = [cue('夜の街を/歩いて', 12.5, 15, { section: 'Verse' }), cue('君を探してる', 15, 18.2), cue('サビの言葉', 30, 33, { section: 'Chorus', part: true })]

test('時刻は先に丸める：1000ミリ秒や60秒を書かない', () => {
  assert.equal(X.srtTime(1.9996), '00:00:02,000'); assert.equal(X.vttTime(59.9999), '00:01:00.000'); assert.equal(X.lrcTime(59.996), '01:00.00'); assert.equal(X.assTime(3599.999), '1:00:00.00'); assert.equal(X.srtTime(-3), '00:00:00,000')
})
test('SRT・VTT：/ は改行になり、VTT では記号を化けさせない', () => {
  assert.equal(X.srt(A).split('\r\n').slice(0, 4).join('|'), '1|00:00:12,500 --> 00:00:15,000|夜の街を|歩いて')
  assert.match(X.vtt([cue('A & B <3', 1, 2)]), /^WEBVTT\n\n00:00:01\.000 --> 00:00:02\.000\nA &amp; B &lt;3\n/)
})
test('重なった行・逆さまの行も、終わりが始まりより前にならない', () => {
  const t = X.tidy([cue('あ', 5, 9), cue('い', 7, 6), cue('  ', 8, 9)]); assert.equal(t.length, 2); assert.equal(t[0].end, 7); assert.ok(t[1].end > t[1].start)
})
test('LRC：間奏の前には空の行を置く。自分のツールで読み直すと同じ時刻にもどる', () => {
  const s = X.lrc(A, { title: '曲[1]' }); assert.match(s, /^\[ti:曲 1\]\n\[00:12\.50\]夜の街を 歩いて\n\[00:15\.00\]君を探してる\n\[00:18\.20\]\n/)
  const r = T.parseTimed(s), l = r.lines.filter(x => x.text); assert.deepEqual(l.map(x => x.start), [12.5, 15, 30])
})
test('LRC：1文字ごとの時刻は、分かっている行にだけ入る', () => {
  const s = X.lrc([cue('ab cd', 1, 3, { ct: [1, 1.1, 1.5, 1.6, 1.8] }), cue('時刻なし', 3, 5)], { words: true }); assert.match(s, /\[00:01\.00\]<00:01\.00>ab <00:01\.60>cd\n\[00:03\.00\]時刻なし/)
})
test('JIZURA：/ を残し、4秒以上あく所に [間奏]、区切りの前に空行', () => {
  assert.equal(X.jizura(A, { duration: 40 }), '[00:00.00][間奏]\n[00:12.50]夜の街を/歩いて\n[00:15.00]君を探してる\n[00:18.50][間奏]\n\n[00:30.00]サビの言葉\n[00:33.30][間奏]\n')
})
test('lyrics.json：chars をつなぐと text と同じ、時刻は前にもどらない', () => {
  const k = JSON.parse(X.kit([cue('夜の/街', 1, 3, { section: 'Verse', ct: [1, 1.3, 1.5, 1.4] }), cue('次', 4, 5)])).lines
  assert.equal(k[0].text, '夜の 街'); assert.equal(k[0].chars.map(c => c.c).join(''), k[0].text); assert.ok(k[0].chars.every((c, i, a) => !i || c.t >= a[i - 1].t)); assert.equal(k[0].section, 'Verse'); assert.ok(!('chars' in k[1]))
})
test('ASS：色の並び・波かっこ・カラオケの長さの合計', () => {
  assert.equal(X.assColor('#112233'), '&H00332211'); assert.equal(X.assColor('#000000', 1), '&HFF000000'); assert.equal(X.assText('a{b}\\n'), 'a｛b｝＼n')
  const k = X.karaoke(cue('あいう', 10, 12, { singEnd: 11.5, ct: [10.2, 10.6, 11] }), ['あいう']); assert.equal(k, '{\\k20}{\\kf40}あ{\\kf40}い{\\kf50}う')
})
test('ZIP：日本語の名前に UTF-8 の印が付き、CRC が正しい', () => {
  assert.equal(X.crc32(new TextEncoder().encode('123456789')), 0xCBF43926)
  const b = Buffer.concat(X.zip([{ name: 'つかいかた.txt', data: new TextEncoder().encode('あ') }]).map(x => Buffer.from(x))), c = b.indexOf(Buffer.from([0x50, 0x4b, 1, 2]))
  assert.equal(b.readUInt16LE(6), 0x0800); assert.equal(b.readUInt16LE(c + 8), 0x0800); assert.equal(b.subarray(30, 30 + b.readUInt16LE(26)).toString(), 'つかいかた.txt'); assert.equal(b.readUInt32LE(c + 42), 0)
})
test('ファイル名：使えない文字をよけ、空なら決まった名前', () => {
  assert.equal(X.safeName('夜/の:街.mp3'), '夜_の_街'); assert.equal(X.safeName('...'), '歌詞'); assert.ok([...X.safeName('あ'.repeat(99))].length <= 40)
})
test('CSV：かぎ付きの文字でも列がずれない', () => { assert.equal(X.csv([['a"b', 'c,d']]), '\uFEFF"a""b","c,d"') })
test('マスタリングで保存した WAV から作っても、字幕のファイル名は元の曲名になる', () => {
  const need = createRequire(import.meta.url), A = need('../../mastering/advice.js')
  for (const song of ['灯火', '夏の歌 2', 'e1_higher']) assert.equal(X.safeName(A.fileName({ song, styleId: 'clean', placeId: 'youtube', rate: 48000, bit: 24 })), X.safeName(song + '.wav'))
  assert.equal(X.safeName('灯火_mastered_youtube_clean_44.1k_24bit (1).wav'), '灯火'); assert.equal(X.safeName('夏の歌_mastered.wav'), '夏の歌_mastered')
  // 曲名そのものに _mastered が入っていても、曲名は削らない
  for (const song of ['song_mastered', 'a_mastered_youtube', '夜_mastered_v2_mastered']) for (const placeId of ['youtube', 'distro', 'style']) assert.equal(X.safeName(A.fileName({ song, styleId: 'clean', placeId, rate: 44100, bit: 16 })), song)
})

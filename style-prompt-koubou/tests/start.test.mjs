// 選んだものの出し入れ（相談の答え・保存・共有リンク）と、スタイルの見比べ
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { FULL, DB, W, C, WV, sel, read } from './load.mjs'
const require = createRequire(import.meta.url), P = require('../picks-core.js'), Q = require('../compare-core.js')
const SECS = DB.sections.map(s => s.id).concat(W.LAST_CHORUS_ROW.id)
const pick = s => JSON.stringify([s.genres, s.moods, s.singer, s.prod, s.key, s.era, s.dyn, s.extras])

test('答え：取り消すと、入る前とぴったり同じに戻る（相談の全部の答え × 歌詞の提案の全部）', () => {
  const all = [...DB.consult.flatMap(q => q.opts.map(o => o.apply)), ...DB.lyricRules.map(r => r.apply)]
  for (const start of [{}, { genres: ['jpop'], moods: ['dark'], singer: 'male', prod: 'analog', era: '80s', dyn: 'build' }, { genres: ['jpop', 'edm'], moods: ['dark', 'chill', 'epic'] }]) for (const a of all) {
    const s = sel(start), before = pick(s); P.applyAnswer(s, 'k', a); P.removeAnswer(s, 'k'); assert.equal(pick(s), before); assert.deepEqual(s.answers, {})
  }
})
test('答え：自分で選んだものは消えない。入らなかったものは名前で返す', () => {
  const s = sel({ moods: ['uplifting'] }); P.applyAnswer(s, 'a', { moods: ['uplifting', 'hopeful'] }); P.removeAnswer(s, 'a'); assert.deepEqual(s.moods, ['uplifting'])
  const t = sel({ moods: ['dark', 'chill', 'epic'], singer: 'male' }), r = P.applyAnswer(t, 'a', { moods: ['hopeful'], singer: 'female' }, (k, v) => v)
  assert.equal(r.missed.length, 2); assert.equal(r.changed, false); assert.equal(t.singer, 'male')
  const u = sel({}); P.applyAnswer(u, 'a', { era: '80s' }); u.era = '90s'; P.removeAnswer(u, 'a'); assert.equal(u.era, '90s', '答えたあとに自分で選び直したら、そのまま')
})
test('保存データ：壊れていても読める。知らない id と、多すぎる分は入らない', () => {
  for (const bad of [null, 1, 'x', [], { genres: 'jpop' }, { genres: [1, null, {}], sectionFX: [], answers: 3, lyricEdits: 'x', bpm: 'NaN', extras: {} }]) { const s = P.cleanSelection(FULL, bad, SECS); assert.deepEqual(s.genres, []); C.buildParts(FULL, s, {}) }
  const s = P.cleanSelection(FULL, { genres: ['jpop', 'zzz', 'edm', 'jazz'], moods: ['dark', 'dark'], singer: '__proto__', quality: 'rap', bpm: 9999, tempoWord: 'fast', key: 'constructor', free: 'my words', sectionFX: { chorus: ['keyup', 'bad'], foo: ['keyup'] } }, SECS)
  assert.deepEqual([s.genres, s.moods, s.singer, s.quality, s.bpm, s.tempoWord, s.key, s.free], [['jpop', 'edm'], ['dark'], null, 'rap', null, null, 'none', 'my words']); assert.deepEqual(s.sectionFX.chorus, ['keyup']); assert.equal(s.sectionFX.foo, undefined)
})
test('履歴：前の形も読める。壊れていたら、そう伝える', () => {
  assert.deepEqual(P.parseHistory(null), { list: [], broken: false }); assert.equal(P.parseHistory('{こわれた').broken, true); assert.equal(P.parseHistory('{}').broken, true)
  const old = { date: '2026/7/1', prompt: 'a', exclude: '' }; assert.ok(P.readable(old)); assert.ok(!P.readable({ date: 1 })); assert.ok(P.sameItem(old, { ...old })); assert.ok(!P.sameItem(old, { ...old, id: 'x' })); assert.ok(!P.sameItem({ ...old, id: 'y' }, { ...old, id: 'x' }))
})
test('共有リンク：同じ選択に戻る。歌詞・一言・自由に書いた言葉は入らない', () => {
  const excludes = Object.values(WV.PLAIN), full = sel({ genres: ['jrock', 'wafu'], moods: ['energetic'], singer: 'female', quality: 'powerful', bpm: 172, tempoWord: 'veryfast', key: 'amin', meter: '78', groove: 'swing', inst: ['shamisen', 'distg'], prod: 'punchy', era: '90s', dyn: 'explosive', excludeExtra: ['piano', 'SECRET-EX'], free: 'SECRET-FREE', extras: ['SECRET-EXTRA'], sectionNotes: { intro: ['SECRET-NOTE'] }, lyricEdits: { 'chorus|夜の街': { note: 'SECRET' } }, autoFill: false })
  full.sectionFX = { ...full.sectionFX, lastchorus: ['keyup'], verse: ['nodrums'] }
  const url = P.encodeShare(full, { excludes, entries: ['tape-saturation'], version: 'sentence', goal: 'explore' })
  assert.doesNotMatch(url, /SECRET|夜|%E/); assert.ok(url.length < 400)
  const got = P.decodeShare(FULL, url, SECS, { excludes, entries: ['tape-saturation'] })
  for (const k of ['genres', 'moods', 'singer', 'quality', 'bpm', 'key', 'meter', 'groove', 'inst', 'prod', 'era', 'dyn', 'autoFill', 'sectionFX']) assert.deepEqual(got.sel[k], full[k], k)
  assert.deepEqual([got.sel.excludeExtra, got.entries, got.version, got.goal], [['piano'], ['tape-saturation'], 'sentence', 'explore'])
  assert.equal(P.notShared(full, { excludes, lyrics: '夜' }).length, 5)
  for (const bad of ['', '#', '#r=1', '#r=2&g=jpop', '#r=1&g=%E0%A4%A', '#r=1&g=zzz&x=a.b_c', '#r=1&n=<script>', null]) assert.equal(P.decodeShare(FULL, bad, SECS, { excludes }), null, String(bad))
})
test('共有リンク：開いた先のスタイルが、元と同じ文字になる（速さの言葉・相談の英語も）', () => {
  const EXTRAS = Object.keys(W.CONSULT), pickOf = (l, i) => l[i % l.length], tags = s => C.renderTags(C.buildParts(FULL, s, {})), I = C.allInst(FULL)
  for (let i = 0; i < 600; i++) {
    const t = pickOf([null, ...DB.tempoPresets], i), s = sel({ genres: [pickOf(FULL.genres, i).id], moods: [pickOf(DB.moods, i * 3).id], singer: pickOf([{ id: null }, ...DB.singers], i).id, tempoWord: t && t.id, bpm: t ? t.bpm : i % 2 ? 97 : null, inst: [pickOf(I, i * 7).id], prod: pickOf(DB.productions, i).id, era: pickOf(DB.eras, i * 5).id, extras: i % 3 ? [EXTRAS[i % EXTRAS.length]] : [], autoFill: i % 4 > 0 })
    assert.equal(tags(P.decodeShare(FULL, P.encodeShare(s, {}), SECS, {}).sel), tags(s))
  }
  const old = P.decodeShare(FULL, '#r=1&g=jpop&m=melancholic.romantic&s=female&b=128', SECS, {}); assert.deepEqual([old.sel.bpm, old.sel.tempoWord], [128, null], '前のリンクも読める')
})
test('下書き：何も変えていないタブは、保存も削除もしない。別のタブの下書きは消さない', () => {
  const A = { tab: 'A', at: 5 }, go = o => P.draftAction({ before: 'x', now: 'y', empty: false, stored: null, tab: 'B', loadedAt: 0, ...o })
  assert.equal(go({ now: 'x', empty: true, stored: A }), 'none', '空のまま開いていたタブを閉じた'); assert.equal(go({ now: 'x', stored: A }), 'none', '前の続きを開いただけの古いタブを閉じた')
  assert.equal(go({}), 'save'); assert.equal(go({ empty: true, stored: A }), 'none', '空にしても、別のタブの分は残す')
  assert.equal(go({ empty: true, stored: { tab: 'B', at: 9 } }), 'remove'); assert.equal(go({ empty: true, stored: A, loadedAt: 5 }), 'remove', '自分が開いた続きは、空にしたら消す')
})
test('見比べ：同じ・近い・見当たらない・足された', () => {
  const same = 'J-pop, melancholic and uplifting, female vocals, 110 BPM, grand piano'
  assert.equal(Q.compareStyles(same, same).verdict, 'same'); assert.equal(Q.compareStyles(same.toUpperCase(), same.replace(/, /g, '\n')).verdict, 'same'); assert.equal(Q.compareStyles('', same), null)
  const r = Q.compareStyles(same, 'A melancholic J-pop ballad with female vocal and soft grand piano. The tempo sits at 96 BPM. Shimmering pads, sidechained kick'), st = t => r.rows.find(x => x.text === t).state
  assert.equal(st('J-pop'), 'same'); assert.equal(st('grand piano'), 'same'); assert.equal(st('female vocals'), 'near'); assert.equal(st('melancholic and uplifting'), 'near'); assert.deepEqual([st('110 BPM'), r.rows.find(x => x.text === '110 BPM').other], ['changed', '96 BPM'])
  assert.deepEqual(r.added, ['Shimmering pads', 'sidechained kick'])
  assert.equal(Q.compareStyles('rock, guitar', 'ambient pads').verdict, 'other'); assert.equal(Q.compareStyles('trap', 'rap').rows[0].state, 'none', 'trap の中の rap を同じと見ない')
  assert.deepEqual(Q.pieces('[Verse: soft]\nrock, , rock, and jazz.'), ['rock', 'jazz'])
})
test('作り：読み込むファイルは、全部 sw.js の一覧にあり、版の印がそろっている', () => {
  const html = read('index.html'), sw = read('sw.js'), files = [...html.matchAll(/(?:src|href)="([a-z-]+\.(?:js|css))\?v=(\w+)"/g)]
  assert.ok(files.length >= 14); assert.equal(new Set(files.map(m => m[2])).size, 1)
  for (const [, f] of files) assert.ok(sw.includes(`"./${f}"`), f)
  assert.match(html, /style-src 'self';/); assert.doesNotMatch(html, /style=|unsafe-inline/); assert.match(html, /<h1 class="site-title">/); assert.match(html, /※第三者への無断譲渡・公開はNGです/); assert.match(html, /端末内で処理/); assert.match(html, /非公式/)
  // 古い Safari では、正規表現の (?<= ) が1つあるだけで、画面が丸ごと動かなくなる
  for (const f of ['wish-core.js', 'wish-words.js', 'wish-sound.js', 'picks-core.js', 'compare-core.js', 'start.js', 'app.js', 'techniques.js']) assert.doesNotMatch(read(f), /\(\?<[=!]/, f)
})

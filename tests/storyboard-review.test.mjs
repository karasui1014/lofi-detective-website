// 見直しで見つかった問題が、もう起きないことの確かめ。`node --test` で動く（説明は README-storyboard.md）
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { A, B, C, D, E as F, flat, srt, lrc, T_EN, T_JA } from './storyboard-songs.mjs'

const need = createRequire(import.meta.url)
const T = need('../storyboard-timing.js')
const E = need('../storyboard-engine.js')
const S = need('../storyboard-send.js')
const P = need('../storyboard-edit.js')
need('../shared/ai-facts.js')
const FACTS = globalThis.STUDIO_FACTS
const SONGS = { 夏: A, 夜の街: B, 英語まじり: C, 故郷: D, ファンタジー: F }
const board = (lyrics, o = {}, duration = 200, count = 50) => E.design(T.layout({ lyrics, duration, count }).cuts, { style: 'story', request: '', ...o })

// ───────── サビの時刻 ─────────
/** 本当のサビの時間のうちサビになっている割合と、サビでないのにサビになっている秒数 */
function chorusFit(song, lyrics, timed) {
  const L = T.layout({ lyrics, duration: 200, count: 50, timed: timed ? T.readTimed(timed) : null })
  let hit = 0; let all = 0; let extra = 0
  for (let x = 0.05; x < 200; x += 0.1) {
    const real = song.some((p) => p.k === 'c' && x >= p.s && x < p.e)
    const got = L.blocks.find((b) => x >= b.start && x < b.end).kind === 'chorus'
    if (real) { all++; if (got) hit++ } else if (got) extra++
  }
  return { rate: hit / all, extra: extra / 10, L }
}
for (const [name, song] of Object.entries(SONGS)) {
  const bare = song.flatMap((p) => p.lines.map((l) => l.text)).join('\n')
  for (const [how, lyrics, timed, rate, extra] of [
    ['空行だけの歌詞', flat(song), '', 0.7, 10],
    ['空行だけの歌詞＋LRC', flat(song), lrc(song), 0.88, 0.5],
    ['見出しつきの歌詞＋LRC', flat(song, T_EN), lrc(song), 0.88, 0.5],
    ['空行もない歌詞＋LRC', bare, lrc(song), 0.88, 0.5],
    ['空行だけの歌詞＋SRT', flat(song), srt(song), 0.97, 0.5],
  ]) test(`サビの時刻（${name}・${how}）`, () => {
    const r = chorusFit(song, lyrics, timed)
    assert.ok(r.rate >= rate, `サビの時間のうち ${(r.rate * 100).toFixed(0)}%`)
    assert.ok(r.extra <= extra, `サビでないのにサビ ${r.extra}秒`)
    if (timed) assert.ok(Math.abs(r.L.blocks.find((b) => b.kind === 'chorus').start - 44) < 0.1, 'サビの頭が合う')
  })
}

// ───────── 見出しの書き方 ─────────
test('見出し：よくある書き方を、歌詞の1行目にしない', () => {
  const read = (h) => T.readLyrics(h + '\n空を見上げた\n風が吹いた')
  const heads = { chorus: ['■サビ', '◆サビ', '〈サビ〉', '《サビ》', '＜サビ＞', '1番 サビ', 'サビ①', 'サビ（1回目）', 'サビ×2', '# サビ', '**Chorus**', 'ーサビー', '―サビ―', '★ラスサビ★', '▼2番サビ', '[Chorus x2]', '【サビ（くり返し）】'], verse: ['1番Aメロ', '【1番Aメロ】', 'Ａメロ：', '[A]', '１番'], pre: ['1番Bメロ', '【1番Bメロ】', '[B]'] }
  for (const [kind, list] of Object.entries(heads)) for (const h of list) { const r = read(h); assert.ok(r.tagged, h); assert.deepEqual(r.sections.map((s) => [s.kind, s.lines]), [[kind, ['空を見上げた', '風が吹いた']]], h) }
})
test('見出し：歌詞の行を見出しにしない。迷う行は「見出しですか」と聞く', () => {
  for (const h of ['1番星見つけた', 'サビついた鍵', '♪空を飛ぶ', '・ひとつ', '(Oh yeah)', 'Hook me up', 'ーと鳴いた']) { const r = T.readLyrics(h + '\n空を見上げた'); assert.ok(!r.tagged, h); assert.equal(r.sections[0].lines.length, 2, h); assert.equal(r.tips.length, 0, h) }
  for (const h of ['■パート2', '《光れ》', '―君を待つ―']) assert.match(T.readLyrics(h + '\n空を見上げた').tips.join(''), /見出しですか/, h)
})

// ───────── 人からもらった控え ─────────
test('控えの中の HTML が動かない', () => {
  const evil = '<img src=x onerror="window.__hit=1">'
  const layout = T.layout({ lyrics: flat(D, T_JA), duration: 200, count: 20 })
  const options = { style: 'story', request: '', look: 'anime', ratio: '16:9', seed: 0 }
  const saved = JSON.parse(JSON.stringify(P.pack({ input: { lyrics: 'あ', reference: { colors: ['#112233', evil], brightness: 0.4, label: evil } }, board: { ...E.design(layout.cuts, options), layout, options, title: evil, lyrics: '', seconds: 200 }, panels: [] })))
  const back = P.unpack(saved)
  assert.ok(!back.error, back.error)
  assert.deepEqual(back.input.reference.colors, ['#112233'])
  // 画面に出すところで、必ず文字にしている（innerHTML にそのまま入れない）
  const html = readFileSync(new URL('../storyboard.html', import.meta.url), 'utf8')
  assert.match(html, /ref-label">\$\{escapeHtml\(label\)\}/)
})

// ───────── 渡す文 ─────────
test('Suno に渡す文の比率は1つだけ', () => {
  for (const ratio of E.RATIOS) {
    const b = board(flat(A, T_EN), { ratio })
    S.build(b.cuts, { dest: 'suno', ratio }, FACTS).blocks.forEach((x) => {
      const said = new Set([...(x.en + x.ja).matchAll(/\b(\d+(?:\.\d+)?:\d+)\b/g)].map((m) => m[1]).filter((r) => E.RATIOS.includes(r)))
      assert.ok(said.size <= 1, ratio + '：' + [...said])
    })
  }
})

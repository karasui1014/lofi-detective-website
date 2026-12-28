// 時刻合わせの試験：正解の分かっている試験曲を、画面と同じ手順（1回目の聞き取り＋聴き直し）で合わせて、ずれを測る。
// 音は入れていない。AI（Whisper small）が試験曲を聴いて返した言葉と時刻を fixtures/heard.json に記録してある。
// 試験曲は、パソコンの読み上げ声を伸ばして音程を付け、伴奏を重ねたもの。本物の歌声ではない。
// 実行：node --test lyric/tests/*.test.mjs   （表は LYRIC_TABLE=1 を付けると出る）
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const T = createRequire(import.meta.url)('../timing.js')
const songs = JSON.parse(readFileSync(new URL('./fixtures/heard.json', import.meta.url)))

const table = []
for (const s of songs) {
  test(`時刻合わせ：${s.about}`, async () => {
    const env = Float32Array.from(Buffer.from(s.env, 'base64'), v => v / 5), lines = s.lyrics.split('\n').map(x => T.splitTag(x).text)
    let missing = 0
    const heard = (from, to, lang, again) => { const h = again ? s.heard[[from, to, lang, again].join('|')] : s.first; if (!h) missing++; return { chunks: (h || []).map(c => ({ text: c[0], timestamp: [c[1], c[2]] })), wordLevel: true } }
    const r = await T.autoAlign(lines, { duration: s.dur, env, onsets: s.onsets.map(o => ({ t: o[0], s: o[1] })), lead: 0, listen: async (...a) => heard(...a) })
    const rows = r.lines.filter(Boolean); let q = 0; const got = []
    r.lines.forEach((x, i) => { if (!x) return; if (s.truth[q] && s.truth[q][0].replace(/\s/g, '') === lines[i].replace(/\s/g, '')) { got.push([x, s.truth[q][1]]); q++ } else assert.equal(x.conf, 'check', '歌っていない行は要確認にする：' + lines[i]) })
    assert.equal(got.length, s.truth.length)
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i].t > rows[i - 1].t, '行の順番が入れ替わらない')
    const d = got.map(([x, t]) => Math.abs(x.t - t)), avg = d.reduce((a, b) => a + b) / d.length, max = Math.max(...d)
    const wrong = got.filter(([x, t]) => x.conf === 'ok' && Math.abs(x.t - t) > 0.6).length
    table.push({ 曲: s.about, 行: d.length, '平均（秒）': +avg.toFixed(2), '最大（秒）': +max.toFixed(2), 確か: got.filter(g => g[0].conf === 'ok').length, '確かと言って外した行': wrong })
    assert.equal(missing, 0, '記録にない区間を聴こうとした（手順を変えたら fixtures を取り直す）')
    assert.ok(avg <= s.limit[0], `平均のずれ ${avg.toFixed(3)} 秒（上限 ${s.limit[0]}）`)
    assert.ok(max <= s.limit[1], `最大のずれ ${max.toFixed(3)} 秒（上限 ${s.limit[1]}）`)
    assert.ok(wrong <= s.limit[2], '「確か」と言った行が大きくずれている')
  })
}
test('ずれの表', () => { if (process.env.LYRIC_TABLE) console.table(table); assert.ok(songs.length >= 10) })

/* ── 同じサビが何度も出る曲・同じ音のくり返し（見直しで見つかった点） ── */
const W = (t, at, step = 0.2) => [...t].map((c, i) => ({ text: c, timestamp: [at + i * step, at + (i + 1) * step] }))
test('1行の途中で聞き取りが20秒先へ飛んでも、その行を次のサビに置かない', () => {
  const L = ['夜を駆けて', 'まだ間に合うと信じて', '息が切れても', '', '夜を駆けて', 'まだ間に合うと信じて', '息が切れても']
  const r = T.alignLines(L, [...W('夜を駆けて', 10), ...W('まだ間に', 13), ...W('合うと信じて', 34), ...W('息が切れても', 36.5)], { duration: 45, wordLevel: true })
  assert.ok(!(r.lines[1].conf === 'ok' && r.lines[1].tEnd > 20), '1回目の行が、次のサビまでまたがない'); assert.ok(!(r.lines[2].conf === 'ok' && r.lines[2].t > 30), '1回目の3行目を、次のサビの時刻で「確か」としない')
})
test('同じ「ラララ」の行が続く所は、声の出だしに順に置き、「確か」とは言わない', async () => {
  const s = songs.find(x => /ラララ/.test(x.about)); const env = Float32Array.from(Buffer.from(s.env, 'base64'), v => v / 5), lines = s.lyrics.split('\n')
  const r = await T.autoAlign(lines, { duration: s.dur, env, onsets: s.onsets.map(o => ({ t: o[0], s: o[1] })), lead: 0, listen: async (...a) => ({ chunks: (a[3] ? s.heard[a.join('|')] || [] : s.first).map(c => ({ text: c[0], timestamp: [c[1], c[2]] })), wordLevel: true }) })
  lines.forEach((t, i) => { if (!/^ラララ/.test(t)) return; assert.equal(r.lines[i].conf, 'check'); assert.match(r.lines[i].why, /くり返し/); assert.ok(Math.abs(r.lines[i].t - s.truth[i][1]) < 0.3) })
})

/* ── 英語で始まって日本語が続く行（本物の歌で2秒近くおくれていた形） ── */
const words = list => list.map(([text, a, b]) => ({ text, timestamp: [a, b] }))
test('頭の英語がカタカナで書かれても、行の頭は英語の歌い出しにする', () => {
  const r = T.alignLines(['風が吹いた', 'Higher, higher 雲の高さまで'], [...W('風が吹いた', 5), ...words([['ハ', 10, 10.2], ['イ', 10.2, 10.4], ['ヤ', 10.4, 10.7], ['ハ', 11, 11.2], ['イ', 11.2, 11.4], ['ヤ', 11.4, 11.7]]), ...W('雲の高さまで', 12.2)], { duration: 20, wordLevel: true })
  assert.ok(Math.abs(r.lines[1].t - 10) < 0.3, `英語の歌い出し（10秒）に置く：${r.lines[1].t}`)
})
test('歌詞より1回多く「Higher」と歌っていても、最初の1回を行の頭にする', () => {
  const r = T.alignLines(['風が吹いた', 'Higher, higher 雲の高さまで'], [...W('風が吹いた', 5), ...words([[' Higher,', 10, 10.6], [' higher,', 10.7, 11.3], [' higher', 11.4, 12]]), ...W('雲の高さまで', 12.2)], { duration: 20, wordLevel: true })
  assert.ok(Math.abs(r.lines[1].t - 10) < 0.3, `最初の Higher（10秒）に置く：${r.lines[1].t}`)
})
test('頭の英語がまったく聞き取れず、声の手がかりもないときは「確か」と言わない', () => {
  const r = T.alignLines(['風が吹いた', 'Higher, higher 雲の高さまで'], [...W('風が吹いた', 5), ...W('雲の高さまで', 12.2)], { duration: 20, wordLevel: true })
  assert.equal(r.lines[1].conf, 'check')
})

/* ── 英語だけの短い行（大きくずれたまま「確か」と出ていた形） ── */
/** 声のしている区間だけ大きい、作りものの声の強さ */
const voiced = (dur, ...spans) => Float32Array.from({ length: Math.round(dur / T.ENV_HOP) }, (_, i) => spans.some(([a, b]) => i * T.ENV_HOP >= a && i * T.ENV_HOP < b) ? 28 : 8)
test('「Oh」1語が11秒に引きのばされて返っても、声の立ち上がりに置き、「確か」とは言わない', () => {
  const r = T.alignLines(['風が吹いた', 'Oh'], [...W('風が吹いた', 5), ...words([[' Oh', 9, 20]])], { duration: 25, wordLevel: true, env: voiced(25, [5, 6], [10.3, 11.4], [12, 14]) })
  assert.ok(Math.abs(r.lines[1].t - 10.3) < 0.2, `声の頭（10.3秒）に置く：${r.lines[1].t}`); assert.equal(r.lines[1].conf, 'check')
})
test('日本語で聴いた AI が「おー」「いえー」と書いても、「Oh」「Yeah」の行に当たる', () => {
  const r = T.alignLines(['風が吹いた', 'Oh', '空を見てた', 'Yeah', '星が落ちた'], [...W('風が吹いた', 5), ...W('おー', 8), ...W('空を見てた', 9.5), ...W('いえー', 12), ...W('星が落ちた', 14)], { duration: 20, wordLevel: true })
  assert.ok(Math.abs(r.lines[1].t - 8) < 0.3 && Math.abs(r.lines[3].t - 12) < 0.3, r.lines.map(x => x.t).join()); assert.equal(r.lines[1].conf, 'check')
})
test('前の行の終わりと次の行の頭が同じ英語なら、最初の1回は前の行のものにする', () => {
  const r = T.alignLines(['ずっと言えない forever', 'Forever ここにいるから'], [...W('ずっと言えない', 5), ...words([['F', 6.5, 6.8], ['ore', 6.8, 7], ['ver', 7, 7.4], ['F', 8.2, 8.5], ['ore', 8.5, 8.7], ['ver、', 8.7, 9.1]]), ...W('ここにいるから', 9.3)], { duration: 15, wordLevel: true })
  assert.ok(Math.abs(r.lines[1].t - 8.2) < 0.3, `2回目の forever（8.2秒）に置く：${r.lines[1].t}`)
})
test('「影が I love you」の次の「I love you」は、前の行の時刻のまま「確か」と言わない', async () => {
  const heard = [...W('ふたりの影が', 5), ...W('星が落ちた', 11)], en = [[' I', 6.3, 6.5], [' love', 6.5, 6.8], [' you', 6.8, 7.2]]   // 英語で聴き直すと、1回だけ聞こえる
  const r = await T.autoAlign(['ふたりの影が I love you', 'I love you', '星が落ちた'], { duration: 16, env: voiced(16, [5, 7.2], [8.4, 9.7], [11, 12]), onsets: [], listen: async (f, t, l, again) => ({ chunks: !again ? heard : l === 'english' ? words(en.map(([w, x, y]) => [w, x - f, y - f])).filter(c => c.timestamp[0] >= 0) : [], wordLevel: true }) })
  assert.ok(Math.abs(r.lines[1].t - 8.4) < 0.3, `次に声が立ち上がる所（8.4秒）に置く：${r.lines[1].t}`); assert.equal(r.lines[1].conf, 'check')
})
test('英語で聴き直した答えが、前の日本語の行をまだ歌っている間に始まるなら使わない', () => {
  const L = ['給水塔のむこうがわ', 'I love you', '星が落ちた'], base = { duration: 24, wordLevel: true }
  const a = T.alignLines(L, [...W('給水塔のむこうがわ', 8, 0.25), ...W('星が落ちた', 18)], base)
  const r = T.mergeRetry(L, a, { from: 9.2, to: 10.4, lang: 'english', lines: [1], alt: true, again: 2 }, words([[' I', 0, 0.2], [' love', 0.2, 0.5], [' you', 0.5, 1]]), base)
  assert.ok(!(r.lines[1].conf === 'ok' && r.lines[1].t < 10.2), `${r.lines[1].t} ${r.lines[1].conf}`)
})

// 絵コンテツールの確かめ。`node --test` で動く（説明は README-storyboard.md）
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const need = createRequire(import.meta.url)
const T = need('../storyboard-timing.js')
const E = need('../storyboard-engine.js')
const S = need('../storyboard-send.js')
const K = need('../storyboard-sketch.js')
need('../shared/ai-facts.js')
const FACTS = globalThis.STUDIO_FACTS

const STATION = `[Intro]

[Verse 1]
始発を待つホームのベンチ
白い息がほどけていく
ポケットの中の古い切符
行き先だけが滲んでる

[Pre-Chorus]
あの日言えなかった言葉
まだ喉の奥で眠ってる

[Chorus]
夜明けのホームで君を待つよ
錆びた時計が動きだすまで
何度だって手を振るから
次の電車で会いに来て

[Interlude]

[Verse 2]
自販機の灯りがひとつ
缶コーヒーを二本買った

[Chorus]
夜明けのホームで君を待つよ
錆びた時計が動きだすまで
何度だって手を振るから
次の電車で会いに来て

[Bridge]
雪が降る　音が消える
足跡だけが増えていく

[Outro]`
const SUMMER = `[Verse]
アクセル踏み込め真夏のハイウェイ
ラジオのボリューム上げてくれ
サングラス越しの青い海

[Chorus]
飛ばせ飛ばせ太陽の下
笑い声が弾けるロード
俺たちのサマータイム

[Verse 2]
ソーダの泡が跳ね上がる
砂まみれのスニーカー
くだらない話で朝まで`
const SRT = '1\n00:00:14,500 --> 00:00:18,200\n始発を待つホームのベンチ\n\n2\n00:00:18,400 --> 00:00:22,000\n白い息がほどけていく\n\n3\n00:00:44,100 --> 00:00:48,000\n夜明けのホームで君を待つよ\n'
const LRC = '[ar:karasui]\n[ti:夜明けのホーム]\n[offset:0]\n[00:14.50]始発を待つホームのベンチ\n[00:18.40]白い息がほどけていく\n[00:44.10]夜明けのホームで君を待つよ\n'

const make = (lyrics, duration, count, o = {}, more = {}) => {
  const L = T.layout({ lyrics, duration, count, ...more })
  return { L, B: E.design(L.cuts, { style: 'story', request: '', ...o }) }
}
const spans = (cuts, duration) => {
  assert.equal(cuts[0].start, 0)
  assert.ok(Math.abs(cuts.at(-1).end - duration) < 0.06, `最後まで届く ${cuts.at(-1).end}`)
  cuts.forEach((c, i) => { assert.ok(c.end > c.start, `長さがある ${i}`); if (i) assert.ok(Math.abs(cuts[i - 1].end - c.start) < 0.001, `すきまがない ${i}`) })
}

// ───────── 時刻 ─────────
test('時刻データなし・200秒・100カット：歌詞をくり返さず、最後まで順番どおりに使う', () => {
  const { L } = make(STATION, 200, 100)
  assert.equal(L.cuts.length, 100)
  spans(L.cuts, 200)
  const lines = STATION.split('\n').filter((l) => l && !l.startsWith('['))
  let at = -1
  L.cuts.flatMap((c) => c.lines).forEach((l) => { // 同じ行が続けて使われるのはよい。前の行に戻るのはだめ
    if (at >= 0 && lines[at] === l) return
    at += 1
    assert.equal(l, lines[at])
  })
  assert.equal(at, lines.length - 1, '最後の行まで使う')
  for (const k of ['intro', 'interlude', 'outro', 'chorus']) assert.ok(L.cuts.some((c) => c.kind === k), k)
  assert.ok(!JSON.stringify(L.cuts).includes('reprise'))
})

for (const [name, text] of [['SRT', SRT], ['SRT（CRLF）', SRT.replace(/\n/g, '\r\n')], ['LRC', LRC], ['VTT', 'WEBVTT\n\n' + SRT.replace(/,(\d{3})/g, '.$1')], ['JSON', JSON.stringify({ words: [['始発を待つホームのベンチ\n', 14.5, 18.2], ['白い息がほどけていく\n', 18.4, 22], ['夜明けのホームで君を待つよ', 44.1, 48]].map(([word, start_s, end_s]) => ({ word, start_s, end_s })) })]]) {
  test(`${name}：歌いだしの時刻に、その歌詞のカットが来る`, () => {
    const t = T.readTimed(text)
    assert.ok(t && t.lines, name)
    assert.deepEqual(t.lines.map((l) => l.text), ['始発を待つホームのベンチ', '白い息がほどけていく', '夜明けのホームで君を待つよ'])
    const lyrics = '[Verse]\n始発を待つホームのベンチ\n白い息がほどけていく\n[Chorus]\n夜明けのホームで君を待つよ'
    const L = T.layout({ lyrics, duration: 60, count: 12, timed: t })
    spans(L.cuts, 60)
    assert.ok(Math.abs(L.cuts.find((c) => c.lines.length).start - 14.5) < 0.05)
    assert.ok(Math.abs(L.cuts.find((c) => c.kind === 'chorus').start - 44.1) < 0.05)
    assert.equal(L.source, 'timed')
    assert.ok(L.cuts.some((c) => !c.lines.length && c.start === 0), '歌の前は歌なし')
  })
}

test('壊れた時刻データ・ただの歌詞は、時刻として読まない', () => {
  assert.equal(T.readTimed(STATION), null)
  assert.equal(T.readTimed(''), null)
  for (const bad of ['{"words":', '1\n00:00:14 -> x', '[]', '{}']) { const r = T.readTimed(bad); assert.ok(!r || r.error, bad) }
})

test('音の大きさ：大きくなる所にサビが来る', () => {
  const energyProfile = Array.from({ length: 200 }, (_, i) => (i >= 60 && i < 90) || (i >= 140 && i < 170) ? 0.5 : 0.12)
  const { L } = make('[Aメロ]\n駅へ向かう坂道の途中\nポケットの中の古い切符\n[サビ]\n何度だって手を振るから\n次の電車で会いに来て\n[Aメロ]\n自販機の灯りがひとつ\n缶コーヒーを二本買った\n[サビ]\n何度だって手を振るから\n次の電車で会いに来て\n[アウトロ]', 200, 40, {}, { audio: { energyProfile } })
  const at = L.blocks.filter((b) => b.kind === 'chorus').map((b) => b.start)
  assert.ok(Math.abs(at[0] - 60) < 6, String(at)); assert.ok(Math.abs(at[1] - 140) < 6, String(at))
})

test('スタンプ：押した所で切れる。0秒のスタンプで長さ0のカットを作らない', () => {
  const { L } = make(STATION, 100, 40, {}, { stamps: [0, 10, 30.5, 60] })
  assert.deepEqual(L.cuts.map((c) => c.start), [0, 10, 30.5, 60])
  spans(L.cuts, 100)
})

test('いろいろな長さとカット数で、すきまも長さ0もない', () => {
  for (const [d, n] of [[8, 4], [30, 8], [75.3, 20], [200, 7], [480, 160], [61, 400]]) for (const ly of [STATION, SUMMER, 'ひとことだけ', '[Intro]\n[Interlude]\n[Outro]']) spans(make(ly, d, n).L.cuts, d)
})

// ───────── 絵とプロンプト ─────────
test('歌詞の具体物が入り、似た文が並ばない', () => {
  for (const [ly, d, n, words] of [[STATION, 200, 100, ['切符', '時計', '自動販売機', '缶コーヒー', '雪', '足跡']], [SUMMER, 180, 40, ['サングラス|海|防波堤|沖の波', 'スニーカー', '泡', 'つまみ|スピーカー']]]) {
    const { B } = make(ly, d, n)
    const imgs = B.cuts.map((c) => E.imagePrompt(c).ja)
    assert.ok(new Set(imgs).size >= n * 0.8, `種類 ${new Set(imgs).size}/${n}`)
    const all = B.cuts.map((c) => c.ja).join('\n')
    for (const w of words) assert.match(all, new RegExp(w))
  }
})
test('真夏の昼の歌に、星空・雨・夜が出ない', () => {
  const { B } = make(SUMMER, 180, 60)
  B.cuts.forEach((c) => { for (const p of [E.imagePrompt(c).ja, E.motionPrompt(c).ja, E.backgroundPrompt(c).ja]) assert.doesNotMatch(p, /星|雨が|雪|夜/) })
})
test('人物のカットが2つ続かない。最初と最後は同じ場所の広い画', () => {
  for (const style of Object.keys(E.STYLES)) for (const ly of [STATION, SUMMER]) {
    const { B } = make(ly, 180, 50, { style })
    B.cuts.forEach((c, i) => { if (i) assert.ok(!(c.human && B.cuts[i - 1].human), `${style} ${i}`) })
    assert.equal(B.cuts[0].placeId, B.cuts.at(-1).placeId)
  }
})
test('1つのプロンプトの中で、指定がぶつからない', () => {
  for (const style of Object.keys(E.STYLES)) for (const ly of [STATION, SUMMER]) make(ly, 200, 60, { style, request: '背景をぼかして' }).B.cuts.forEach((c) => {
    const p = E.imagePrompt(c)
    assert.ok(!(p.ja.includes('奥までピント') && /ぼかす/.test(p.ja)), p.ja)
    assert.ok(!(p.ja.includes('人物は入れない') && c.human), p.ja)
    assert.doesNotMatch(p.en, /[ぁ-んァ-ヶ一-龯]/, p.en)
    assert.doesNotMatch(E.motionPrompt(c).en, /[ぁ-んァ-ヶ一-龯]|undefined|NaN/)
    assert.doesNotMatch(p.ja + p.en, /undefined|NaN|masterpiece|8K/)
    // 同じ文を2回書かない
    const parts = p.ja.split('。').filter(Boolean)
    assert.equal(new Set(parts).size, parts.length, p.ja)
  })
})
test('同じ入力なら同じ答え。seed を変えると別の案になる', () => {
  const a = make(STATION, 200, 40).B; const b = make(STATION, 200, 40).B; const c = make(STATION, 200, 40, { seed: 1 }).B
  assert.deepEqual(a.cuts, b.cuts)
  const same = a.cuts.filter((x, i) => x.ja === c.cuts[i].ja).length
  assert.ok(same < 28, `同じ絵 ${same}/40`)
})
test('1枚だけ作り直しても、時刻・歌詞・ほかのカットは変わらない', () => {
  const { B } = make(STATION, 200, 40); const before = JSON.stringify(B)
  for (const i of [0, 7, 20, 39]) { const seen = new Set([B.cuts[i].ja + B.cuts[i].comp]); for (let t = 1; t <= 5; t++) { const c = E.retake(B, i, t); for (const k of ['i', 'start', 'end', 'kind', 'label']) assert.equal(c[k], B.cuts[i][k]); assert.deepEqual(c.lines, B.cuts[i].lines); seen.add(c.ja + c.comp) } assert.ok(seen.size >= 4, `カット${i} の案 ${seen.size}`) }
  assert.equal(JSON.stringify(B), before)
})
test('台本：カットの中身で書かれ、時刻の順に全部のまとまりが出る', () => {
  const { B, L } = make(STATION, 200, 40); const s = E.outline(B, T.stampText)
  L.blocks.forEach((b) => assert.ok(s.includes('【' + b.label + '】'), b.label))
  assert.doesNotMatch(s, /undefined|NaN|。。/)
})

// ───────── 要望欄 ─────────
const read = (t) => { const r = E.readRequest(t); return { ids: r.parts.flatMap((p) => p.words.map((w) => w.m.id)), avoid: r.parts.flatMap((p) => p.avoid.map((w) => w.m.id)), scopes: r.parts.map((p) => p.scope), moods: r.parts.map((p) => p.mood && p.mood.id).filter(Boolean), un: r.unused.map((u) => u.text).join(' '), why: r.unused.map((u) => u.why), used: r.used, notes: r.notes, parts: r.parts } }
test('言い方の試験集A：カタカナ語を途中で切って読まない', () => {
  for (const w of ['スラップベース', 'ハンドクラップ', 'クラップ', 'トラップビート', 'バロック', 'アンロック', 'ロックダウン', 'テクノロジー', 'ファンのための曲', 'ブルーライト', 'データベース', 'ベースボール', 'ベースキャンプ', 'ポップコーン', 'ソウルメイト', 'タイヤがパンク']) {
    const r = read(w); assert.equal(r.used.length, 0, w); assert.equal(r.un.replace(/ /g, ''), w, w + '：読めなかったと伝える')
  }
  assert.deepEqual(read('夜行バス').ids, ['nightbus']); assert.deepEqual(read('バス停').ids, ['busstop'])
  assert.deepEqual(read('ドラム缶').ids, ['x-oildrum']); assert.deepEqual(read('ラッパ').ids, ['horn'])
  assert.deepEqual(read('メタルフレームの眼鏡').ids, ['glasses']); assert.deepEqual(read('ブルーの空').ids, ['x-sky'])
  for (const w of ['寂しい', 'さびしい', 'サビしい']) { const r = read(w); assert.deepEqual(r.moods, ['lonely'], w); assert.deepEqual(r.scopes, ['all'], w) }
  assert.deepEqual(read('エモい').moods, ['emo'])
  const illust = read('イラスト風に'); assert.deepEqual(illust.scopes, ['all']); assert.deepEqual(illust.ids, []); assert.equal(illust.parts[0].look, 'anime')
})
test('言い方の試験集B：声の頼みから、画面に人を出さない', () => {
  for (const w of ['男の声で', '女性ボーカルではなく男性', 'ささやくような女性の声', '女性ボーカルのロック']) { const r = read(w); assert.deepEqual(r.ids, [], w); assert.ok(r.why.every((x) => x === 'music'), w) }
  assert.deepEqual(read('女性より男性がいい'), { ...read('女性より男性がいい'), ids: ['man'], avoid: ['woman'] })
  assert.deepEqual(read('男女どちらでも').ids, [])
  assert.deepEqual(read('シャウトする').ids, ['shout'])
})
test('言い方の試験集C：途中で変わる頼みを、全体に広げない', () => {
  const r = E.readRequest('最初は静かで、最後のサビで爆発するロック').parts
  assert.deepEqual(r.map((p) => [p.scope, p.power]), [['open', -1], ['last', 1]])
  const w = E.readRequest('切ないけど、最後は温かくなる').parts
  assert.deepEqual(w.map((p) => [p.scope, p.mood.id]), [['all', 'sad'], ['end', 'warm']])
  const { B } = make(STATION, 200, 40, { request: '最後のサビは花火' })
  const hit = B.cuts.filter((c) => /花火/.test(c.ja))
  assert.ok(hit.length >= 1); hit.forEach((c) => { assert.ok(c.lastChorus); assert.equal(c.time, 'night') })
})
test('言い方の試験集D：読めるものは使い、読めないものは伝える', () => {
  const all = ['結婚式で流す感動的な曲', '運動会で流れそうな元気な曲', '子ども向けの楽しい歌', '雨の日のカフェで流れるボサノバ', '和風ロック。三味線と尺八', '洋楽みたいな女性ボーカルのR&B', '「君の名は。」みたいな疾走感のあるバンド曲', 'ホラーっぽい不気味な曲', '眠れる曲', '作業用BGM', '8ビットのゲーム音楽', 'だんだん速くなる', '最後だけ転調']
  for (const w of all) { const r = E.readRequest(w); assert.ok(r.used.length + r.unused.length > 0, w); const { B } = make(STATION, 100, 20, { request: w }); const rep = E.requestReport(B.song, B.cuts); assert.ok(rep.used.length + rep.tips.length > 0, w) }
  assert.deepEqual(read('結婚式で流す感動的な曲').ids, ['wedding']); assert.deepEqual(read('雨の日のカフェで流れるボサノバ').ids, ['rain', 'cafe'])
  const film = read('「君の名は。」みたいな疾走感のあるバンド曲'); assert.deepEqual(film.ids, ['band']); assert.match(film.notes.join(''), /作品名「君の名は。」/)
})
test('要望のことわり：いらない物は出さない。人物なしなら全カット人物なし', () => {
  const { B } = make(STATION, 200, 60, { request: '雪はいらない。人物は出さない。' })
  B.cuts.forEach((c) => { assert.ok(!c.human); assert.doesNotMatch(E.imagePrompt(c).ja, /雪/) })
})
test('画面の候補のチップは、どれも読める言葉になっている', () => {
  const h = readFileSync(root + 'storyboard.html', 'utf8')
  const kws = [...h.slice(h.indexOf('const LYRICS_KW_RULES'), h.indexOf('function autoResizeGenre')).matchAll(/kw:'([^']+)'/g)].map((m) => m[1])
  assert.ok(kws.length > 30)
  const bad = kws.filter((k) => { const r = E.readRequest(k); return !r.used.length || r.unused.length })
  assert.deepEqual(bad, [])
})

// ───────── 渡す文 ─────────
test('Seedance：整数秒・@Image・音の指定。1本は決められた秒数の中', () => {
  for (const goal of [10, 15, 30]) for (const refs of ['people', 'stills', 'none']) {
    const { B } = make(STATION, 200, 60)
    const r = S.build(B.cuts, { dest: 'seedance', goal, refs, title: '夜明けのホーム' }, FACTS)
    const seen = new Set()
    r.blocks.forEach((b) => {
      assert.ok(Number.isInteger(b.sec) && b.sec >= r.model.minSec && b.sec <= r.model.maxSec, `${b.sec}秒`)
      b.cuts.forEach((c) => seen.add(c))
      const at = [...b.en.matchAll(/^(\d+)–(\d+)s:/gm)].map((m) => [+m[1], +m[2]])
      assert.ok(at.length, b.en); assert.equal(at[0][0], 0); assert.equal(at.at(-1)[1], b.sec)
      at.forEach((x, i) => { assert.ok(x[1] > x[0]); if (i) assert.equal(x[0], at[i - 1][1]) })
      b.refs.forEach((x) => assert.ok(b.en.includes('@Image ' + x.n)))
      if (refs === 'none') assert.doesNotMatch(b.en, /@Image/)
      assert.doesNotMatch(b.en + b.ja, /undefined|NaN/); assert.match(b.en, /no music|No music|music/i); assert.match(b.en, /subtitles|captions|text/i)
    })
    assert.equal(seen.size, 60)
    assert.ok(r.estimate.rates.every((x) => x.checkedAt && x.url && x.once > 0))
  }
})
test('Suno の Sequence：40カットずつに分け、合計の数が合う', () => {
  const { B } = make(STATION, 200, 100); const r = S.build(B.cuts, { dest: 'suno' }, FACTS)
  assert.ok(r.blocks.length >= 3); assert.equal(r.blocks.reduce((n, b) => n + b.cuts.length, 0), 100); r.blocks.forEach((b) => { assert.ok(b.cuts.length <= 40); assert.doesNotMatch(b.ja, /NaN|undefined/) })
})
test('DomoAI・ほかの動画AI・AIチャット：全カットが出て、上限より長いものは分かれる', () => {
  const { B } = make(STATION, 200, 12)
  for (const dest of ['domoai', 'other']) for (const m of S.modelsFor(FACTS, dest)) S.build(B.cuts, { dest, model: m.id }, FACTS).blocks.forEach((b) => { assert.ok(b.sec <= m.maxSec && b.sec >= m.minSec, `${m.id} ${b.sec}`); assert.doesNotMatch(b.en + b.ja, /NaN|undefined/) })
  const chat = S.build(B.cuts, { dest: 'chat', request: '海で' }, FACTS); assert.equal((chat.blocks[0].ja.match(/^S\d+ /gm) || []).length, 12)
})
test('ZIPの中身：一覧の数と文のファイルの数が合い、TODO が残らない', () => {
  const { B } = make(STATION, 200, 20); const r = S.build(B.cuts, { dest: 'seedance' }, FACTS); const f = S.bundleFiles(B.cuts, r, { title: 'x', duration: 200 })
  const m = JSON.parse(f.find((x) => x.name === 'manifest.json').content)
  m.videos.forEach((v) => assert.ok(f.some((x) => x.name === v.prompt_file))); m.cuts.forEach((c) => assert.ok(f.some((x) => x.name === c.image_prompt_file)))
  assert.doesNotMatch(f.map((x) => x.content).join('\n'), /TODO|undefined|NaN/)
})

// ───────── 下絵・配信まわり ─────────
test('下絵：全カットが SVG になり、壊れた数字が入らない', () => {
  for (const ratio of Object.keys(E.RATIOS)) make(STATION, 200, 60, { ratio }).B.cuts.forEach((c) => { const k = K.draw(c, { ratio }); assert.ok(k.body.length > 100); assert.doesNotMatch(k.defs + k.body, /NaN|undefined/) })
})
test('配信：キャッシュの一覧に全ファイルがあり、画面が読むファイルがもれていない', () => {
  const sw = readFileSync(root + 'sw.js', 'utf8'); const html = readFileSync(root + 'storyboard.html', 'utf8')
  const list = [...sw.matchAll(/'\.\/([^'?]+)(?:\?[^']*)?'/g)].map((m) => m[1])
  list.forEach((f) => assert.ok(existsSync(root + f), f))
  ;[...html.matchAll(/<script src="([^"]+)"/g)].forEach((m) => assert.ok(list.includes(m[1]), m[1]))
  assert.match(sw, /startsWith\('sb-gen-'\)/)
  assert.match(html, /register\('\.\/sw\.js'\)/)
  assert.match(html, /<h1>/); assert.match(html, /※第三者への無断譲渡・公開はNGです/); assert.match(html, /© karasui1014/)
  assert.match(html, /id="domo-panel"/)
})

test('たとえの海・カエル・城門を、ちがう絵にしない', () => {
  const run = (ly) => make(ly, 60, 10).B.cuts.map((c) => c.ja).join('\n')
  assert.doesNotMatch(run('[サビ]\nネオンの海で息をしてる\nビルの谷間に声が響く'), /水平線|沖の波|防波堤|波打ち際/)
  assert.match(run('[Aメロ]\nカエルがぴょんと葉っぱでおどる\nでこぼこ道をてくてく歩く'), /カエル/)
  assert.match(run('[Aメロ]\n城門に旗が翻る\n銀の剣を掲げろ'), /塔|城|剣/)
})

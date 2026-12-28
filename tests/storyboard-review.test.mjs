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
const K = need('../storyboard-sketch.js')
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

// ───────── MVスタイル ─────────
/** 演奏・歌・客席・ダンスの絵か */
const onStage = (c) => /客席|ステージ|照明|マイク|ギター|弦|シンバル|スティック|アンプ|ケーブル|スピーカー|小太鼓|リズム|鍵盤|歌う|歌い|声を張|紙ふぶき|ダンサー|くるりと回|体を波|伸び上が|ステップ|最後の形|片足で軽く|すべりこむ|横一列|床をふむ|高い音|長い音|低い音|高く跳ねて/.test(c.ja)
test('スタイル：ライブMV・ロック・パフォーマンスのサビは、半分以上が演奏・客席・ダンスの絵', () => {
  for (const style of ['liveshow', 'rock', 'performance']) for (const [name, song] of Object.entries(SONGS)) {
    const b = board(flat(song, T_EN), { style })
    const chorus = b.cuts.filter((c) => c.kind === 'chorus'); const n = chorus.filter(onStage).length
    assert.ok(n >= chorus.length / 2, `${style}・${name}：サビ ${chorus.length} のうち ${n}`)
    assert.ok(b.cuts.filter((c) => !onStage(c)).length >= 10, `${style}・${name}：歌詞の絵も残る`)
  }
})
test('スタイル：どれを選んでも、カットの中身がストーリー仕立てとは変わる', () => {
  for (const [name, song] of Object.entries(SONGS)) {
    const base = board(flat(song, T_EN))
    for (const style of Object.keys(E.STYLES).filter((x) => x !== 'story')) {
      const same = board(flat(song, T_EN), { style }).cuts.filter((c, i) => c.ja === base.cuts[i].ja).length
      assert.ok(same <= 25, `${style}・${name}：同じ絵が ${same}/50`)
    }
  }
})
test('スタイル：不思議系・奇想天外は、景色に合わない物を絵として見せる', () => {
  const odd = /宙に|浮|逆の向き|何十も|どこにもつながらない|そびえ|空中|影だけが|扉だけ|上へ向かって|鏡の中だけ|シャンデリア|ベッドがひとつ|浴そう|風船|映らない|同じ姿|小さな家|大きな花を|光の玉|ひとつずつ消え/
  for (const [style, least] of [['bizarre', 18], ['mysterious', 10]]) for (const [name, song] of Object.entries(SONGS)) { const n = board(flat(song, T_EN), { style }).cuts.filter((c) => odd.test(c.ja)).length; assert.ok(n >= least, `${style}・${name}：${n}`) }
})
test('スタイル：場所を海と決めたら、ライブMVでも会場へ移らず、演奏を海で見せる', () => {
  const b = board(flat(B), { style: 'liveshow', request: '場所は海だけ' })
  assert.ok(b.cuts.every((c) => c.placeId === 'sea')); assert.ok(b.cuts.filter(onStage).length >= 15)
  assert.ok(b.cuts.every((c) => !/客席|ステージ/.test(c.ja + c.tone.ja + c.light.ja)))
})
test('スタイル：人物なしの要望は、ライブMVでも守る', () => {
  board(flat(A, T_EN), { style: 'liveshow', request: '人物は出さない' }).cuts.forEach((c) => { assert.ok(!c.human); assert.doesNotMatch(c.ja, /客席|人たち|後ろ姿/) })
})

// ───────── 要望欄 ─────────
const report = (b) => E.requestReport(b.song, b.cuts)
test('要望：場所・時刻・天気は、歌詞より強い', () => {
  for (const [song, request, ok] of [
    [A, 'ずっと夜。場所は海だけ', (c) => c.placeId === 'sea' && c.time === 'night'], [B, '全部、夜の海で撮りたい', (c) => c.placeId === 'sea' && c.time === 'night'], [F, '舞台は学校の教室', (c) => c.placeId === 'classroom'],
    [D, '最初から最後まで雨', (c) => c.weather === 'rain'], [B, 'すべて朝の駅で', (c) => c.placeId === 'station' && c.time === 'morning'],
  ]) {
    const b = board(flat(song, T_EN), { request }); b.cuts.forEach((c, i) => assert.ok(ok(c), `${request}：カット${i + 1} ${c.placeId}/${c.time}/${c.weather}`))
    const r = report(b); assert.ok(r.used.length && r.used.every((u) => u.n === 50 && u.of === 50), JSON.stringify(r.used)); assert.deepEqual(r.tips, [], request)
  }
})
test('要望：「サビは花火、ほかは教室」「夜から朝へ」を、言われた所だけに使う', () => {
  const b = board(flat(A, T_EN), { request: 'サビは花火、ほかは教室' })
  b.cuts.forEach((c) => assert.equal(c.placeId === 'classroom', c.kind !== 'chorus', c.label)); assert.ok(b.cuts.filter((c) => /花火/.test(c.ja) && c.kind === 'chorus').length >= 6)
  const f = board(flat(F, T_EN), { request: '夜から朝へ' }); f.cuts.forEach((c) => assert.equal(c.time, c.start < 100 ? 'night' : 'morning'))
  const some = board(flat(B, T_EN), { request: '海のシーンも入れて' }).cuts.filter((c) => c.placeId === 'sea').length; assert.ok(some >= 5 && some <= 30, String(some))
})
test('要望：使った数は、実際のカットの数。どこにも入らない言葉は、使ったと言わない', () => {
  const b = board(flat(A, T_EN), { request: '最後のサビは花火。舞台は砂漠。赤い金魚' })
  const r = report(b); const text = b.cuts.map((c) => c.ja)
  const fire = r.used.find((u) => u.text === '花火'); assert.equal(fire.n, b.cuts.filter((c) => c.lastChorus && /花火/.test(c.ja)).length)
  assert.equal(r.used.find((u) => /砂漠/.test(u.text)).n, b.cuts.filter((c) => c.placeId === 'desert').length)
  const fish = r.used.find((u) => /金魚/.test(u.text)); assert.equal(fish ? fish.n : 0, text.filter((t) => /金魚/.test(t)).length)
  const none = board('[Aメロ]\n朝の海を歩いた', { request: '朝。舞台は海。ギター以外は使わない' }, 20, 4); assert.ok(report(none).used.every((u) => u.n > 0 && u.n <= 4))
})

// ───────── 主人公 ─────────
const story = (line, chorus) => `[Aメロ]\n駅前の道を歩いた\n${line}\n古い手紙を読み返す\n[サビ]\n${chorus || '君に会いたくて走り出す'}\n空に手を伸ばす`
test('主人公：1回出ただけの猫や、たとえ・声・話の中の人を、主人公にしない', () => {
  for (const line of ['ベンチで眠る猫', '犬の鳴き声が遠い', '泥棒みたいに夜を盗む', 'まるで女の子みたいに泣いた', '王女の夢を見た', 'ロボットみたいに働く', '魔女の宅急便を観た', '旅人のように', '上司の小言を聞き流す', '縁側で猫があくびする']) {
    const b = board(story(line), {}, 120, 24); assert.equal(b.song.hero.ja, '主人公', line)
    if (!/^(ベンチ|縁側)/.test(line)) b.cuts.forEach((c) => assert.doesNotMatch(c.ja, /泥棒|女の子|王女|お姫さま|ロボット|魔女|旅人|会社員|上司|犬/, line))
  }
  assert.ok(board(story('ベンチで眠る猫'), {}, 120, 24).cuts.some((c) => /猫/.test(c.ja)), '猫はその行のカットに出る')
})
test('主人公：題名・サビの主語・くり返し・要望に出る人や動物は、主人公になる', () => {
  assert.equal(board(story('ベンチで眠る猫'), { title: '黒猫のワルツ' }, 120, 24).song.hero.ja, '黒猫')
  assert.equal(board(story('窓を開けた', '猫が屋根を走る'), {}, 120, 24).song.hero.ja, '猫')
  assert.equal(board(story('少年は旅に出た', '少年は海を目指す'), {}, 120, 24).song.hero.ja, '少年')
  assert.equal(board(story('窓を開けた'), { request: '猫が主人公' }, 120, 24).song.hero.ja, '猫')
})
test('主人公が動物のとき、手・本・自転車などの動きを当てない', () => {
  for (const style of Object.keys(E.STYLES)) for (const song of Object.values(SONGS)) board(flat(song, T_EN), { style, title: '猫の歌' }).cuts.filter((c) => c.human && c.creature).forEach((c) => assert.doesNotMatch(c.ja, /片手|両手|指|ページ|本を|自転車|トランク|ギター|手紙|マイク|歌|サングラス|傘|片足|最後の形|歩幅|改札/, c.ja))
})
test('だれの動きか：歌詞の主語の人が動く', () => {
  assert.ok(board(story('少女は祈りを捧げる'), {}, 120, 24).cuts.some((c) => c.human && c.who.ja === '少女'))
  assert.ok(board(story('父が帽子を振った'), {}, 120, 24).cuts.some((c) => c.human && c.who.ja === '父'))
})

// ───────── 食い違い・言葉 ─────────
test('1つのプロンプトの中で、絵と場所・時刻・天気が食い違わない（5曲×9スタイル×要望3つ）', () => {
  for (const style of Object.keys(E.STYLES)) for (const [name, song] of Object.entries(SONGS)) for (const request of ['', '全部、夜の海', 'ずっと雨。教室で']) board(flat(song, T_EN), { style, request }).cuts.forEach((c, i) => {
    const at = `${style}・${name}・${request}・カット${i + 1}：${c.ja}（${c.place.ja}・${c.time}・${c.weather}・${c.light.ja}）`; const p = E.imagePrompt(c)
    if (c.time === 'night') assert.doesNotMatch(c.ja, /青い空|青空|日なた|日ざし|太陽|木もれ日|飛行機雲|午後/, at)
    if (c.time !== 'night') assert.doesNotMatch(c.ja, /星|月[がの明]|花火|街灯|ネオン/, at)
    if (c.weather) assert.doesNotMatch(c.ja, /日なた|日ざし|太陽|青い空|木もれ日/, at)
    if (!/海|波|防波堤|島|港|船/.test(c.place.ja)) assert.doesNotMatch(c.ja, /波が|砂をなで|水平線|沖の/, at)
    if (!/水|海|湖|川|風呂|波/.test(c.place.ja)) assert.doesNotMatch(c.ja, /水の中で|ひとかき/, at)
    if (/砂漠|廃墟|湖|荒れ地/.test(c.place.ja)) assert.doesNotMatch(c.light.ja, /街灯/, at)
    if (!/livehouse|club|theater|karaoke|circus/.test(c.placeId)) assert.doesNotMatch(p.ja, /ステージの照明/, at)
    if (/教室/.test(c.place.ja) && c.weather) assert.match(p.ja, /窓の外で/, at)
    assert.doesNotMatch(p.ja + p.en, /undefined|NaN|[{}]/, at)
  })
})
test('言葉：よく似た別の物と取り違えない', () => {
  const has = (line) => E.findWords(line).map((w) => w.m.id)
  for (const [line, id, not] of [['ペンギンが行進する', 'x-penguin', 'birds'], ['クレーンゲームの恐竜', 'x-dino', 'dragon'], ['赤とんぼが飛ぶ', 'x-tonbo', 'cicada'], ['竹とんぼが屋根を越え', 'x-taketombo', 'cicada'], ['狼が遠くで吠える', 'x-wolf', 'fox'], ['目指す場所', null, 'x-hand'], ['夢中で走る', 'run', 'x-dream'], ['ワイパーが時を刻む', 'x-wiper', null], ['血に染まる旗を掲げろ', 'x-flag', null], ['空っぽの机', 'x-desk', null], ['Dancing in the moonlight', 'dance', null], ['野良犬が吠えている', 'dog', null]]) {
    const ids = has(line); if (id) assert.ok(ids.includes(id), `${line}：${ids}`); if (not) assert.ok(!ids.includes(not), `${line}：${ids}`)
  }
  const cuts = board('[Aメロ]\nワイパーが時を刻む\n革命前夜の鼓動\nペンギンが行進する\n赤とんぼが飛ぶ\n竹とんぼが屋根を越え', {}, 60, 20).cuts
  cuts.forEach((c) => { assert.doesNotMatch(c.ja, /^(時|鼓動|革命|命|魂)が、画面|セミ|なべ|竜/); assert.doesNotMatch(c.en, /\bbirds spreads|\bfireflies rises/) })
})
test('言葉：試験の5曲の行のうち、絵の手がかりが無い行は3つまで', () => {
  const lines = [...new Set(Object.values(SONGS).flatMap((s) => s.flatMap((p) => p.lines.map((l) => l.text))))]
  const none = lines.filter((l) => !E.findWords(l).length); assert.ok(none.length <= 3, none.join('／'))
})
test('文：星の言いかえを重ねない', () => {
  board(flat(B), { request: 'ずっと夜。星空' }).cuts.forEach((c) => { for (const p of [E.imagePrompt(c).ja, E.motionPrompt(c).ja]) assert.doesNotMatch(p, /小さな点の.*光の点|光の点の.*光の点のよう/) })
})

// ───────── 下絵 ─────────
test('下絵：竜・砂漠・剣・羽根を、別の物で代わりに描かない。知らない生き物は名前を書く', () => {
  const c0 = board(flat(F, T_EN)).cuts[5]
  const draw = (o) => K.draw({ ...c0, i: 1, human: false, creature: false, who: null, weather: null, time: 'noon', placeId: 'road', comp: 'front', ja: '', ...o }, {}).body
  const beast = (ja) => draw({ human: true, creature: true, who: { ja, en: 'x' }, comp: 'full', ja: ja + 'が歩く' })
  const names = ['竜', '猫', '犬', '狼', 'うさぎ', 'くま', '恐竜', 'ペンギン']; assert.equal(new Set(names.map(beast)).size, names.length)
  assert.match(beast('くらげ'), />くらげ<\/text>/)
  const bad = beast('<img src=x onerror=1>'); assert.doesNotMatch(bad, /<img/); assert.match(bad, /&#60;img/)
  const wide = (placeId) => draw({ placeId, comp: 'wide', ja: '景色' }); assert.equal(new Set(['desert', 'mountain', 'ruins', 'lake', 'sea', 'castle', 'free-studio', 'livehouse'].map(wide)).size, 8)
  const blank = draw({ ja: '何もない' }); for (const ja of ['地面に立った剣に、朝日が当たる', '白い羽根が一枚、ゆっくり落ちてくる', '大きな旗が、風を受けてはためく']) assert.notEqual(draw({ ja }), blank, ja)
})
test('絵：場所の床より、そこにいる動物や物を先に見せる', () => {
  const c = board(flat(D, T_JA)).cuts; assert.ok(c.filter((x) => x.lines.join() === '縁側で猫があくびする').some((x) => /猫が、大きくあくび/.test(x.ja)))
  assert.ok(c.filter((x) => x.lines.join() === '遠い山に雪が見える').some((x) => /遠くの(?:山なみ|雪の山)/.test(x.ja)))
})
test('要望：「ネコ型ロボ」は猫ではなくロボット', () => {
  const ids = (r) => E.readRequest(r).parts.flatMap((p) => p.words.map((w) => w.m.id))
  assert.deepEqual(ids('青いネコ型ロボ'), ['robot']); assert.deepEqual(ids('猫とロボ'), ['cat', 'robot'])
})
test('下絵と注意：「一本」を本の絵にしない。人のいないマイクに、手の注意を出さない', () => {
  const cuts = board(flat(A, T_EN), { style: 'liveshow' }).cuts; const mic = cuts.find((c) => /スポットライトが一本/.test(c.ja))
  assert.ok(mic && !mic.human); assert.equal(mic.caution, '')
  const draw = (ja) => K.draw({ ...mic, ja, comp: 'front' }, {}).body
  assert.notEqual(draw('スポットライトが一本、床を照らす'), draw('本が、机の上で開いている'))
  assert.doesNotMatch(K.draw({ ...cuts[5], human: true, creature: true, who: { ja: 'ロボット' }, comp: 'full', ja: 'ロボットが歩く' }, {}).body, /<text/)
  cuts.filter((c) => c.human && /マイク/.test(c.ja)).forEach((c) => assert.match(c.caution, /片手/))
})

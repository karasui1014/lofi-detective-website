// 歌詞の区切りと、角かっこの指示。 node --test style-prompt-koubou/tests/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { DB, W, C, Y, sel, problems } from './load.mjs'

/* 短い記号で書く：V=Aメロ P=Bメロ C=サビ B=Cメロ O=アウトロ L=最後のサビ -=前の続き N=間奏 I=イントロ */
const CODE = { verse: 'V', prechorus: 'P', chorus: 'C', bridge: 'B', outro: 'O', lastchorus: 'L', cont: '-', interlude: 'N', intro: 'I', postchorus: 'X' }
const kinds = t => Y.detectSections(t).blocks.map(b => CODE[b.kind]).join('')
const T = {
  v1: '夜の街を歩いた\n君の影を探して', v2: '朝が来るたび\n窓を開けていた', v3: '三度目の冬\n駅は変わらない', p: '改札の向こう\n消えた背中', c: 'もう戻れない日々に\n手を振った', c2: 'もう戻れない日々に\n手を伸ばした',
  b: 'もしもあの日に帰れるのなら\n何を伝えるだろう\n言葉はまだ見つからない', o: 'さよなら', p2: '改札の向こう\n響く声', c3: 'いま歌うよ この声で\n届くまで'
}
const song = s => s.split(' ').map(k => T[k]).join('\n\n')

test('ふつうの構成で間違えない', () => {
  for (const [s, want] of Object.entries({
    'v1 c v2 c': 'VCVC', 'v1 p c v2 p c': 'VPCVPC', 'v1 c v2 c b c': 'VCVCBL', 'v1 p c v2 p c b c': 'VPCVPCBL', 'v1 p c v2 p c b c o': 'VPCVPCBLO', 'v1 c v2 c o': 'VCVCO',
    'c v1 p c v2 p c': 'CVPCVPL', 'c v1 c v2 c': 'CVCVL', 'v1 p c v2 p2 c2': 'VPCVPC', 'v1 p c v2 p2 c2 b c o': 'VPCVPCBLO', 'v1 v2 c v3 c': 'VPCVC', 'v1 p c p c': 'VPCPC',
    'v1 v2 p c v3 p c': 'V-PCVPC', 'v1 c c': 'VCC', 'v1 p c v2 p c c': 'VPCVPCL', v1: 'V', 'v1 c': 'VC', 'v1 p c': 'VPC'
  })) assert.equal(kinds(song(s)), want, s)
})
test('サビの歌詞が毎回ちがっても、全部Aメロにはしない（見当だと分かるように返す）', () => {
  const t = [T.v1, T.p, T.c, T.v2, '忘れたふりをしても\n指が覚えてる', T.c3].join('\n\n'), d = Y.detectSections(t)
  assert.equal(kinds(t), 'VPCVPC'); assert.equal(d.basis, 'order'); assert.ok(d.blocks.every(b => b.sure === 'order'))
})
test('空行が無い歌詞は、くり返しで区切る。区切れなければ、そう伝える', () => {
  assert.equal(kinds([T.v1, T.c, T.v2, T.c].join('\n')), 'VCVC')
  assert.match(Y.detectSections([T.v1, T.p, T.v2, T.b].join('\n')).note, /空行を入れる/)
})
test('書いてある見出しを読み、二重に付けない', () => {
  const one = '[Verse 1]\n夜の街\n\n[Chorus]\nもう戻れない\n\n[Verse 2]\n朝の街\n\n[Chorus]\nもう戻れない'
  const go = t => { const d = Y.detectSections(t); return Y.renderLyrics(DB, sel({}), Y.applyEdits(d, {}), { head: d.head, intro: false }).text }
  assert.equal(go(one), one)
  assert.equal(go(go(one)), one) // 何度通しても同じ
  assert.equal(go('[Verse 1]\n\n夜の街\n\n[Chorus]\n\nもう戻れない'), '[Verse 1]\n夜の街\n\n[Chorus]\nもう戻れない')
  for (const [h, k] of Object.entries({
    'サビ': 'C', '【サビ】': 'C', '［Aメロ］': 'V', '(サビ)': 'C', 'Aメロ1': 'V', '1番Aメロ': 'V', '1Aメロ': 'V', '■Bメロ': 'P', 'サビ：': 'C', '大サビ': 'L', 'ラスサビ': 'L', '落ちサビ': 'C', 'Cメロ': 'B', '間奏': 'N',
    '[Guitar Solo]': 'N', 'アウトロ': 'O', '[Pre-Chorus]': 'P', '[pre chorus]': 'P', '[Final Chorus]': 'L', 'Verse 2': 'V', '[Verse 1: soft female vocal]': 'V', '[Chorus | Key Change]': 'C', '<Bridge>': 'B'
  })) assert.equal(kinds('[Intro]\n\n' + h + '\n夜の街'), 'I' + k, h)
})
const plain = t => { const d = Y.detectSections(t); return Y.renderLyrics(DB, sel({}), Y.applyEdits(d, {}), { head: d.head, intro: false }).text }
test('「1番」「2番」だけの行は歌詞に出さず、そこからAメロを始める', () => {
  const want = `[Verse 1]\n${T.v1}\n\n[Chorus]\n${T.c}\n\n[Verse 2]\n${T.v2}\n\n[Chorus]\n${T.c}`
  for (const [a, b] of [['1番', '2番'], ['【1番】', '【2番】'], ['＜１番＞', '＜２番＞'], ['[1番]', '[2番]'], ['■1番', '■2番'], ['一番', '二番']]) {
    assert.equal(plain(`${a}\n${T.v1}\n\nサビ\n${T.c}\n\n${b}\n${T.v2}\n\nサビ\n${T.c}`), want, a)
    assert.equal(plain(`${a}\n${T.v1}\n\n${T.c}\n\n${b}\n${T.v2}\n\n${T.c}`), want, a + ' 見出しはこれだけ')
    assert.equal(plain(`${a}\nAメロ\n${T.v1}\nサビ\n${T.c}\n${b}\nAメロ\n${T.v2}\nサビ\n${T.c}`), want, a + ' すぐ下に見出し')
  }
  assert.equal(kinds(`1番\n${T.v1}\n\n${T.p}\n\nサビ\n${T.c}\n\n2番\n${T.v2}\n\n${T.p2}\n\nサビ\n${T.c}`), 'VPCVPC')
  assert.ok(plain('一番\n大切な人').includes('一番'), '「二番」が無い「一番」は、歌詞の言葉')
})
test('飾りの付いた見出しも読む。かっこの中の指示は見出しに入れる', () => {
  for (const [h, want] of Object.entries({
    '【サビ（力強く）】': '[Chorus: powerful vocal]', 'サビ×2': '[Chorus]', 'サビ x2': '[Chorus]', 'サビ（繰り返し）': '[Chorus]', 'サビ（×2）': '[Chorus]', '※サビ': '[Chorus]', '《サビ》': '[Chorus]', '--サビ--': '[Chorus]', '〜サビ〜': '[Chorus]', 'サビ（2回）': '[Chorus]',
    'サビ（女性・静かに）': '[Chorus: soft female vocal]', '【サビ：雨のように】': '[Chorus: 雨のように]', '[Chorus x2]': '[Chorus]', 'Chorus (Repeat)': '[Chorus]', 'Aメロ（ささやく）': '[Verse 1: whispered vocal]', '2番サビ（転調）': '[Chorus: key change up]'
  })) assert.equal(plain('Bメロ\n改札の向こう\n\n' + h + '\n' + T.c), `[Pre-Chorus]\n改札の向こう\n\n${want}\n${T.c}`, h)
  assert.match(Y.detectSections('サビ×2\nあ').note, /同じ歌詞をもう一度/, '外した印は、黙って捨てない')
  for (const l of ['サビついた鍵（ねえ）', '※ここから先は', '--', '〜〜', 'end (of the world)', '夜×2']) assert.ok(plain('Aメロ\n夜の街\n' + l + '\n歩いた').includes('\n' + l + '\n'), l)
})
test('空行の所で分けられる。分けただけでは文は変わらず、種類を選ぶと変わる。書き直しても残る', () => {
  const t = `[Verse 1]\n${T.v1}\n\n${T.c}\n\n${T.v2}\n\n[Outro]\n${T.o}`, d = Y.detectSections(t), k = d.blocks[0].key, go = (d, e) => Y.renderLyrics(DB, sel({}), Y.applyEdits(Y.splitBlocks(d, e), e), { intro: false }).text
  assert.ok(Y.canSplit(d.blocks[0])); assert.ok(!Y.canSplit(d.blocks[1])); assert.equal(go(d, { [k]: { split: true } }), t)
  const cut = Y.splitBlocks(d, { [k]: { split: true } }), e = { [k]: { split: true }, [cut.blocks[1].key]: { kind: 'chorus' }, [cut.blocks[2].key]: { kind: 'verse' } }
  assert.equal(go(d, e), `[Verse 1]\n${T.v1}\n\n[Chorus]\n${T.c}\n\n[Verse 2]\n${T.v2}\n\n[Outro]\n${T.o}`)
  const d2 = Y.detectSections(t.replace('手を振った', '手をのばした').replace('夜の街を', '真夜中を')), e2 = Y.carryEdits(d.blocks, d2.blocks, e), cut2 = Y.splitBlocks(d2, e2), e3 = Y.carryEdits(cut.blocks, cut2.blocks, e2)
  assert.deepEqual(Y.applyEdits(cut2, e3).map(b => CODE[b.kind]).join(''), 'VCVO')
})
test('歌詞の言葉を、見出しと取り違えない', () => {
  for (const l of ['ソロ', 'end', 'break', '(ねえ聞いて)', 'サビしい夜', 'サビついた鍵', 'バースデー', 'verse of love', 'chorus of angels', 'ブリッジを渡る', 'イントロが流れて', '間奏のあいだに', 'solo', '1', '2人']) {
    const d = Y.detectSections('夜の街\n' + l + '\n歩いた')
    assert.equal(d.blocks.length, 1, l); assert.ok(d.blocks[0].body.includes(l), l)
  }
})
test('歌詞の言葉は、1文字も消えない・変わらない（知らない角かっこも残る）', () => {
  const src = '[Genre: J-pop]\n[Verse 1 | Whisper]\n夜の街　（ねえ）\n[Whispered]\nねえ、きいて…\n\n二つ目\n\n[Guitar Solo]\n\n[Chorus]\nもう 戻れない!\n[Clap] 手をたたこう'
  const d = Y.detectSections(src), out = Y.renderLyrics(DB, sel({}), Y.applyEdits(d, {}), { head: d.head }).text
  for (const l of src.split('\n').filter(l => l.trim() && !/^\[(Verse|Chorus)/.test(l))) assert.ok(out.split('\n').includes(l), l)
  assert.match(out, /\[Verse 1: Whisper\]/)
  for (const s of ['v1 p c v2 p c b c o', 'v1 c v2 c', 'c v1 c']) {
    const t = song(s), r = Y.renderLyrics(DB, sel({ sectionFX: { chorus: ['keyup'] } }), Y.applyEdits(Y.detectSections(t), {}), {}).text
    assert.deepEqual(r.split('\n').filter(l => l && !l.startsWith('[')), t.split('\n').filter(Boolean))
  }
})
test('手で選び直せる。同じ歌詞には同じ種類が入り、書き直しても残る', () => {
  const t = song('v1 p c v2 p c'), d = Y.detectSections(t), e = { [d.blocks[1].key]: { kind: 'chorus' } }
  assert.equal(Y.applyEdits(d, e).map(b => CODE[b.kind]).join(''), 'VCCVCC')
  const d2 = Y.detectSections(t.replace('夜の街を', '真夜中の道を')), e1 = { [d.blocks[0].key]: { kind: 'bridge', cues: ['soft'] } }, moved = Y.carryEdits(d.blocks, d2.blocks, e1)
  assert.equal(Y.applyEdits(d2, moved)[0].kind, 'bridge'); assert.deepEqual(Y.applyEdits(d2, moved)[0].cues, ['soft'])
  assert.equal(Y.applyEdits(Y.detectSections('[Chorus]\n夜'), { '夜#1': { kind: 'verse' } })[0].name, '') // 種類を変えたら、元の見出しの名前は使わない
})

const out = (s, o, e, opt) => Y.renderLyrics(DB, sel(o), Y.applyEdits(Y.detectSections(song(s)), e || {}), opt || {})
test('演出：サビ全部と、最後のサビだけを分けられる', () => {
  const a = out('v1 c v2 c b c', { sectionFX: { lastchorus: ['keyup'] } }).text
  assert.equal(a.match(/key change up/g).length, 1); assert.match(a, /\[Final Chorus: key change up\]/)
  assert.equal(out('v1 c v2 c', { sectionFX: { chorus: ['keyup'] } }).text.match(/\[Chorus: key change up\]/g).length, 2)
  assert.equal(out('v1 c v2 c', { sectionFX: { lastchorus: ['keyup'] } }).text.match(/\[Chorus: key change up\]/g).length, 1)
})
test('演出：入れられなかったものは知らせる。間奏として足すこともできる', () => {
  const o = { genres: ['jpop'], sectionFX: { bridge: ['nodrums'] } }, r = out('v1 c v2 c', o)
  assert.deepEqual(r.missing.map(m => m.sec), ['bridge']); assert.doesNotMatch(r.text, /Bridge/)
  const c = problems(o, { missing: r.missing })[0]; assert.equal(c.id, 'missing-bridge')
  const r2 = out('v1 c v2 c', C.applyFix(sel(o), c.fixes[0]).sel)
  assert.match(r2.text, /\[Bridge: no drums\]\n\n\[Chorus\]/); assert.equal(r2.missing.length, 0)
})
test('演出：楽器ソロは歌に重ねず、歌の後ろに置く。イントロ・アウトロは自動で足す', () => {
  assert.match(out('v1 c', { sectionFX: { chorus: ['solo'] } }).text, /\[Chorus\]\n[^[]+\n\n\[Instrumental Solo\]/)
  assert.match(out('v1 c', { sectionFX: { outro: ['nodrums'] } }).text, /\[Outro: no drums\]$/)
  assert.match(out('v1 c', {}).text, /^\[Intro\]/); assert.doesNotMatch(out('v1 c', {}, {}, { intro: false }).text, /Intro/)
})
test('歌詞が無くても、選んだ演出は骨組みとして出る', () => {
  const r = Y.renderLyrics(DB, sel({ sectionFX: { prechorus: ['meter78'], chorus: ['meter44back'] } }), [])
  assert.ok(r.template); assert.match(r.text, /\[Pre-Chorus: switch to 7\/8 time\]\n\n\[Chorus: back to 4\/4 time\]/); assert.equal(r.needless44, false)
  assert.equal(Y.renderLyrics(DB, sel({}), []).text, '')
})
test('声の指示：男女と歌い方を、1つの言い方にまとめる', () => {
  const k = Y.detectSections(song('v1 c')).blocks.map(b => b.key), r = out('v1 c', {}, { [k[0]]: { who: 'female', cues: ['soft'] }, [k[1]]: { who: 'both', cues: ['belt', 'band'] } }).text
  assert.match(r, /\[Verse 1: soft female vocal\]/); assert.match(r, /\[Chorus: male and female vocals together, powerful, full band comes in\]/)
})
test('デュエット：行の頭の「男：」「（女）」を目印に変え、言葉は残す', () => {
  const r = Y.renderLyrics(DB, sel({}), Y.applyEdits(Y.detectSections('男：夜の街を\n女：歩いた\n\n（ふたり）もう戻れない\nふたり：手を振った\n男の子が笑う\n女性：ねえ'), {}))
  assert.match(r.text, /\[Male vocal\]\n夜の街を\n\[Female vocal\]\n歩いた/); assert.match(r.text, /\[Both vocals\]\nもう戻れない\n手を振った\n男の子が笑う\n\[Female vocal\]\nねえ/)
  assert.deepEqual(r.usedWho.sort(), ['both', 'female', 'male'])
  const d = Y.detectSections(song('v1 p c v2 p c')), e = Y.suggestWho(Y.applyEdits(d, {}), { [d.blocks[0].key]: { who: 'male' } })
  assert.deepEqual(Y.applyEdits(d, e).map(x => x.who), ['male', 'male', 'both', 'male', 'female', 'both'])
})
test('同じ区切りの中の、両立しない指示を見つけて直せる', () => {
  const isFx = id => !!W.FX_CUE[id], k = Y.detectSections(song('v1 c')).blocks[1].key
  const run = q => Y.renderLyrics(DB, q, Y.applyEdits(Y.detectSections(song('v1 c')), q.lyricEdits))
  for (const [a, b] of W.CUE_CLASH) {
    for (const x of [a, b]) assert.ok(isFx(x) || W.CUES.some(c => c.id === x), x)
    const s = sel({ genres: ['jpop'], sectionFX: { chorus: [a, b].filter(isFx) }, lyricEdits: { [k]: { cues: [a, b].filter(x => !isFx(x)) } } }), r = run(s)
    assert.equal(r.clash.length, 1, a + b)
    const c = problems(s, { cueClash: r.clash }).find(x => x.id.startsWith('cue-'))
    for (const f of c.fixes) assert.equal(run(C.applyFix(s, f).sel).clash.length, 0, a + b + f.label)
  }
})
test('レシピの演出は、角かっこに入る', () => {
  const r = DB.recipes.find(x => x.id === 'progodd'), t = out('v1 p c v2 p c', { ...r.set, singer: null, sectionFX: r.set.sfx })
  assert.match(t.text, /\[Pre-Chorus: switch to 7\/8 time, tension builds\]/); assert.match(t.text, /\[Chorus: back to 4\/4 time, massive drop\]/); assert.deepEqual([t.clash, t.missing], [[], []])
})
test('空・空白だけ・とても長い歌詞でも止まらない', () => {
  for (const t of ['', '  \n\n ', '\n[Intro]\n']) Y.renderLyrics(DB, sel({}), Y.applyEdits(Y.detectSections(t), {}))
  const t0 = Date.now()
  Y.detectSections(Array.from({ length: 120 }, (_, i) => `${i}番目の歌詞が続く夜\nまだ終わらない${i * 7}`).join('\n\n'))
  Y.detectSections(Array.from({ length: 300 }, (_, i) => `行${i}の言葉${i * 13}`).join('\n'))
  assert.ok(Date.now() - t0 < 1500, '遅い ' + (Date.now() - t0))
})

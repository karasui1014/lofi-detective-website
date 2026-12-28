// 「歪ませて」「低めの男性」「後半だんだん」「どーん」。言い方の種類ごとに読めるかと、頼みごとと除外が食い違わないか
import test from 'node:test'
import assert from 'node:assert/strict'
import { FULL, W, C, WV, WS, K, wish, sel } from './load.mjs'
import { createRequire } from 'node:module'
const P = createRequire(import.meta.url)('../picks-core.js'), SECS = FULL.sections.concat(W.LAST_CHORUS_ROW).map(s => s.id)

const seen = w => [...w.p.unread, ...w.p.unused, ...w.p.info].map(x => x.word).join(' / ')
const unread = w => w.p.unread.map(x => x.word).join(' / ')
const line = (w, tag) => w.lyrics.split('\n').find(l => l.startsWith('[' + tag)) || ''

/* ---------- 先に再現した弱点（いただいた6つと、同じ種類の別の言い方） ---------- */
// [文, スタイルに入る英語, スタイルにも除外にも入ってはいけない英語]
const SAY = [
  ['ディスコとロックを混ぜた、夜のドライブ曲。ギターは歪ませて', [/distorted guitar/]], ['歪んだベースのロック', [/distorted fuzz bass/]], ['ギャンギャン鳴るギターのロック', [/distorted guitar/]],
  ['ベースをうならせて', [/growling bass/]], ['ドラムはズンズン響かせて', [/pounding drums/, /reverberant drums/]], ['声をこもらせて', [/muffled lo-fi vocals/]], ['ハイハットを細かく刻むトラップ', [/rolling hi-hats/]],
  ['ギターをザクザク刻むメタル', [/rhythm guitar/]], ['ピアノをぽろぽろ', [/sparse piano/]], ['三味線をかき鳴らす和風ロック', [/strummed shamisen/]], ['サックスを泣かせてほしい', [/crying expressive saxophone/]],
  ['BPM90くらいで重たいドラムのヒップホップ、声は低めの男性', [/heavy hard-hitting drums/, /deep male vocals/, /90 BPM/], [/\bdark\b/]],
  ['高めの女性の声', [/high-pitched female vocals/i]], ['太くて低い男性の声のブルース', [/deep full-bodied male vocals/]], ['細い声の女性ボーカル', [/delicate thin female vocals/i]], ['女性の低い声がいい', [/deep female vocals/i]], ['声は高めの男の人のロック', [/high-pitched male vocals/]],
  ['低い声がいい', [/deep low-register vocals/i]], ['かすれた女性ボーカルのジャズ', [/raspy husky female vocals/]], ['子どもの高い声で歌う童謡', [/high-pitched child vocals/]], ['子どもたちの合唱', [/children's choir/i]], ['男声合唱のオーケストラ', [/male choir/]], ['低音の男性コーラスが入るゴスペル', [/deep male backing vocals/]],
  ['不穏なホラーゲームのボス戦、後半だんだん狂っていく', [/ominous/, /increasingly chaotic and unhinged in the second half/]], ['だんだん音が増えていくアンビエント', [/gradual emotional build/]],
  ['50年代のロカビリー', [/1950s/, /rockabilly/]], ['インドの民族音楽、シタールとタブラ', [/World music/, /sitar/, /tabla/]], ['モンゴルのホーミー', [/throat singing/]], ['スペインのギターで情熱的なフラメンコ', [/flamenco/]]
]
test('質感・声の高さ・流れ・民族音楽の言い方が、スタイルの英語になる', () => {
  for (const [t, yes, no = []] of SAY) {
    const w = wish(t)
    for (const re of yes) assert.match(w.tags, re, `${t} → ${w.tags}`)
    for (const re of no) assert.doesNotMatch(w.tags, re, `${t} → ${w.tags}`)
    assert.equal(unread(w), '', `${t} に、読めなかった言葉が残る：${unread(w)}`)
  }
})
test('曲の途中の話は、歌詞の角かっこの、その場所に入る', () => {
  const FLOW = [
    ['静かなピアノから始まって、サビでオーケストラがどーんと来る', { Intro: /quiet and sparse, grand piano/, Chorus: /full orchestra, powerful/ }], ['サビでバーンと開ける感じのJ-POP', { Chorus: /opens up wide/ }], ['ラスサビでドカンと盛り上がる応援歌', { 'Final Chorus': /powerful, full force/ }],
    ['不穏なホラーゲームのボス戦、後半だんだん狂っていく', { Bridge: /increasingly chaotic/, 'Final Chorus': /increasingly chaotic/ }], ['前半は弾き語り、後半からバンドが入る', { Intro: /solo performance/, Bridge: /full band comes in/ }],
    ['サビ前で一瞬止まるEDM', { 'Pre-Chorus': /brief silence right before the chorus/ }], ['最後だけアカペラになるバラード', { Outro: /a cappella/ }], ['途中からテンポが速くなるロック', { Bridge: /double-time/ }], ['落ちサビは声だけ、ラスサビで全員入ってドーンと', { Bridge: /a cappella/, 'Final Chorus': /full band comes in/ }]
  ]
  for (const [t, want] of FLOW) { const w = wish(t); for (const [tag, re] of Object.entries(want)) assert.match(line(w, tag), re, `${t} → ${w.lyrics}`); assert.equal(unread(w), '', `${t}：${unread(w)}`) }
  assert.doesNotMatch(wish('後半戦のアニメ').lyrics, /Bridge:/, '「後半戦」は、曲の場所ではない')
})
test('「〜したくない」「〜しすぎないで」「あんまり〜しないで」「〜は苦手」を、逆に読まない', () => {
  const NO = [
    ['うるさくしたくない、カフェ向けのジャズ', /aggressive|energetic/], ['悲しくなってほしくない卒業ソング', /melancholic/], ['子どもっぽくしたくないクリスマスソング', /children/i], ['暗いのはいやだ、明るいポップ', /\bdark\b/], ['暗くなりすぎないで、失恋の歌', /\bdark\b/],
    ['あんまり激しくしないで、ロックは好き', /aggressive|energetic|distort/], ['デスボイスは苦手、でもメタルが好き', /growled/], ['電子音は苦手なので生楽器で', /synth/], ['ラップはやめて、歌だけのヒップホップ', /\brap\b/], ['ギターは歪ませないで、きれいな音のシティポップ', /distort/],
    ['派手にしすぎないで、おしゃれなハウス', /flashy/], ['ドラムとベースはいらない。アコギで静かに', /drum|bass/], ['シャウトは入れないで', /shout/], ['声は低くしないで、女性ボーカル', /deep/], ['ラップは入れたくないヒップホップ', /\brap\b/]
  ]
  for (const [t, re] of NO) { const w = wish(t); assert.doesNotMatch(w.tags, re, `${t} → ${w.tags}`); assert.doesNotMatch(w.lyrics, re, `${t} → ${w.lyrics}`) }
  assert.match(wish('デスボイスは苦手、でもメタルが好き').ex.text, /growled/); assert.match(wish('ギターは歪ませないで、シティポップ').ex.text, /distorted guitar/); assert.match(wish('ドラムとベースはいらない。アコギで静かに').ex.text, /drums, bass/)
  assert.match(seen(wish('発音は苦手')), /発音/, '知らない言葉を断られたら、除外に入れていないことを知らせる')
})
test('中黒・スペース・「の」の入った名前を、割って読まない', () => {
  const NAME = ['エド・シーラン', 'ビリー・アイリッシュ', 'マイケル・ジャクソン', 'テイラー スウィフト', 'となりのトトロ', '鬼滅の刃', 'ファイナルファンタジー', 'Mr.Children', '頭文字D', '緑黄色社会']
  for (const n of NAME) for (const tail of ['みたいな曲', 'っぽい曲', 'のような曲']) {
    const w = wish(n + tail)
    assert.ok(w.p.unused.some(u => u.word === n), `${n}${tail} → ${seen(w)}`); assert.deepEqual([w.p.sel.genres, w.p.sel.inst, w.p.sel.moods], [[], [], []], `${n}${tail} の一部を、ジャンルや楽器と読まない`)
  }
  assert.ok(wish('ギター・カホン・ベースの曲').p.sel.inst.length, '楽器を並べた中黒は、名前ではない')
})
test('言葉の途中で切らない', () => {
  for (const [t, word] of [['初雪の夜に聴きたい、切ないバラード', '初'], ['初夏の風みたいに爽やか', '初'], ['夏の花火大会の帰り道', '大会'], ['失恋の歌', '失'], ['晩夏の曲', '晩'], ['吹雪の曲', '吹'], ['雨宿りの曲', '宿']]) assert.ok(!wish(t).p.unread.some(u => u.word === word || u.word.startsWith(word)), `${t} → ${unread(wish(t))}`)
})
test('「背の高い男の子」「テンションの高い声」は、声の高さではない', () => {
  for (const t of ['背の高い男の子の話', 'テンション高い曲', '質の高い曲', 'テンポ低めのロック']) assert.deepEqual(wish(t).p.sel.tones, [], t)
})

/* ---------- 頼みごとと除外の食い違いを、機械的にたしかめる ---------- */
const asked = w => { // 利用者が頼んで、スタイルか歌詞に入ったもの（仮に選んだものは入れない）
  const s = w.s, rows = w.p.rows.filter(r => !r.guess), by = (l, id) => l.find(x => x.id === id)
  return rows.flatMap(r => r.kind === 'inst' ? [by(C.allInst(FULL), r.value).tag] : r.kind === 'mood' ? [by(FULL.moods, r.value).tag] : r.kind === 'free' ? [r.value] : []).concat(Object.values(s.sectionNotes || {}).flat().filter(x => !/^no\b/.test(x)))
}
const fight = w => { const ex = w.ex.text.split(', ').filter(Boolean); return ex.flatMap(x => [...asked(w), ...w.tags.split(', ')].filter(a => !/^no /.test(a) && (C.hasPhrase(a.toLowerCase(), x.toLowerCase()) || C.clash(x, a))).map(a => `除外「${x}」×「${a}」`)) }
const NOUN = { guitar: 'ギター', bass: 'ベース', drums: 'ドラム', synth: 'シンセ', piano: 'ピアノ', strings: 'ストリングス', brass: 'ブラス', voice: '声', hats: 'ハイハット' }
const VERB = { '切り刻む': '切り刻んで', '歪ませる': '歪ませて', 'きれいな音': 'きれいな音で', 'うならせる': 'うならせて', 'ズンズン響く': 'ズンズン', '重い音': '重くして', '強く激しい音': '激しくして', '控えめな音': '控えめに', 'やわらかい音': '柔らかく', '壊れたような音': '壊れた感じで', 'こもらせる': 'こもらせて', '響かせる': '響かせて', '刻む': '刻んで', 'かき鳴らす': 'かき鳴らして', '速弾き': '速弾きで', '泣くような音': '泣かせて', 'キラキラした音': 'キラキラさせて', '一粒ずつ鳴らす': 'ぽろぽろ', '厚く重ねる': '厚く重ねて', '引き締まった音': 'タイトに', '太い音': '太くして', '低く深い音': '低く', 'うねらせる': 'うねらせて', '大きく前に出す': '目立たせて' }
test('総当たり：どの楽器にどの質感を頼んでも、どのジャンルでも、除外がそれを消さない', () => {
  let n = 0; const bad = []
  for (const q of WS.QUALITY) {
    assert.ok(VERB[q.ja], `言い方の見本が無い：${q.ja}`)
    for (const [k, noun] of Object.entries(NOUN)) {
      if (!q.to[k]) continue
      const alone = wish(`${noun}は${VERB[q.ja]}`), en = q.to[k]
      if (!/^\w+:/.test(en) && !(k === 'voice' && /低/.test(q.ja))) assert.match(alone.tags.toLowerCase(), new RegExp(en.toLowerCase()), `${noun}は${VERB[q.ja]} → ${alone.tags}`)
      for (const g of FULL.genres) { const w = wish(`${g.label.replace(/[（(].*/, '').split('/')[0]}で、${noun}は${VERB[q.ja]}`); n++; const f = fight(w); if (f.length) bad.push(`${g.id} ${noun}は${VERB[q.ja]}：${f.join(' ')}`) }
    }
  }
  assert.ok(n > 5000, `組み合わせ ${n}`); assert.deepEqual(bad.slice(0, 20), [], `${bad.length} 件`)
})
test('総当たり：知っている言葉すべてと、全ジャンルで、頼んだものが除外に入らない', () => {
  const bad = []
  for (const e of K.ENTRIES) for (const g of ['', 'EDM、', 'メタル、', 'アンビエント、', 'フォーク、', 'ローファイ、', '演歌、']) { const w = wish(`${g}${e.w}の曲`), f = fight(w); if (f.length) bad.push(`${g}${e.w}：${f.join(' ')}`) }
  assert.deepEqual(bad.slice(0, 30), [], `${bad.length} 件`)
})
test('総当たり：断った言葉は、どの断り方でも、スタイルに入らない', () => {
  const HOW = ['は苦手', 'は入れないで', 'はいらない', 'はやめて', 'にしたくない', 'は避けたい', 'にしないで', 'っぽくしないで', 'は嫌い', 'なしで'], bad = []
  const words = [['メタル', /metal/i], ['ラップ', /\brap\b/i], ['ピアノ', /piano/i], ['サックス', /sax/i], ['シンセ', /synth/i], ['ギター', /guitar/i], ['オートチューン', /auto-?tune/i], ['デスボイス', /growl/i], ['シタール', /sitar/i], ['演歌', /enka/i], ['レゲエ', /reggae/i], ['三味線', /shamisen/i], ['口笛', /whistl/i], ['合唱', /choir/i], ['オーケストラ', /orchestra/i]]
  for (const [t, re] of words) for (const h of HOW) { const w = wish(`明るいJ-POP、${t}${h}`); if (re.test(w.tags)) bad.push(`${t}${h} → ${w.tags}`) }
  assert.deepEqual(bad, [])
})
test('声の高さは、共有リンクの往復でも残る。古いリンクや保存には無くてもよい', () => {
  const s = sel({ genres: ['jrock'], singer: 'male', tones: ['low', 'thick'] }), url = P.encodeShare(s, {})
  assert.deepEqual(P.decodeShare(FULL, url, SECS, {}).sel.tones, ['low', 'thick'])
  assert.deepEqual(P.cleanSelection(FULL, { genres: ['jrock'], singer: 'male' }, SECS).tones, [])
  assert.deepEqual(P.cleanSelection(FULL, { singer: 'male', tones: ['low', 'high', '<b>', 3] }, SECS).tones, ['low'])
})
test('声の高さは、画面の形でも残り、「高め」と「低め」は同時に選べない', () => {
  const w = wish('低めの男性の声のロック'); assert.deepEqual(w.p.sel.tones, ['low'])
  assert.deepEqual(wish('歌なしで、低い声').p.sel.tones, [])
  for (const t of W.TONES) assert.equal(W.TONES.find(x => x.id === t.clash).clash, t.id)
})

test('急に終わる・機械っぽい声・ホイッスルが読める。断ったら入れない', () => {
  assert.match(wish('アニメのオープニングみたいに、最後は急に終わる').lyrics, /\[Outro: abrupt ending\]/)
  assert.match(wish('急に終わるパンク').tags, /abrupt ending/)
  assert.doesNotMatch(wish('急に終わらない、静かなジャズ').tags, /abrupt/)
  assert.match(wish('声は機械っぽく、早口で').tags, /vocoder/)
  assert.match(wish('ホイッスルと手拍子が入った元気な曲').tags, /whistle blasts/)
  assert.deepEqual([...wish('失恋したばっかりの男が歌うブルース').p.unread].map(x => x.word), [], '言葉の切れ端を出さない')
})

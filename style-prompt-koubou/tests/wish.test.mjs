// 「どんな曲にしたい？」の読み取り。言い方の試験集（A〜D・F）と、自分で足した言い方
import test from 'node:test'
import assert from 'node:assert/strict'
import { FULL, DB, W, C, WV, K, wish, sel } from './load.mjs'

const has = (l, ...v) => v.every(x => l.includes(x))
/** 画面に出る「読めなかった・使わなかった」の全部 */
const leftover = p => [...p.unread, ...p.unused, ...p.info].map(x => x.word).join(' / ')

/* ---------- A. 部分一致の取り違え ---------- */
const A = [
  ['スラップベースが効いた曲', { inst: ['slapb'], quality: null, free: [] }], ['スラップで', { inst: ['slapb'], free: [] }],
  ['ハンドクラップを入れた曲', { inst: ['handclap'], free: [] }], ['クラップを入れて', { inst: ['handclap'], free: [] }],
  ['トラップ', { genres: ['trap'], quality: null, free: [] }], ['トラップビートの曲', { genres: ['trap'], free: [] }],
  ['ラッパを鳴らして', { inst: ['trumpet'], free: [] }], ['バロック', { genres: ['classical'] }],
  ['心のブロック', { genres: [], moods: [], inst: [] }], ['鍵をアンロック', { genres: [], inst: [] }], ['ロックダウンの日々', { genres: [], inst: [] }], ['テクノロジーの歌', { genres: [] }],
  ['ファンのための曲', { genres: [] }], ['ブルーの空', { not: ['blues'] }], ['ブルーライト', { genres: [] }],
  ['夜行バス', { genres: [], inst: [], moods: [] }], ['バス停', { inst: [] }], ['データベース', { inst: [] }], ['ベースボール', { inst: [] }], ['ベースキャンプ', { inst: [], genres: [] }],
  ['ドラム缶', { inst: [], genres: [] }], ['ポップコーン', { genres: [] }], ['メタルフレームの眼鏡', { genres: [] }], ['ソウルメイト', { genres: [], quality: null }], ['タイヤがパンク', { genres: [] }],
  ['エモい曲', { moods: ['bittersweet'], not: ['jrock'] }], ['寂しい', { moods: ['melancholic'] }], ['さびしい', { moods: ['melancholic'] }], ['サビしい', { moods: ['melancholic'] }]
]
test('A：似ているだけの言葉を、取り違えない', () => {
  for (const [text, want] of A) {
    const { p } = wish(text)
    for (const k of Object.keys(want)) {
      if (k === 'not') { for (const g of want.not) assert.ok(!p.sel.genres.includes(g), `${text} → ${p.sel.genres}`); continue }
      assert.deepEqual(p.sel[k], want[k], `${text} の ${k}`)
    }
    assert.deepEqual(p.flow, [], `${text} を曲の場所と読まない`)
  }
  for (const t of ['データベース', 'ポップコーン', 'テクノロジーの歌', '夜行バス', 'ロックダウンの日々']) assert.ok(leftover(wish(t).p), `${t} は、読めなかったと伝える`)
})

/* ---------- B. 声 ---------- */
test('B：歌う人と、贈る相手や物語の人を分ける', () => {
  const singer = { '彼女に贈る歌を、男の声で': 'male', '少女漫画みたいな恋の歌': null, '男の子に向けた応援歌': null, '女性ボーカルではなく男性': 'male', '女性より男性がいい': 'male', '男女どちらでも': null, 'ささやくような女性の声': 'female',
    '低い声の男性が歌う演歌': 'male', '女の子がかわいく歌うポップ': 'girl', '女性の声でも男性の声でもいい': null, '男女で歌うラブソング': 'duet', '男女デュエットのシティポップ': 'duet', '女性デュエットのポップ': 'female', '女性ボーカルと男性ラップの掛け合い': 'duet', 'ボーカルは男性で、ロック': 'male', '美女と野獣みたいな曲': null, '歌なしのジャズ': 'inst', '長女に贈る歌': null }
  for (const [t, v] of Object.entries(singer)) assert.equal(wish(t).p.sel.singer, v, t)
  assert.equal(wish('ささやくような女性の声').p.sel.quality, 'breathy')
  assert.match(wish('シャウトする').tags, /shouted vocals/)
  assert.match(wish('ラップを入れて').tags, /rap vocals/, '男女が分からなくても、ラップは残る')
  assert.equal(wish('優しい女性の声のバラード').p.sel.quality, 'gentle', '「優しい声」は声の感じ')
  assert.deepEqual(wish('優しいバラード').p.sel.moods, ['peaceful'], '「優しい曲」はムード')
})

/* ---------- C. 流れ ---------- */
test('C：曲の一部の話を、曲全体に広げない', () => {
  const a = wish('最初は静かで、最後のサビで爆発するロック')
  assert.ok(!a.p.sel.moods.includes('peaceful')); assert.deepEqual(a.p.sel.genres, ['jrock'])
  assert.match(a.lyrics, /\[Intro[^\]]*quiet/); assert.match(a.lyrics, /\[Final Chorus[^\]]*explosive/)
  const b = wish('切ないけど、最後は温かくなる')
  assert.deepEqual(b.p.sel.moods, ['melancholic']); assert.match(b.lyrics, /\[(?:Final Chorus|Outro)[^\]]*warm/)
  assert.match(wish('だんだん速くなるケルト').tags, /gradually speeding up/); assert.equal(wish('だんだん速くなるケルト').p.sel.tempoWord, null)
  assert.deepEqual(wish('最後だけ転調').p.sel.sectionFX, { lastchorus: ['keyup'] })
  const c = wish('Aメロはドラムなしのロック')
  assert.deepEqual(c.p.sel.sectionFX.verse, ['nodrums']); assert.deepEqual(c.p.sel.excludeExtra, []); assert.doesNotMatch(c.ex.text, /drums/)
  const d = wish('静かに始まって、だんだん盛り上がるバラード')
  assert.equal(d.p.sel.dyn, 'build'); assert.deepEqual(d.p.sel.moods, []); assert.match(d.lyrics, /\[Intro[^\]]*quiet/)
  const e = wish('イントロはオルゴール、最後はピアノだけで終わる')
  assert.deepEqual(e.p.sel.inst, []); assert.deepEqual(e.p.sel.sectionNotes, { intro: ['music box'], outro: ['piano only'] })
  assert.deepEqual(wish('間奏にサックスソロが入るシティポップ').p.sel.sectionNotes, { bridge: ['saxophone solo'] })
  assert.equal(wish('一日の終わりに聴く静かなジャズ').p.flow.length, 0, '「一日の終わり」は曲の場所ではない')
})

/* ---------- D. 身近な頼み方 ---------- */
test('D：身近な頼み方から、使える下書きになる', () => {
  const g = t => wish(t).p.sel
  assert.ok(['ballad', 'jpop'].includes(g('結婚式で流す感動的な曲').genres[0])); assert.ok(g('結婚式で流す感動的な曲').moods.includes('hopeful'))
  assert.ok(g('運動会で流れそうな元気な曲').bpm >= 125); assert.ok(g('運動会で流れそうな元気な曲').moods.includes('uplifting'))
  assert.deepEqual(g('子ども向けの楽しい歌').genres, ['kids']); assert.deepEqual(g('子ども向けの楽しい歌').moods, ['playful'])
  assert.deepEqual(g('雨の日のカフェで流れるボサノバ').genres, ['bossa'])
  const wa = g('和風ロック。三味線と尺八'); assert.deepEqual(wa.genres, ['jrock', 'wafu']); assert.ok(has(wa.inst, 'shamisen', 'shakuhachi'))
  const rnb = wish('洋楽みたいな女性ボーカルのR&B'); assert.deepEqual(rnb.p.sel.genres, ['rnb']); assert.equal(rnb.p.sel.singer, 'female'); assert.deepEqual(rnb.p.unused, [])
  const yn = wish('「君の名は。」みたいな疾走感のあるバンド曲')
  assert.deepEqual(yn.p.sel.genres, ['jrock']); assert.ok(yn.p.sel.moods.includes('energetic')); assert.equal(yn.p.unused.find(u => u.name).word, '君の名は。'); assert.doesNotMatch(yn.tags + yn.ex.text, /君|name/)
  assert.ok(has(g('ホラーっぽい不気味な曲').moods, 'haunting'))
  assert.deepEqual(g('眠れる曲').genres, ['ambient']); assert.ok(g('眠れる曲').bpm < 70)
  assert.equal(g('作業用BGM').singer, 'inst'); assert.deepEqual(g('8ビットのゲーム音楽').genres, ['chiptune'])
})

/* ---------- 自分で足した言い方 ---------- */
test('足した言い方：打ち消し・主役のジャンル・速さ・名前', () => {
  const g = t => wish(t).p.sel
  assert.deepEqual(g('雨の夜に聴く、切ないけど前向きな女性ボーカルのポップ').moods, ['melancholic', 'uplifting'])
  assert.deepEqual(g('ジャズっぽいヒップホップ').genres, ['hiphop', 'jazz'], '後ろが主役')
  assert.deepEqual(g('ロックバラード').genres, ['ballad', 'jrock'])
  assert.deepEqual(g('ギターなしのEDM').excludeExtra, ['guitar']); assert.deepEqual(g('トラップじゃなくてローファイ').genres, ['lofi'])
  assert.deepEqual(g('暗すぎない、落ち着いたR&B').moods, ['chill']); assert.deepEqual(g('激しくないロック').moods, []); assert.ok(g('激しくないロック').bpm < g('ロック。激しく').bpm)
  assert.deepEqual(g('ピアノがないと寂しいのでピアノを入れて').inst, ['piano'])
  assert.equal(g('BPM128の四つ打ちハウス').bpm, 128); assert.equal(g('テンポ90くらいのR&B').bpm, 90); assert.equal(g('BPM999').bpm, null)
  assert.equal(g('３拍子のワルツ').meter, '34'); assert.equal(g('7/8拍子のプログレ').meter, '78'); assert.equal(g('80年代のシンセウェーブ').era, '80s')
  assert.deepEqual(g('海外のロック').genres, ['rock']); assert.deepEqual(g('K-POPみたいな曲').genres, ['kpop']); assert.deepEqual(g('アニメのオープニング').genres, ['anison'])
  assert.deepEqual(g('an upbeat rock song with no guitar').excludeExtra, ['guitar']); assert.equal(g('sad female vocal lofi hip hop').singer, 'female')
  for (const [t, n] of [['米津玄師っぽい曲', '米津玄師'], ['中島みゆきのような力強い歌', '中島みゆき'], ['あいみょんみたいなアコギの曲', 'あいみょん'], ['YOASOBI風のポップ', 'YOASOBI'], ['ずっと真夜中でいいのに。みたいな曲', 'ずっと真夜中でいいのに。']]) assert.equal(wish(t).p.unused.find(u => u.name)?.word, n, t)
  assert.deepEqual(g('1、切ない。2、明るい。3、楽しい。4、暗い').moods.length, 3); assert.ok(wish('切ない、明るい、楽しい、暗い曲').p.unused.some(u => u.word === '暗い'))
  assert.match(leftover(wish('2番だけピアノにしてほしい').p), /ピアノ/)
  const only = wish('ピアノだけの静かなバラード'); assert.deepEqual(only.p.sel.inst, ['piano']); assert.match(only.tags, /solo piano/)
  for (const t of ['', '   ', 'うどん', 'あああああ', '!!!', '🎵🎵', '\n\n']) { const { p } = wish(t); assert.ok(p.empty, JSON.stringify(t)); assert.deepEqual(p.sel.genres, []) }
  assert.ok(wish('ロック'.repeat(500)).p.sel.genres[0] === 'jrock', '長い文でも止まらない')
})

/* ---------- F と、作りの決まり ---------- */
const MANY = [...A.map(x => x[0]), ...K.EXAMPLES, '夏の終わりの海辺で聴きたい、さわやかだけど少し寂しい男性ボーカルのシティポップ', '壮大なオーケストラ。ラスボス戦', '重低音のきいたダークなトラップ', '泣けるけど踊れる曲', '春の卒業式で歌う合唱曲', '子どもの合唱が入るクリスマスソング',
  '80年代のシンセウェーブ、夜の高速道路をドライブする感じ', '透明感のある女性ボーカルで、失恋した夜に泣けるバラード', '祭りっぽいEDM', 'ローファイ、チル、雨', 'イントロなしで、いきなりサビから始まるアニソン', '眠れる曲', '作業用BGM', '結婚式で流す感動的な曲', '犬の散歩をしながら口ずさめる曲']
test('F：同じ言葉を並べない。読んだ言葉は、使うか、使わなかったと伝える', () => {
  for (const t of MANY) {
    const { p, tags, text } = wish(t), w = C.splitPieces(tags).map(x => x.trim().toLowerCase())
    assert.equal(new Set(w).size, w.length, `${t} → ${tags}`)
    const shown = [...p.rows.flatMap(r => r.words), ...p.flow.flatMap(f => f.items.map(i => i.word)), ...p.out.map(o => o.word), ...p.unused.map(u => u.word), ...p.info.map(u => u.word)].join(' ')
    for (const h of K.readWish(t).hits) assert.ok(shown.includes(h.word) || h.place, `${t}：「${h.word}」が、どこにも出てこない`)
    assert.doesNotMatch(tags + text, /[ぁ-んァ-ヶ一-龠]/, t); assert.doesNotMatch(tags + text, /undefined|null|NaN|_/, t)
    assert.ok(tags.length <= 1000)
  }
})
test('静かな曲を頼まれたら、速い言葉を書かず、「slow tempo」も断らない（全ジャンル）', () => {
  for (const w of ['のんびりした', '静かな', 'ゆったりした', '落ち着いた']) for (const g of FULL.genres) {
    const r = wish(`${w}${g.label}`), t = `${w}${g.label} → ${r.tags} / ${r.ex.text}`
    assert.doesNotMatch(r.tags, /\b(?:fast|upbeat|driving|double-time|massive|high-energy)\b/, t)
    assert.doesNotMatch(r.ex.text, /slow tempo/, t); assert.deepEqual(C.checkConflicts(FULL, r.s, r.b, { limits: { style: 1000, lyrics: 5000 }, styleLength: 1 }).filter(x => /bpm|tempo/.test(x.id)), [], t)
    if (r.p.sel.genres[0] === g.id) assert.ok(r.p.sel.bpm < 124 && r.p.sel.bpm <= g.bpm[2], t)
  }
  const s = sel({ genres: ['jrock'], moods: ['peaceful'], bpm: 172, tempoWord: 'fast' }), c = C.checkConflicts(FULL, s, C.buildParts(FULL, s, {}), { limits: { style: 1000, lyrics: 5000 }, styleLength: 1 })
  assert.ok(c.some(x => x.id === 'tempo-calm'), '手で逆向きに選んだときは知らせる'); assert.match(wish('疾走感のあるロック').tags, /fast/); assert.doesNotMatch(wish('激しいメタル').tags, /fast|slow/, '頼まれていない速さの言葉は書かない')
  assert.ok(wish('速くないロック').p.sel.bpm < 130); assert.ok(wish('激しくないメタル').p.sel.bpm < 140)
})
test('アニメのエンディングは、オープニングの英語にしない', () => {
  for (const t of ['日常系アニメのエンディング', 'アニソンのエンディングみたいな曲', 'アニメのEDっぽい曲']) { const r = wish(t); assert.match(r.tags, /^Anime ending theme/, t); assert.deepEqual(r.p.flow, [], t) }
  assert.match(wish('アニメのOP').tags, /opening/); assert.deepEqual(wish('バラード、エンディングは静かに').p.flow.map(f => f.secs), [['outro']])
})
test('歌なしの言い方を、いろいろ読む。似た言い方は取り違えない', () => {
  for (const t of ['歌はいりません。ジャズ', '歌詞は要りません', '歌詞はなしで、静かなピアノ曲', 'ボーカルは要らない、ロック', '楽器だけのジャズ', '歌わないで。ジャズのBGM', '歌は不要です', '歌は入れないでください', '歌なし', '歌がないジャズ', '演奏だけ', '声はなしで', '歌はなくていいです']) {
    const r = wish(t); assert.equal(r.p.sel.singer, 'inst', t); assert.match(r.tags, /instrumental, no vocals/i, t); assert.match(r.ex.text, /vocals/, t); assert.deepEqual(r.p.unread, [], t)
  }
  for (const t of ['演歌はいりません', '高い声は入れないで', '和楽器だけの曲', '女性の声はいらない', '応援歌はいらない', '声もかわいい曲']) assert.notEqual(wish(t).p.sel.singer, 'inst', t)
})
test('読めない言葉は、まるごと見せる。途中で切らず、黙って捨てない', () => {
  const un = t => wish(t).p.unread.map(x => x.word), names = t => wish(t).p.unused.filter(x => x.name).map(x => x.word)
  for (const [t, want] of [['でちょっとダサい感じの曲', ['ダサい']], ['ぴょんぴょんする曲', ['ぴょんぴょん']], ['もやもやした曲', ['もやもや']], ['おじいちゃんの三回忌の曲', ['三回忌']], ['印象的な曲', ['印象的']], ['降り続く雪', ['降り続く']], ['うどんはいりません', ['うどん']], ['ロックじゃなくてジャズ', []], ['ピアノはいりません', []]]) assert.deepEqual(un(t), want, t)
  assert.deepEqual(names('Mrs. GREEN APPLEみたいなポップ'), ['Mrs. GREEN APPLE']); assert.deepEqual(names('SEKAI NO OWARIみたいなポップ'), ['SEKAI NO OWARI'])
  for (const [t, re] of [['うるさいロック', /aggressive/], ['しみじみした曲', /nostalgic/], ['うっとりする曲', /romantic/], ['けだるい曲', /chill/], ['どっしりした曲', /heavy solid groove/], ['ひんやりした曲', /cool crisp/], ['文化祭の曲', /energetic/], ['だんだん盛り上がる曲', /build/]]) { const r = wish(t); assert.match(r.tags, re, t); assert.deepEqual(r.p.unread, [], t) }
  assert.match(wish('渋いおじさんの声のブルース').tags, /husky male/); assert.equal(wish('男女の掛け合いのポップ').p.sel.singer, 'duet'); assert.equal(wish('シティポップ、女性').p.sel.singer, 'female')
})
test('鐘とギターは、頼まれた種類の英語にする', () => {
  for (const [t, en] of [['お寺の鐘', 'Japanese temple bell'], ['除夜の鐘', 'Japanese temple bell'], ['教会の鐘', 'church bells'], ['鐘の音', 'bells']]) assert.deepEqual(wish(t).p.sel.free, [en], t)
  for (const [t, id] of [['フォークソング、ギター中心', 'aguitar'], ['カントリーのギター', 'aguitar'], ['ボサノバ、ギターで', 'nylong'], ['ガットギター', 'nylong'], ['ハードロックのギター', 'distg']]) assert.ok(wish(t).p.sel.inst.includes(id), `${t} → ${wish(t).p.sel.inst}`)
})
test('断ったムードは、場面の言葉からも選ばない。はっきり書いてあれば選ぶ', () => {
  for (const t of ['悲しくない別れの歌', '泣けない失恋ソング', '寂しくない別れの曲']) assert.ok(!wish(t).p.sel.moods.includes('melancholic'), t)
  assert.ok(wish('別れの歌').p.sel.moods.includes('melancholic')); assert.ok(wish('悲しくないけど切ない曲').p.sel.moods.includes('melancholic')); assert.deepEqual(wish('明るくも暗くもない曲').p.sel.moods, [])
  assert.deepEqual(wish('明るくも暗くもない曲').p.unused.map(x => x.word), ['明るくもない', '暗くもない'])
})
test('「〇〇を間奏に」も、間奏の話と読む', () => {
  for (const [t, en] of [['サックスソロを間奏に', /saxophone solo/], ['ギターソロを間奏に', /guitar solo/], ['ストリングスを間奏に', /strings/]]) { const p = wish(t).p; assert.deepEqual(p.flow.map(f => f.secs[0]), ['bridge'], t); assert.match(p.flow[0].items[0].en, en, t); assert.deepEqual(p.sel.inst, [], t) }
})
test('使っている id は、すべて選択肢にある。元のデータは変えない', () => {
  const ids = { genre: FULL.genres, mood: DB.moods, singer: DB.singers, quality: DB.voiceQualities, tempo: DB.tempoPresets, inst: C.allInst(FULL), prod: DB.productions, era: DB.eras, dyn: DB.dynamicsOpts, meter: DB.meters, groove: DB.grooves }
  for (const [eff, words, loc] of WV.LEX) for (const e of eff.split(' ')) {
    const m = /^([a-z]+)\??:(.+)$/.exec(e); if (!m) { assert.ok(e === '-' || e === '!', e); continue }
    const l = ids[m[1] === 'q' ? 'quality' : m[1] === 'add' ? 'inst' : m[1]]; if (l) assert.ok(l.some(x => x.id === m[2]), `${e}（${words.slice(0, 20)}）`)
    if (m[1] === 'gen') assert.ok(WV.GEN[m[2]] && WV.PLAIN_GEN[m[2]], e); if (m[1] === 'info') assert.ok(WV.INFO[m[2]], e)
    if (loc) assert.match(loc, /^loc:/)
  }
  const inst = new Set(ids.inst.map(x => x.id)), all = [...Object.values(WV.CALM_INST), ...Object.values(WV.HIGH_INST), ...Object.values(WV.STAPLE), ...Object.values(WV.BASE), WV.TEXTURE].flat(); for (const v of all) assert.ok(inst.has(v), v)
  assert.equal(new Set(FULL.genres.map(g => g.id)).size, FULL.genres.length); assert.equal(inst.size, ids.inst.length, '楽器の id は重ならない'); assert.equal(DB.genres.length, 30)
  const shown = W.GENRE_GROUPS.flatMap(x => x[1]); assert.deepEqual([...shown].sort(), FULL.genres.map(g => g.id).sort(), '全部のジャンルが、どれか1つの見出しに入る')
})
test('同じ文なら、いつも同じ答え。画面の例は、全部まるごと読める', () => {
  for (const t of MANY) assert.deepEqual(wish(t).p, wish(t).p)
  for (const t of K.EXAMPLES) { const { p } = wish(t); assert.ok(p.sel.genres.length && !p.unread.length && !p.unused.length, `${t}：${leftover(p)}`) }
})
test('速い（全部のジャンル × ムードを、読んで文にするまで）', () => {
  const t0 = Date.now(); for (const g of FULL.genres) for (const m of DB.moods) wish(`${m.label}な${g.label}`)
  assert.ok(Date.now() - t0 < 6000)
})

// 「〜ていない」「〜くない」「〜以外」「〜なし」。断った音を、そのまま注文しないか（頼みと逆にしない）
// 言い方を並べるだけでは、語順や活用が少し変わったときに逆になる。だから「言葉 × 相手 × 活用 × 語順」の総当たりにしてある
import test from 'node:test'
import assert from 'node:assert/strict'
import { FULL, W, C, WS, K, wish } from './load.mjs'

const all = w => `${w.tags} | ${w.lyrics.replace(/\bno [a-z -]+/g, '')}`.toLowerCase()
const shown = w => [...w.p.out, ...w.p.unused, ...w.p.unread, ...w.p.info].map(x => x.word).join(' / ')
const line = (w, tag, n = 0) => w.lyrics.split('\n').filter(l => l.startsWith('[' + tag))[n] || ''

const NOUN = { guitar: 'ギター', bass: 'ベース', drums: 'ドラム', synth: 'シンセ', piano: 'ピアノ', strings: 'ストリングス', brass: 'ブラス', voice: '声', hats: 'ハイハット', all: '音' }
/* 質感ごとの、断り方の活用。動詞は「〜ていない・〜てない・〜ない」、形容詞は「〜くない」 */
const DENY = {
  '切り刻む': ['切り刻んでいない', '切り刻んでない', '切り刻まない'], '歪ませる': ['歪んでいない', '歪んでない', '歪ませていない', '歪ませてない', '歪ませない', '歪まない', '歪みのない', 'ギャンギャンしていない'], 'きれいな音': ['きれいじゃない', 'クリーンではない', '澄んでいない'],
  'うならせる': ['うなっていない', 'うなってない', 'うならせない', 'うならない', 'ブリブリしていない'], 'ズンズン響く': ['ズンズンしない', 'ズンズンしていない', 'ズシズシしてない'], '重い音': ['重くない', '重たくない', '重くはない', '重くなっていない', 'ヘヴィじゃない'],
  '強く激しい音': ['激しくない', '強くない', '荒くない', '荒々しくない', 'ガンガンしていない', '激しくしていない'], '控えめな音': ['控えめじゃない', '控えめではない'], 'やわらかい音': ['軽くない', '柔らかくない', '薄くない'], '壊れたような音': ['壊れていない', '壊れてない', '壊れたようではない'],
  'こもらせる': ['こもっていない', 'こもってない', 'こもらない', 'こもらせない', 'こもらせていない'], '響かせる': ['響いていない', '響いてない', '響かない', '響かせない', '響かせていない', 'リバーブをかけていない', 'リバーブがかかってない', 'エコーをかけない'],
  '刻む': ['刻んでいない', '刻んでない', '刻まない', 'ザクザクしていない'], 'かき鳴らす': ['かき鳴らさない', 'かき鳴らしていない', 'かき鳴らしてない'], '速弾き': ['速弾きしない', '速弾きじゃない', '速弾きをしていない', '速弾きのない'], '泣くような音': ['泣いていない', '泣いてない', '泣かせない'],
  'キラキラした音': ['キラキラしていない', 'キラキラしてない', 'キラキラしない', 'きらびやかじゃない'], '一粒ずつ鳴らす': ['ぽろぽろしていない', 'ポロポロしない'], '厚く重ねる': ['重ねていない', '重ねてない', '重ねない', '重なっていない', '分厚くない', '厚くない', '広がらない'],
  '引き締まった音': ['乾いていない', 'タイトじゃない', 'ドライではない', '生っぽくない'], '太い音': ['太くない', '図太くない', '太くなってない'], '低く深い音': ['低くない', '深くない'], 'うねらせる': ['うねっていない', 'うねらせない', 'うねってない'], '大きく前に出す': ['大きくない', '前に出ていない', '前に出てない', '前に出ない', '目立っていない', '主役ではない']
}
const EN = en => ({ 'inst:distg': /distort/, 'inst:cleang': /clean electric/, 'quality:clear': /crystal|clear/ })[en] || new RegExp(en.replace(/^\w+:/, ''))

test('総当たり：断った質感を、どの楽器・どの活用・どの語順でも、注文しない。楽器そのものは残す', () => {
  const bad = []; let n = 0
  for (const q of WS.QUALITY) {
    assert.ok(DENY[q.ja], `断り方の見本が無い：${q.ja}`)
    for (const v of DENY[q.ja]) for (const [k, noun] of Object.entries(NOUN)) {
      if (!q.to[k]) continue
      for (const t of [`${v}${noun}の曲`, `${v}${noun}のロック`, `${noun}が${v}曲`, `${noun}は${v}で`, `${noun}の${v}ジャズ`, `あまり${v}${noun}`]) {
        // 「きれいじゃないギターのロック」は、ジャンルの定番でクリーンになることがないので、同じ見張りでよい
        n++; const w = wish(t), got = all(w)
        const soft = /^あまり/.test(t) && /^inst:distg$/.test(q.to[k]) // 「あまり歪んでいない」は、少しだけ歪ませる
        if (EN(q.to[k]).test(got) && !(q.to[k] === 'inst:distg' && /強/.test(q.ja) && /distort/.test(all(wish(t.replace(v, '')))))) bad.push(`${t} → ${got}`)
        if (!soft && !new RegExp(v.slice(0, 2)).test(shown(w))) bad.push(`${t}：断ったことを、どこにも見せていない → ${shown(w)}`)
        if (['guitar', 'bass', 'drums', 'synth', 'piano', 'strings', 'brass'].includes(k) && !C.hasPhrase(got, W && { guitar: 'guitar', bass: 'bass', drums: 'drums', synth: 'synth', piano: 'piano', strings: 'strings', brass: 'brass' }[k])) bad.push(`${t}：楽器まで消えた → ${got}`)
      }
    }
  }
  assert.ok(n > 3000, `組み合わせ ${n}`); assert.deepEqual(bad.slice(0, 40), [], `${bad.length} / ${n} 件`)
})
test('総当たり：「〜すぎないで」は、強いほうの英語にしない。質感を読んだときは、そう伝える', () => {
  const TOO = { '切り刻む': '切り刻み', '歪ませる': '歪ませ', 'うならせる': 'うならせ', '重い音': '重', '強く激しい音': '激し', '壊れたような音': '壊れ', 'こもらせる': 'こもり', '響かせる': '響き', '刻む': '刻み', '泣くような音': '泣き', 'キラキラした音': 'キラキラし', '厚く重ねる': '重ね', '太い音': '太', 'うねらせる': 'うねり', '大きく前に出す': '目立ち' }, bad = []
  for (const q of WS.QUALITY) if (TOO[q.ja]) for (const [k, noun] of Object.entries(NOUN)) if (q.to[k]) for (const t of [`${noun}は${TOO[q.ja]}すぎないで`, `${noun}が${TOO[q.ja]}すぎない曲`, `${TOO[q.ja]}すぎない${noun}の曲`, `${noun}は${TOO[q.ja]}過ぎないように`, `${noun}が${TOO[q.ja]}すぎるのは苦手`]) {
    const w = wish(t); if (EN(q.to[k]).test(all(w))) bad.push(`${t} → ${all(w)}`); if (!shown(w) && !/lightly overdriven/.test(w.tags)) bad.push(`${t}：伝えていない`)
  }
  assert.deepEqual(bad.slice(0, 30), [], `${bad.length} 件`)
})
test('断られた言葉に付いている形容も、注文しない。頼んでいる言葉は残す', () => {
  const a = wish('うるさいロックは苦手だけど、女性ボーカルのポップ'); assert.doesNotMatch(a.tags, /aggressive|rock/); assert.match(a.tags, /female vocals/)
  const b = wish('明るいロックじゃなくてジャズ'); assert.doesNotMatch(b.tags, /uplifting|rock/i); assert.match(b.tags, /Jazz/)
  const c = wish('三味線は入れるけど和風にしすぎないで'); assert.match(c.tags, /shamisen/i); assert.doesNotMatch(c.tags, /Japanese orchestral/)
  const d = wish('コーラスが重なっていないアカペラ'); assert.doesNotMatch(d.tags, /harmon/)
})
test('総当たり：断った声の高さ・太さを、注文しない。性別は残す', () => {
  const TONE = { low: ['低く', /deep|low-register/], high: ['高く', /high-pitched/], thick: ['太く', /full-bodied/], thin: ['細く', /thin/] }, WHO = { '女性': /female/, '男性': /(?<!fe)male/, '女の人': /female/, '': null }, bad = []; let n = 0
  for (const [, [k, en]] of Object.entries(TONE)) for (const no of ['ない', 'はない', 'しない', 'していない', 'ならない', 'なくて']) for (const [who, sex] of Object.entries(WHO)) {
    const kk = no === 'なくて' ? k.slice(0, -1) + 'くなくて' : k + no
    for (const t of who ? [`声が${kk}${who}ボーカル`, `${kk}${who}の声`, `${who}の声は${kk}`, `${who}ボーカルが${kk}ロック`, `${kk}声の${who}`, `${who}ボーカル、声は${kk}`] : [`${kk}声`, `声は${kk}`, `ボーカルは${kk}曲`]) {
      n++; const w = wish(t); if (en.test(all(w))) bad.push(`${t} → ${all(w)}`)
      if (sex && !sex.test(all(w))) bad.push(`${t}：性別が消えた → ${all(w)}`)
      const head = kk[0]; if (!shown(w).includes(head)) bad.push(`${t}：断ったことを見せていない`)
      for (const u of [...w.p.out, ...w.p.unused]) if (!t.includes(u.word)) bad.push(`${t}：元の文に無い引用「${u.word}」`)
    }
  }
  assert.deepEqual(bad.slice(0, 30), [], `${bad.length} / ${n} 件`)
})
test('総当たり：歌詞の角かっこにも、断った流れ・勢い・ソロが入らない', () => {
  const AT = ['サビで', '後半', '最後は', '途中で', '間奏で', 'ラスサビで', 'Bメロで', ''], bad = []; let n = 0
  const ACT = [
    [/power|explos|full force/, ['どーんと来ない', 'どーんと来ないで', 'ドカンと盛り上がらない', 'バーンと鳴らさないで', 'ドンと来てほしくない', '爆発しない', '爆発させないで', '弾けない', '一気に盛り上がらない', '全開にしないで']], [/soaring|wide/, ['ぶわっと広がらない', 'ぶわっとしないで']],
    [/full stop|sudden/, ['止まらない', '一瞬止まらないで', '音が止まらない', 'ストップしない', '無音にならない']], [/key change/, ['転調しない', '転調しないで', '転調はしない', '転調なし', '転調させないで', '転調はいらない', 'キーが上がらない']],
    [/soaring|explos|build/, ['盛り上がらない', '盛り上がらずに', '盛り上げないで', '盛り上がってほしくない']], [/fade/, ['フェードアウトしない', 'フェードアウトはしないで', 'フェードアウトなし']], [/a cappella/, ['アカペラにしない', 'アカペラにならない', 'アカペラなし']],
    [/chaotic|unhinged/, ['だんだん狂っていかない', 'だんだん狂わない', 'だんだん壊れていかないで', '徐々に狂ってほしくない']], [/speeding|double/, ['だんだん速くならない', 'だんだん加速しない', '速くならない', '速くしないで']], [/slowing|half/, ['だんだん遅くならない', '徐々に遅くしないで', '遅くならない', 'ゆっくりにならない']],
    [/darker|\bdark\b/, ['だんだん暗くならない', 'だんだん暗くしないで']], [/build|intensif|layers/, ['だんだん盛り上がらない', 'だんだん激しくならない', 'だんだん音が増えない', '徐々に音が増えていかない']], [/calming|quiet/, ['だんだん静かにならない', '急に静かにならないで', '静かにならない']],
    [/guitar solo/, ['ギターソロなし', 'ギターソロはいらない', 'ギターソロを入れない', 'ギターソロは入れないで', 'ギターソロのない', 'ギターのソロが入っていない', 'ギターソロは苦手']], [/drums? solo/, ['ドラムソロなし', 'ドラムソロはやめて']], [/piano solo/, ['ピアノソロなし', 'ピアノソロは使わない']], [/saxophone solo/, ['サックスソロ抜き', 'サックスソロは不要']]
  ]
  for (const [re, says] of ACT) for (const s of says) for (const at of AT) for (const end of ['', '曲', 'バラード']) {
    if (/で$|ずに$/.test(s) && end) continue
    n++; const t = `${at}${s}${end}`, w = wish(t); if (re.test(all(w))) bad.push(`${t} → ${all(w)}`)
    if (!shown(w).includes(s.slice(0, 2)) && !w.p.flow.length) bad.push(`${t}：断ったことを見せていない → ${shown(w)}`)
  }
  assert.deepEqual(bad.slice(0, 40), [], `${bad.length} / ${n} 件`)
  assert.match(wish('ギターソロなし').ex.text, /guitar solo/); assert.match(line(wish('間奏のギターソロはいらない'), 'Bridge'), /no guitar solo/)
})
test('総当たり：知っている楽器・ジャンル・歌い方を、どの断り方でも、注文しない', () => {
  const HOW = ['が入っていない曲', 'の入ってない曲', 'を使っていない曲', 'を使わない曲', 'が鳴っていない曲', 'のない曲', 'じゃない曲', 'ではなくてほかの曲', 'を入れずに', 'を入れてほしくない'], bad = []
  for (const e of K.ENTRIES) {
    const f = e.eff.find(x => !x.weak && ['inst', 'gen', 'genre', 'free'].includes(x.k)); if (!f || e.blank || e.w.includes("が") || /[いくるたて]$|ない/.test(e.w)) continue
    const en = f.k === 'inst' ? C.allInst(FULL).find(x => x.id === f.v).tag : f.k === 'genre' ? FULL.genres.find(x => x.id === f.v).tag : f.v
    for (const h of HOW) { const w = wish(e.w + h); if (C.hasPhrase(all(w), en.toLowerCase())) bad.push(`${e.w}${h} → ${w.tags}`) }
  }
  assert.deepEqual(bad.slice(0, 40), [], `${bad.length} 件`)
})
test('断りに見えて、ほしいという言い方は、断りと読まない', () => {
  for (const [t, re] of [['ギターが歪んでなくちゃだめなロック', /distorted guitar/], ['歪ませないとつまらないからギターは歪ませて', /distorted guitar/], ['ピアノがないと寂しい', /piano/], ['ピアノがなくては始まらない', /piano/], ['ドラムは重くなきゃいやだ', /heavy hard-hitting drums/], ['デスボイスも嫌いじゃない', /growled/],
    ['だんだん速くなって止まらない曲', /speeding up/], ['サビは盛り上がるしかない', /explosive/], ['終わらない夏のロック', /J-rock/], ['切ないピアノ', /melancholic/], ['はかない恋の歌', /bittersweet/], ['ギターは歪んでいてほしい', /distorted guitar/],
    ['ベースが聞こえないのは嫌、ファンク', /bass/], ['ピアノ抜きにはしないで', /piano/], ['ドラムはなくさないで', /drums/], ['ピアノを消さないで残して', /piano/], ['ギターを抜かないで', /guitar/]]) { const w = wish(t); assert.match(w.tags, re, `${t} → ${w.tags}`); assert.doesNotMatch(w.ex.text, /distorted|piano|growl/, t) }
  const may = wish('ピアノがなくてもいい'); assert.equal(may.ex.text, ''); assert.equal(may.tags, '')
})
test('「ピアノ以外はいらない」は、ピアノだけ。「ピアノ以外の曲」は、決めつけずに知らせる', () => {
  for (const [noun, re] of [['ピアノ', /solo piano/], ['ギター', /solo .*guitar/], ['ドラム', /solo drums/], ['アコギ', /solo acoustic guitar/], ['サックス', /solo saxophone/], ['三味線', /solo shamisen/]]) for (const no of ['以外の楽器はいらない', '以外の楽器は使わないで', '以外いらない', '以外なし', '以外は入れないで', '以外の音は入れない', '以外は一切いらない', '以外は使っていない曲', 'だけで、ほかの楽器はいらない']) {
    const w = wish(noun + no); assert.match(w.tags, re, `${noun}${no} → ${w.tags}`); assert.deepEqual(w.p.sel.excludeExtra, [], `${noun}${no}`); assert.equal(shown(w), '', `${noun}${no} → ${shown(w)}`)
  }
  const two = wish('ピアノとストリングス以外は使わないで'); assert.deepEqual(two.p.sel.inst, ['piano', 'strings']); assert.deepEqual(two.p.sel.excludeExtra, [])
  for (const t of ['ピアノ以外の曲', 'ピアノ以外で', 'ドラム以外も入れて']) { const w = wish(t); assert.equal(w.ex.text, '', t); assert.deepEqual(w.p.sel.inst, [], t); assert.match(shown(w), /以外/, t) }
  assert.match(wish('演歌以外なら何でもいい').ex.text, /enka/); assert.equal(wish('女性ボーカル以外で').p.sel.singer, null); assert.equal(wish('女性の声以外はいらない').p.sel.singer, 'female')
})
test('デュエットの声の高さは、それぞれの人に1つずつ付ける', () => {
  const F = ['女性', '女の人'], M = ['男性', '男の人'], T = { '低い': 'deep', '高い': 'high-pitched', '太い': 'full-bodied', '細い': 'delicate thin' }
  for (const f of F) for (const m of M) for (const [a, x] of Object.entries(T)) for (const [b, y] of Object.entries(T)) {
    const a1 = a.slice(0, -1), b1 = b.slice(0, -1)
    for (const t of [`${a}声の${f}と${b}声の${m}のデュエット`, `${b}声の${m}と${a}声の${f}のデュエット`, `${f}ボーカルが${a1}め、${m}ボーカルが${b1}めのデュエット`, `${m}ボーカルが${b1}め、${f}ボーカルが${a1}めのデュエット`, `${f}が${a}声、${m}が${b}声のデュエット`, `男女のツインボーカルで、${m}は${b1}め、${f}は${a1}め`, `男女デュエットで、${f}は${a1}く、${m}は${b1}く`]) {
      const w = wish(t); assert.match(w.tags, /^Male and female duet vocals/, `${t} → ${w.tags}`); assert.ok(w.tags.includes(`${x} female voice`) && w.tags.includes(`${y} male voice`), `${t} → ${w.tags}`)
      assert.doesNotMatch(w.tags, /two (?:fe)?male|deep high|high-pitched deep/, t); assert.equal(shown(w), '', `${t} → ${shown(w)}`)
    }
  }
  assert.match(wish('男性デュエットのロック').tags, /two male vocalists/); assert.match(wish('男女のツインボーカルで、男性は低め').tags, /deep male voice/)
})
test('一部だけの指定を、ほかの部分や曲全体に広げない', () => {
  const a = wish('2番のサビだけ転調して、最後は静かに終わる'); assert.doesNotMatch(a.tags + a.lyrics, /key change/); assert.match(shown(a), /2番のサビだけ：転調/); assert.match(line(a, 'Outro'), /quiet/)
  const b = wish('サビ以外は静かに'); assert.deepEqual(b.p.sel.moods, []); assert.deepEqual(b.p.sel.genres, []); assert.match(line(b, 'Verse 1'), /quiet/); assert.equal(line(b, 'Chorus'), '[Chorus]'); assert.equal(line(b, 'Final Chorus'), '[Final Chorus]')
  const c = wish('サビはうるさくしないで、静かに歌い上げる'); assert.match(line(c, 'Chorus'), /quiet/); assert.equal(c.tags, ''); assert.match(shown(c), /サビ：うるさくしないで/)
  const d = wish('ドラムは後半だけ'); assert.equal(d.tags, ''); assert.match(line(d, 'Bridge'), /drums/); assert.equal(line(d, 'Verse 1'), '[Verse 1]')
  const e = wish('イントロなしでいきなりサビから始まる曲'); assert.equal(e.lyrics.match(/starts with the chorus/g).length, 1); assert.match(line(e, 'Intro'), /starts with the chorus/)
  const f = wish('最後のサビ以外は静かに'); assert.equal(f.tags, ''); assert.match(shown(f), /以外/)
  assert.deepEqual(wish('サビでドラムを入れないで、女性ボーカルのロック').p.sel.singer, 'female', '区切りのあとの、曲全体の話までは広げない')
})
test('「歪ませすぎないで」は、ロックでも強い歪みにしない。知らせと、選んだものが食い違わない', () => {
  for (const g of ['ロック', '軽めのロック', 'メタル', 'アニソン', 'ポップ', '']) for (const s of ['ギターを歪ませすぎないで', 'ギターは歪ませすぎない', 'ギターはあまり歪ませないで', '歪ませすぎないギターで']) { const w = wish(`${s}、${g}`); assert.match(w.tags, /lightly overdriven guitar/, `${s}${g}`); assert.deepEqual(w.p.sel.inst.filter(x => x === 'distg'), [], `${s}${g}`); assert.equal(shown(w), '', `${s}${g} → ${shown(w)}`) }
})
test('小さな読み違い：夜の高速・男性の弾き語り・テンポの変化・空白のある名前・だけ歪ませて', () => {
  for (const t of ['1980年代のシティポップ、夜の高速', '高速を走る車で聴くポップ', '深夜の高速で聴きたい曲']) { const w = wish(t); assert.doesNotMatch(w.tags, /fast|15\d BPM/, `${t} → ${w.tags}`) }
  assert.match(wish('高速ビートのテクノ').tags, /fast/)
  const a = wish('ギターだけ歪ませて、ベースはクリーンに'); assert.doesNotMatch(a.tags, /solo/); assert.match(a.tags, /distorted guitar.*clean smooth bass/)
  const b = wish('70年代フォーク、男性の弾き語り'); assert.equal(b.p.sel.singer, 'male'); assert.equal(shown(b), '')
  const c = wish('BPM120から140に上がる'); assert.match(c.tags, /120 BPM, gradually speeding up to 140 BPM/); assert.equal(shown(c), ''); assert.match(wish('テンポ140から90に落とす').tags, /slowing down to 90 BPM/); assert.equal(wish('BPM90から始まるヒップホップ').p.sel.bpm, 90)
  for (const n of ['藤井 風', '宇多田 ヒカル', '椎名 林檎']) for (const s of ['みたいな曲', 'っぽいR&B', 'のような歌']) assert.ok(wish(n + s).p.unused.some(u => u.name && u.word === n), `${n}${s} → ${shown(wish(n + s))}`)
  assert.equal(wish('雨の 夜みたいな曲').p.unused.filter(u => u.name).length, 0)
})
test('「〜なくていい」「高い声は苦手」「爆発しないで、ずっと淡々と」を、取りこぼさない', () => {
  const a = wish('ギターは歪んでなくていい、アルペジオで'); assert.match(a.tags, /arpeggios, clean electric guitar/); assert.doesNotMatch(a.tags, /overdriven|distort/)
  const b = wish('女の子の高い声は苦手、落ち着いた低めで'); assert.match(b.ex.text, /high-pitched vocals/); assert.doesNotMatch(b.tags, /high-pitched/)
  for (const t of ['女の子の高い声は苦手、落ち着いた低めで', '高い声じゃなくて、低めで', '高い声より低めが好き']) assert.match(wish(t).tags, /deep low-register vocals/, t)
  assert.doesNotMatch(wish('甲高い声はいや。ドラムは低めで').tags, /vocals/)
  const c = wish('サビで爆発しないで、ずっと淡々と'); assert.match(c.tags, /steady/i); assert.doesNotMatch(all(c), /explosive/)
})

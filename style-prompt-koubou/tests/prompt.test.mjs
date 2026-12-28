// スタイル欄・除外欄・設定・矛盾の確認。 node --test style-prompt-koubou/tests/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { DB, DICT, TECH, W, C, FACTS, sel, make, problems } from './load.mjs'

const insts = C.allInst(DB)
/* 組み立て側の表を借りず、ここで別に数える。除外の語を、語の並びとしてスタイルから探す */
const words = s => s.toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim()
const within = (a, b) => (' ' + words(a) + ' ').includes(' ' + words(b) + ' ')
const fights = m => m.ex.terms.filter(t => t !== 'vocals' && m.b.parts.some(p => within(p.tag, t) || within(t, p.tag)))

/* 英語としての形。1つでも崩れていたら、理由を返す */
function shape({ tags, text, ex }) {
  const bad = []
  for (const [n, s] of [['タグ', tags], ['文章', text], ['除外', ex.text]]) {
    if (/undefined|null|NaN|\[object/.test(s)) bad.push(n + ':こわれた値')
    if (/[^\x20-\x7e]/.test(s)) bad.push(n + ':英語でない字')
    if (/ {2}|,,|, ,| ,|^,|,$|\.\.|,\./.test(s)) bad.push(n + ':区切り')
    if (/\b([a-z]+) \1\b/i.test(s)) bad.push(n + ':同じ語が続く')
    if (s.length > 1000) bad.push(n + ':長い')
  }
  const list = tags.toLowerCase().split(', ')
  if (new Set(list).size !== list.length) bad.push('タグ:重複 ' + list.filter((x, i) => list.indexOf(x) !== i))
  if (text && !text.endsWith('.')) bad.push('文章:終わり')
  const an = text.match(/\ba (?=[aeio])(?!eu|one|uni)\w+|\ban (?![aeiou8]|EDM|R&B|FM)\w+|\ban (?:eu|uni)\w+|\ba (?:EDM|80|8-)\w*/gi)
  if (an) bad.push('文章:冠詞 ' + an)
  for (const x of text ? text.split(/(?<=\.) /) : []) if (!/^[A-Z0-9]/.test(x)) bad.push('文章:小文字で始まる ' + x)
  const lead = text.split('. ')[0].toLowerCase().match(/[a-z]{4,}/g) || [], twice = lead.filter((w, i) => lead.indexOf(w) !== i && !['with', 'voice', 'rock', 'orchestral'].includes(w)) // J-rock と punk rock のように、ジャンル名そのものが同じ語をふくむ組はある
  if (twice.length) bad.push('文章:1文に同じ語 ' + twice)
  return bad
}
const all = (list, f) => { const bad = []; let n = 0; for (const o of list) { n++; const m = make(o); const b = shape(m).concat(fights(m).map(t => '除外と打ち消し ' + t)); if (b.length) bad.push(JSON.stringify(o) + ' ' + b.join(' / ') + '\n  ' + m.tags + '\n  ' + m.text + '\n  X ' + m.ex.text) ; if (f) f(m, o) } assert.equal(bad.length, 0, `${n}通りのうち${bad.length}通り\n` + bad.slice(0, 6).join('\n')); return n }

test('30ジャンル × 20ムード × 声7種（歌なしをふくむ）', () => {
  const list = DB.genres.flatMap(g => DB.moods.flatMap(m => DB.singers.map(s => ({ genres: [g.id], moods: [m.id], singer: s.id }))))
  assert.equal(all(list, (m, o) => { if (o.singer === 'inst') assert.equal(m.ex.terms[0], 'vocals') }), 4200)
})
test('ジャンル2つの順序つき870通り × 声あり・歌なし', () => {
  const list = DB.genres.flatMap(a => DB.genres.filter(b => b !== a).flatMap(b => [null, 'inst', 'female'].map(singer => ({ genres: [a.id, b.id], singer }))))
  all(list, (m, o) => { if (o.singer === 'inst') assert.equal(m.ex.terms[0], 'vocals') })
})
test('30ジャンル × 38楽器：自分で選んだ楽器を、除外欄が消さない', () => all(DB.genres.flatMap(g => insts.map(i => ({ genres: [g.id], inst: [i.id] })))))
test('ムード2つ・3つの組み合わせ', () => all(DB.moods.flatMap((a, i) => DB.moods.slice(i + 1).flatMap((b, j) => [['jpop'], ['wafu'], ['ballad', 'enka'], []].flatMap(genres => [{ genres, moods: [a.id, b.id] }, { genres, moods: [a.id, b.id, DB.moods[(i + j + 5) % 20].id].filter((x, k, l) => l.indexOf(x) === k) }])))))
test('声 × 声質 × 拍子 × ノリ × テンポ', () => all(DB.singers.flatMap(s => DB.voiceQualities.flatMap(q => DB.meters.flatMap(m => DB.grooves.flatMap(g => [null, ...DB.tempoPresets].map(t => ({ genres: ['jazz'], singer: s.id, quality: q.id, meter: m.id, groove: g.id, tempoWord: t && t.id, bpm: t && t.bpm }))))))))
test('ジャンル × 仕上がり × 年代 × 展開', () => all(DB.genres.flatMap(g => DB.productions.flatMap(p => DB.eras.flatMap(e => DB.dynamicsOpts.map(d => ({ genres: [g.id], prod: p.id, era: e.id, dyn: d.id })))))))
test('ジャンルなし・1つだけの選択でも、文になる', () => {
  const one = [{}, ...DB.moods.map(m => ({ moods: [m.id] })), ...DB.singers.map(s => ({ singer: s.id })), ...insts.map(i => ({ inst: [i.id] })), ...DB.keys.map(k => ({ key: k.id })), ...DB.meters.map(m => ({ meter: m.id })), ...DB.grooves.map(g => ({ groove: g.id })), ...DB.productions.map(p => ({ prod: p.id })), ...DB.eras.map(e => ({ era: e.id })), ...DB.dynamicsOpts.map(d => ({ dyn: d.id })), { bpm: 120 }]
  all(one); assert.equal(make({}).tags, ''); assert.equal(make({}).text, '')
})

test('おまかせで足す言葉と、選択肢のすべてに、日本語の意味と文章版がある', () => {
  for (const g of DB.genres) { assert.ok(W.GENRE[g.id], g.id); assert.ok(W.AUTO_PROD[g.prod], g.prod); for (const i of g.inst) assert.ok(W.AUTO_JA[i], i) }
  for (const p of DB.productions) if (p.tag) assert.ok(W.PROD[p.id]); for (const e of DB.eras) if (e.tag) assert.ok(W.ERA[e.id]); for (const d of DB.dynamicsOpts) if (d.tag) assert.ok(W.DYN[d.id])
  for (const q of DB.voiceQualities) assert.ok(W.QUALITY[q.id] || W.QUALITY_AFTER[q.id]); for (const f of DB.sectionFX) assert.ok(W.FX_CUE[f.id])
  for (const q of DB.consult) for (const o of q.opts) if (o.apply.extra) assert.ok(W.CONSULT[o.apply.extra])
  for (const g of DB.genres) for (const p of make({ genres: [g.id], moods: ['dreamy'], singer: 'duet' }).b.parts) assert.match(p.ja, /[ぁ-んァ-ヶ一-龠]|^J-|^R&B$|^EDM$|BPM/, p.tag)
})
test('レシピ12種：タグ版の並びが、これまでと同じ（読みにくかった2つだけ直した）', () => {
  const out = Object.fromEntries(DB.recipes.map(r => [r.id, make({ ...r.set, sectionFX: { ...(r.set.sfx || {}) } }).tags]))
  assert.equal(out.nightdrive, 'Japanese city pop, nostalgic and romantic, clear expressive female vocals, 104 BPM, in A minor, warm Rhodes electric piano, slap bass, clean electric guitar, warm analog production, 80s retro style, steady hypnotic groove')
  assert.equal(out.progodd, 'J-rock, mysterious and energetic, instrumental, no vocals, 150 BPM, in C-sharp minor, syncopated rhythm, driving distorted guitar, bright synth lead, punchy drums, punchy modern mix, gradual emotional build, mid-song time signature changes')
  assert.match(out.studylofi, /^Lo-fi hip hop, chill, warm and cozy, instrumental/) // 前は "chill and warm and cozy"
  assert.match(out.wafuepic, /^Epic Japanese orchestral, mysterious, layered/)     // 前は epic が2回
  for (const r of DB.recipes) assert.deepEqual(problems({ ...r.set, sectionFX: { ...(r.set.sfx || {}) } }).filter(c => c.level === 'warn').map(c => c.text), [], r.label)
})
test('辞典の英語は、1文字も変えずにそのまま入る（タグ版・文章版とも）', () => {
  const raw = [...DICT.map(e => e.englishPrompt), ...TECH.map(e => 'trombone with ' + e.originalPrompt)]
  for (const x of raw) for (const o of [{ genres: ['jpop'], singer: 'female' }, {}, { singer: 'male', quality: 'husky' }]) { const m = make({ ...o, extras: [x] }); assert.ok(m.tags.includes(x), m.tags); assert.ok(m.text.includes(x), m.text) }
  assert.equal(make({ genres: ['jpop'], singer: 'female', extras: ['female vocals (breathy)'] }).tags.match(/female vocals/g).length, 1)
})
test('おまかせは、選んだものとぶつかる言葉を足さない', () => {
  assert.doesNotMatch(make({ genres: ['house'], meter: '34' }).tags, /four-on/); assert.doesNotMatch(make({ genres: ['citypop'], era: '90s' }).tags, /80s/); assert.doesNotMatch(make({ genres: ['enka'], singer: 'inst' }).tags, /kobushi/)
  assert.doesNotMatch(make({ genres: ['gospel'], moods: ['dark'] }).tags, /uplifting/); assert.doesNotMatch(make({ genres: ['jpop'], excludeExtra: ['drums'] }).tags, /drums/)
  assert.doesNotMatch(make({ genres: ['jpop'], extras: ['chopped breakbeat drums'] }).tags, /punchy drums/)
  assert.match(make({ genres: ['edm', 'acoustic'] }).tags, /supersaw synth.*acoustic guitar/) // 2つ目の持ち味も入る
  assert.doesNotMatch(make({ genres: ['ballad', 'ambient'] }).ex.text, /(^|, )(drums|percussion)(,|$)/)     // 2つ目の除外が、主軸の定番を消さない
})

const ids = l => l.map(c => c.id), names = l => l.map(c => c.id.split(':')[0])
/** 「直す」を押すたびに、その知らせが消え、別の「ぶつかっている」が増えない */
function fixAll(o, ctx = {}, id) {
  const before = problems(o, ctx), hit = before.filter(c => (id ? c.id.startsWith(id) : c.level === 'warn'))
  assert.ok(hit.length, '見つかるはずの知らせが無い: ' + JSON.stringify(o) + ids(before))
  for (const c of hit) { assert.ok(c.fixes.length, c.id); for (const f of c.fixes) {
    const r = C.applyFix(sel(o), f); if (r.rest.length) continue
    const c2 = { ...ctx }; if (f.ops.some(x => x[0] === 'clearWho')) delete c2.usesWho
    const after = problems(r.sel, c2)
    assert.ok(!ids(after).includes(c.id), `${c.id}「${f.label}」で消えない`); assert.deepEqual(after.filter(a => a.level === 'warn' && !ids(before).includes(a.id)).map(a => a.text), [], f.label)
  } }
  return hit
}
test('矛盾：打ち消し合うムードを全部見つけ、直せる', () => { for (const [a, b] of DB.moodConflicts) fixAll({ genres: ['jpop'], moods: [a, b] }, {}, `mood-${a}-${b}`) })
test('矛盾：ジャンルに合わない速さ（30ジャンル）', () => {
  for (const g of DB.genres) { fixAll({ genres: [g.id], bpm: g.bpm[1] + 30 }, {}, 'bpm-genre'); assert.ok(!ids(problems({ genres: [g.id], bpm: g.bpm[2] })).includes('bpm-genre')) }
  assert.match(problems({ genres: ['lofi'], bpm: 150 })[0].text, /75 BPM/); assert.ok(!ids(problems({ genres: ['jpop'] })).includes('bpm-genre'))
})
test('矛盾：拍子・キー・声・仕上がり・展開', () => {
  fixAll({ genres: ['jpop'], meter: '34', inst: ['fourfloor'] }, {}, 'meter-four'); fixAll({ genres: ['jpop'], meter: '78', extras: ['syncopated four-on-the-floor'] }, {}, 'meter-four')
  fixAll({ genres: ['jazz'], meter: '128', groove: 'straight' }, {}, 'meter-straight'); fixAll({ genres: ['jpop'], key: 'amin', extras: ['bright major key'] }, {}, 'key-mode')
  fixAll({ genres: ['jpop'], singer: 'male', extras: ['female vocals (breathy)'] }, {}, 'voice-'); fixAll({ genres: ['jpop'], singer: 'girl', extras: ['male vocals (warm)'] }, {}, 'voice-')
  fixAll({ genres: ['jpop'], singer: 'inst', extras: ['vocal-forward mix, clear diction'] }, {}, 'inst-'); fixAll({ genres: ['jpop'], singer: 'inst', inst: ['choirEl', 'piano'] }, {}, 'inst-')
  fixAll({ genres: ['jpop'], singer: 'male' }, { usesWho: ['female'], hasLyrics: true }, 'who-singer')
  fixAll({ genres: ['jrock'], prod: 'gated80s', era: '90s' }, {}, 'prod-era'); fixAll({ genres: ['ballad'], prod: 'intimate', extras: ['reverb (large hall)'] }, {}, 'prod-space')
  fixAll({ genres: ['ballad'], moods: ['peaceful'], dyn: 'explosive' }, {}, 'dyn-calm'); fixAll({ genres: ['ballad'], extras: ['tape saturation', 'soft tape saturation'] }, {}, 'inside-')
  assert.ok(!ids(problems({ genres: ['jpop'], singer: 'female', extras: ['female vocals (breathy)'] })).some(x => x.startsWith('voice')))
  assert.deepEqual(problems({ genres: ['house'], inst: ['fourfloor', 'subb'] }).filter(c => c.level === 'warn'), [])
})
test('矛盾：自由に書いた言葉', () => {
  for (const t of ['YOASOBI風', '米津玄師っぽい', 'in the style of Someone', 'sounds like Band X', '君の名は。みたいな曲']) assert.ok(names(problems({ genres: ['jpop'], free: t })).includes('free-artist'), t)
  for (const t of ['和風', '80年代風', 'レトロ風', 'ロックっぽい', 'airy backing harmonies', 'warm tape texture', '80s style drums', 'live band feel']) assert.ok(!names(problems({ genres: ['jpop'], free: t })).includes('free-artist'), t)
  const place = fixAll({ genres: ['jpop'], free: 'saxophone solo in bridge, rain sound intro, warm tape texture' }, {}, 'free-place'); assert.equal(place.length, 2)
  let s = sel({ genres: ['jpop'], free: 'saxophone solo in bridge, rain sound intro, warm tape texture' }); for (const c of place) s = C.applyFix(s, c.fixes[0]).sel
  assert.deepEqual([s.sectionNotes, s.free], [{ bridge: ['saxophone solo'], intro: ['rain sound'] }, 'warm tape texture'])
  fixAll({ genres: ['jpop'], free: 'no drums' }, {}, 'free-no'); s = C.applyFix(sel({ genres: ['jpop'], free: 'no drums' }), problems({ genres: ['jpop'], free: 'no drums' }).find(c => c.id.startsWith('free-no')).fixes[0]).sel
  assert.match(make(s).ex.text, /^drums/); assert.doesNotMatch(make(s).tags, /drums/)
  assert.equal(problems({ genres: ['jpop'], free: 'サックス' }).find(c => c.id.startsWith('free-ja')).fixes[0].label, '「smoky saxophone」にする')
  fixAll({ genres: ['jpop'], bpm: 120, free: '90 BPM' }, {}, 'bpm-free'); assert.deepEqual(C.splitPieces('piano (soft, warm), 鈴、bells'), ['piano (soft, warm)', '鈴', 'bells'])
  assert.ok(ids(problems({ genres: ['jpop'], inst: ['piano'], excludeExtra: ['piano'] })).includes('ex-piano'))
  assert.ok(ids(problems({ genres: ['jpop'] }, { styleLength: 1100 })).includes('long'))
})
test('直すボタンは、元の選択をこわさない', () => { const o = sel({ genres: ['jpop'], moods: ['dark', 'uplifting'] }), copy = JSON.stringify(o); C.applyFix(o, problems(o)[0].fixes[0]); assert.equal(JSON.stringify(o), copy) })

test('設定カード：版は共通の事実から。目的とプランで変わる', () => {
  const get = (o, opt) => Object.fromEntries(C.buildSettings(FACTS, sel(o), opt).map(r => [r.label, r.value])), M = FACTS.suno.models
  assert.equal(get({}, { plan: 'paid' })['モデル'], M.latest); assert.equal(get({}, { plan: 'paid', goal: 'explore' })['モデル'], M.latestWild); assert.equal(get({}, { plan: 'free', goal: 'explore' })['モデル'], M.free); assert.ok(get({}, {})['モデル'].includes(M.free))
  assert.match(get({}, {}).Variety, /^0/); assert.match(get({}, { goal: 'explore' }).Variety, /^1/)
  assert.equal(get({ singer: 'inst' }, {}).Instrumental, 'オン'); assert.match(get({ singer: 'girl' }, {})['Vocal Gender'], /Female/); assert.equal(get({ singer: 'duet' }, {})['Vocal Gender'], '選ばない')
  assert.ok(!('モデル' in Object.fromEntries(C.buildSettings(null, sel({}), {}).map(r => [r.label, 1])))) // 事実のファイルが読めないときは、版を言わない
})
test('同じ選び方なら、いつも同じ答え', () => { const o = { genres: ['funk', 'trap'], moods: ['playful'], singer: 'duet' }; assert.deepEqual([make(o).tags, make(o).text, make(o).ex.text], [make(o).tags, make(o).text, make(o).ex.text]) })

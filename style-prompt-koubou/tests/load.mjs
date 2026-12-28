// data.js などは画面用の普通のスクリプトなので、作曲スキル（studio-data.mjs）と同じ読み方をする
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
export const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
const load = (f, name) => new Function(read(f) + ';return ' + name + ';')()
export const DB = load('data.js', 'DB')
export const DICT = load('style-dictionary.js', 'STYLE_DICT_ENTRIES')
export const TECH = load('instrument-techniques.js', 'TECHNIQUE_ENTRIES')
export const K = require('../wish-core.js'), WV = require('../wish-words.js'), WS = require('../wish-sound.js')
export const W = require('../prompt-words.js'), C = require('../prompt-core.js'), Y = require('../lyrics-core.js')
export const FACTS = (() => { const box = {}; new Function('window', readFileSync(new URL('../../shared/ai-facts.js', import.meta.url), 'utf8')).call(box, box); return box.STUDIO_FACTS })()
export const sel = o => { const s = Object.assign(C.createSelection(), o); for (const x of DB.sections.concat(W.LAST_CHORUS_ROW)) s.sectionFX = { ...s.sectionFX, [x.id]: (s.sectionFX || {})[x.id] || [] }; return s }
export const make = (o, ctx) => { const s = sel(o), b = C.buildParts(DB, s, ctx), ex = C.buildExclude(DB, s, b, 1000); return { s, b, ex, tags: C.renderTags(b), text: C.renderSentence(b) } }
export const problems = (o, ctx = {}) => { const m = make(o); return C.checkConflicts(DB, m.s, m.b, { limits: { style: 1000, lyrics: 5000 }, styleLength: m.tags.length, ...ctx }) }

/** 画面と同じ、足した選択肢も入った一覧 */
export const FULL = W.extendDB(DB)
/** 一言を読んで、スタイルの文字まで作る */
export const wish = text => { const p = K.planWish(FULL, text), s = sel({ ...p.sel, free: p.sel.free.join(', ') }); const out = Y.renderLyrics(FULL, s, [], {}); const b = C.buildParts(FULL, s, { activeFx: out.usedFx }); return { p, s, b, lyrics: out.text, tags: C.renderTags(b), text: C.renderSentence(b), ex: C.buildExclude(FULL, s, b, 1000) } }

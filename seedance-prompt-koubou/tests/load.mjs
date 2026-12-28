// ふつうの <script> で読むファイルを、テストから使えるようにつないで読む（画面は使わない）
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const read = (f) => readFileSync(join(ROOT, f), 'utf8')

const FILES = ['data.js', 'words.js', 'core.js', 'store.js', 'builder.js', 'validator.js', 'check.js', 'explain.js', 'ai.js']
const src = FILES.map(read).join('\n;\n')
const names = [...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1])
const ctx = vm.createContext({ console })
vm.runInContext(src + `\n;globalThis.K = { ${names.filter((n) => n !== 'uid').join(', ')} };`, ctx)
export const K = ctx.K

const shared = vm.createContext({})
vm.runInContext(readFileSync(join(ROOT, '../shared/ai-facts.js'), 'utf8'), shared)
export const FACTS = shared.STUDIO_FACTS

export const plain = (v) => JSON.parse(JSON.stringify(v))
/** 点検の結果から、番号と重さで拾う */
export const ids = (s, level) => Array.from(K.Validator.run(s)).filter((x) => !level || x.level === level).map((x) => x.id)
/** かんたんモードで台本を書いた状態 */
export function simple(script, more = {}) {
  const s = K.freshState()
  Object.assign(s.simple, more)
  if (more.duration) K.setDuration(s, more.duration)
  s.simple.script = script
  K.applySimple(s)
  return s
}
/** こだわりで作った、点検に引っかからない状態 */
export function pro(events = ['女の子が坂道をゆっくり下りてくる'], dur = 8) {
  const s = K.freshState()
  s.ui = 'pro'; s.source = 'pro'; s.mode = 'lv0'
  K.setDuration(s, dur)
  s.meta.summary = '女の子が、夕方の坂道を下りてくる'
  const secs = K.evenBeats(events.length, dur)
  s.beats = events.map((e, i) => Object.assign(K.newBeat(secs[i]), { event: e }))
  return s
}

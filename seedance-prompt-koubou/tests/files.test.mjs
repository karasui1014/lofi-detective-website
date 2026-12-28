/* 画面・控え・版番号のくい違いを見つける。直したのに届かない、を防ぐ */
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { K, read, simple, plain } from './load.mjs'

const html = read('index.html'), sw = read('sw.js')

test('読み込むファイルは全部あり、オフライン用の控えの一覧とそろっている', () => {
  const scripts = [...html.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1])
  const assets = [...sw.slice(sw.indexOf('ASSETS'), sw.indexOf('SHARED')).matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]).filter(Boolean)
  for (const s of scripts.filter((x) => !x.startsWith('../'))) assert.ok(assets.includes(s), s + ' が sw.js に無い')
  for (const a of assets) assert.ok(existsSync(new URL('../' + a, import.meta.url)), a + ' が無い')
})

test('版番号が、画面・控え・表示でそろっている', () => {
  const v = sw.match(/CACHE_PREFIX \+ "(v\d+)"/)[1]
  assert.ok(K.APP_VERSION.startsWith(v + ' '))
  const q = [...(html + read('リセット.html')).matchAll(/\?v=(\d+)/g)].map((m) => 'v' + m[1])
  assert.ok(q.length >= 8 && q.every((x) => x === v), q.join())
})

test('画面の決まり：外のファイルを読まない・style 属性なし・注意書きと制作者証明がある', () => {
  assert.match(html, /default-src 'self'/)
  assert.ok(!/\sstyle="/.test(html)); assert.ok(!/<script(?![^>]*src=)/.test(html))
  assert.match(html, /※第三者への無断譲渡・公開はNGです/); assert.match(html, /provenance\.js/)
  assert.ok(!/<(?:script|link|img)[^>]+(?:src|href)="https?:/.test(html))
})

test('ほかのツールの控えを消さない', () => {
  assert.match(sw, /indexOf\(CACHE_PREFIX\) === 0/)
  assert.ok(/seedance-koubou-/.test(read('reset.js')))
})

test('かんたんの見本の文は、そのまま入れても気になる所が出ない', () => {
  const m = html.match(/id="simple-script"[^>]*placeholder="([^"]+)"/)
  assert.ok(m)
  const s = simple(m[1].replace(/&#10;/g, '\n').replace(/^例[:：]\s*/, ''))
  assert.deepEqual(plain(Array.from(K.Validator.run(s)).filter((x) => x.level !== 'info')), [])
  assert.ok(s.beats.length >= 2)
})

test('「全部消す」は、壊れて取っておいたデータも消す（R16）', () => {
  const r = read('reset.js')
  for (const k of [K.STORE_KEY, K.BROKEN_KEY]) assert.ok(r.slice(r.indexOf('btn-wipe')).includes('"' + k + '"'), k)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const { consultText } = createRequire(import.meta.url)('../ai-core.js')
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

test('いまのスタイルと除外、相談したいことが入る', () => {
  const t = consultText({ style: 'J-pop, 96 BPM', exclude: 'metal', wish: 'サビを明るく' })
  for (const w of ['J-pop, 96 BPM', 'metal', 'サビを明るく', '実在のアーティスト名や曲名は使わず']) assert.ok(t.includes(w), w)
  assert.doesNotMatch(t, /undefined|null|\[object/)
})
test('除外と相談が空でも、おかしな見出しを残さない', () => {
  const t = consultText({ style: 'J-pop', exclude: ' ', wish: '' })
  assert.ok(!t.includes('入れたくない音'))
  assert.ok(t.includes('先に1つずつ質問してください'))
  assert.doesNotMatch(consultText({ style: 'J-pop' }), /undefined|null/)
})
test('AIを開くアドレスに、書いた内容を付ける形がない', () => {
  const urls = [...html.matchAll(/class="btn sub ai-open" href="([^"]+)"/g)].map((m) => new URL(m[1]))
  assert.equal(urls.length, 3)
  for (const u of urls) assert.equal(u.search + u.hash, '')
})

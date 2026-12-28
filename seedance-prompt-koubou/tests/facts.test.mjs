import test from 'node:test'
import assert from 'node:assert/strict'
import { K, FACTS, plain } from './load.mjs'

test('版の表：4つの版があり、最初は 2.6', () => {
  assert.deepEqual(plain(K.MODELS.map((m) => m.v)), ['2.6', '2.6-flash', '2.5', '2.5-flash'])
  assert.equal(K.freshState().meta.model, '2.6')
})

test('版の表は、全ツール共通の事実（shared/ai-facts.js）と食い違わない', () => {
  let seen = 0
  for (const f of FACTS.video.models.filter((m) => /^seedance-/.test(m.id))) {
    const m = K.MODELS.find((x) => 'seedance-' + x.v === f.id)
    assert.ok(m, f.id + ' が、この工房の版の表に無い')
    seen++
    assert.equal(m.minSec, f.minSec, f.id)
    assert.equal(m.maxSec, f.maxSec, f.id)
    assert.equal(m.singing, f.singing, f.id)
    if (f.refs !== undefined) assert.equal(m.lim.total, f.refs, f.id)
  }
  assert.ok(seen >= 2)
  assert.ok(FACTS.video.models.some((m) => /seedance-2\.6/.test(m.id)))
})

test('選べる解像度は、版ごとの表どおり。2K はどの版にも無い', () => {
  const s = K.freshState()
  const want = { '2.6': ['720p', '1080p', '4K'], '2.6-flash': ['480p', '720p', '1080p'], '2.5': ['480p', '720p', '1080p', '4K'], '2.5-flash': ['480p', '720p'] }
  for (const v of Object.keys(want)) { s.meta.model = v; assert.deepEqual(plain(K.optionsFor(s).res), want[v]) }
})

test('場所を選ぶと、そこで選べるものだけに絞る', () => {
  const s = K.freshState()
  s.meta.model = '2.6-flash'
  s.meta.place = 'domoai'
  assert.deepEqual(plain(K.optionsFor(s).res), ['720p', '1080p'])
  assert.ok(!K.optionsFor(s).aspects.includes('21:9'))
})

test('版や場所を変えて選べなくなった設定は、近いものに替えて知らせる', () => {
  const s = K.freshState()
  s.meta.resolution = '4K'
  const n = K.chooseModel(s, '2.5-flash')
  assert.equal(s.meta.resolution, '720p')
  assert.match(n.join(), /4K.*720p/)
  K.setAspect(s, '21:9')
  assert.match(K.choosePlace(s, 'domoai').join(), /21:9/)
  assert.equal(s.meta.aspect, '16:9')
  assert.equal(s.simple.aspect, '16:9')
})

test('その版が無い場所を選んだら、版を切り替えて知らせる。版を選んだら場所を外す', () => {
  const s = K.freshState()
  assert.match(K.choosePlace(s, 'capcut').join(), /2\.5/)
  assert.equal(s.meta.model, '2.5')
  assert.match(K.chooseModel(s, '2.6').join(), /CapCut/)
  assert.equal(s.meta.place, '')
})

test('費用：数字には確認日がある。分からない組み合わせは出さない', () => {
  assert.ok(K.COSTS.every((c) => /^\d{4}-\d\d-\d\d$/.test(c.checkedAt) && (c.perSec || c.from)))
  const s = K.freshState()
  s.meta.place = 'domoai'
  K.setDuration(s, 10)
  assert.equal(K.estimateCosts(s)[0].text, '約350クレジット')
  s.meta.resolution = '4K'
  assert.equal(K.estimateCosts(s).length, 0)
  for (const c of K.COSTS) {
    const p = K.PLACES.find((x) => x.v === c.place), pm = p.models[c.model]
    assert.ok(pm, c.place + c.model)
    assert.ok((pm.res || K.MODELS.find((m) => m.v === c.model).res).includes(c.res), JSON.stringify(c))
  }
})

test('曲のテンポから長さ：足りなくならないように切り上げる', () => {
  assert.equal(K.barsToSec(110, 4).sec, 9)          // 8.73秒
  assert.equal(K.barsToSec(120, 4).sec, 8)          // ちょうど8秒は9秒にしない
  assert.equal(K.barsToSec(120, 1).sec, 4)
  assert.ok(K.barsToSec(120, 1).tooShort)
  assert.ok(K.barsToSec(120, 16).tooLong)
  assert.equal(K.barsToSec(120, 16).maxBars, 15)
  assert.equal(K.barsToSec('', 4), null)
  assert.equal(K.barsToSec(120, 0), null)
})

test('用途・プリセットの長さと比率は、どれも選べる値', () => {
  for (const p of [...K.SIMPLE_PURPOSES, ...K.PRESETS]) {
    assert.ok(K.ASPECTS.includes(p.aspect) && p.duration >= 4 && p.duration <= 30, p.id)
    for (const st of ['anime', 'real', '3d']) {
      for (const t of K.texturesFor(p.id, st, p.textures)) {
        const x = K.TEXTURES.find((y) => y.en === t)
        assert.ok(x, t)
        assert.ok(!x.for || x.for.includes(st) || st === 'real', `${p.id} ${st} ${t}`)
      }
    }
  }
})

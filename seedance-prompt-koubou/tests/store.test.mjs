import test from 'node:test'
import assert from 'node:assert/strict'
import { K, plain, pro } from './load.mjs'

/** 容量に限りのある localStorage のまね */
function box(limit = Infinity) {
  const m = new Map()
  return {
    limit, m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      let n = String(v).length
      for (const [a, b] of m) if (a !== k) n += b.length
      if (n > this.limit) throw new Error('QuotaExceededError')
      m.set(k, String(v))
    },
  }
}
const named = (n, big = 0) => { const s = pro(); s.meta.name = n; if (big) s.refs = [Object.assign(K.newRef('image'), { thumb: 'x'.repeat(big) })]; return s }

test('保存できたら本当に入っている。入らなかったら false（D2）', () => {
  const b = box(30000), st = K.createStore(b, 'a')
  assert.equal(st.saveProject('A', named('A', 9000)), true)
  assert.equal(st.saveProject('B', named('B', 9000)), true)
  assert.equal(st.saveProject('C', named('C', 15000)), false)
  assert.deepEqual(plain(st.names()), ['A', 'B'])
  assert.equal(st.getProject('A').refs[0].thumb.length, 9000)
})

test('作業中の内容も、書けなかったら false', () => {
  const st = K.createStore(box(500), 'a')
  assert.equal(st.saveCurrent(named('A', 9000)).ok, false)
})

test('控えのせいで本体が保存できないことはない（先に控えの絵を外し、次に控えを減らす）', () => {
  const b = box(26000), st = K.createStore(b, 'a')
  st.saveCurrent(named('A', 8000))
  st.remember(named('A', 8000), '消す前')
  assert.equal(st.saveCurrent(named('B', 12000)).ok, true)
  assert.equal(st.read().current.meta.name, 'B')
  assert.equal(st.read().current.refs[0].thumb.length, 12000)
  assert.ok(st.undo(named('B', 12000)).state.refs[0].thumb.length === 8000)      // 開いている間は、絵ごと戻せる
})

test('壊れた保存データは、消さずに別の名前で残す', () => {
  const b = box(); b.m.set('seedance_koubou_v1', '{"projects":{"夏":')
  const st = K.createStore(b, 'a'), d = st.open()
  assert.ok(d.broken && d.kept)
  st.saveCurrent(named('A'))
  assert.equal(b.m.get('seedance_koubou_v1_broken'), '{"projects":{"夏":')
})

test('変な形の保存データでも落ちない', () => {
  for (const v of ['null', '[]', '5', '"x"', '{}', '{"projects":[]}', '{"projects":null,"backups":[null,{}]}']) {
    const b = box(); b.m.set('seedance_koubou_v1', v)
    const st = K.createStore(b, 'a'); st.open()
    assert.equal(st.saveCurrent(named('A')).ok, true, v)
    assert.deepEqual(plain(st.names()), [])
  }
})

test('8月からの保存データ（projects と current だけ）をそのまま読み、消さない', () => {
  const b = box(); b.m.set('seedance_koubou_v1', JSON.stringify({ projects: { 夏: { meta: { name: '夏' }, beats: [] } }, current: { meta: { name: '夏' } } }))
  const st = K.createStore(b, 'a'); st.open(); st.saveCurrent(named('A'))
  assert.deepEqual(plain(st.names()), ['夏'])
  assert.equal(st.getProject('夏').meta.name, '夏')
})

test('2つのタブ：相手が書いた中身を消すときは控えに残す。開いただけなら書かない', () => {
  const b = box(), a = K.createStore(b, 'a'), c = K.createStore(b, 'c')
  a.open(); a.saveCurrent(named('A'))
  c.open(); assert.equal(c.saveCurrent(plain(c.read().current)).same, true)
  a.saveCurrent(named('A2'))
  const r = c.saveCurrent(named('C'))
  assert.equal(r.other, true)
  assert.equal(c.backups().at(-1).state.meta.name, 'A2')
  // 交互に書いても、控えが相手の分だけで埋まらない
  for (let i = 0; i < 10; i++) { a.saveCurrent(named('A' + i)); c.saveCurrent(named('C' + i)) }
  assert.ok(c.read().backups.length <= 5)
})

test('片方のタブで保存した作品が、もう片方の保存で消えない', () => {
  const b = box(), a = K.createStore(b, 'a'), c = K.createStore(b, 'c')
  a.open(); c.open()
  a.saveProject('A', named('A')); c.saveProject('C', named('C')); a.saveCurrent(named('x'))
  assert.deepEqual(plain(a.names()), ['A', 'C'])
})

test('控え：新しい順に1つずつ戻せる。5つまで', () => {
  const st = K.createStore(box(), 'a')
  for (let i = 0; i < 7; i++) st.remember(named('n' + i), 'その' + i)
  assert.equal(st.read().backups.length, 5)
  assert.equal(st.undo(named('今')).label, 'その6'); assert.equal(st.undo(named('n6')).label, 'その5')
})

test('変わった名前でも、ほかの作品に影響しない', () => {
  const st = K.createStore(box(), 'a')
  for (const n of ['constructor', 'toString', '夏/秋"<b>']) { assert.equal(st.hasProject(n), false); assert.equal(st.saveProject(n, named(n)), true); assert.equal(st.getProject(n).meta.name, n) }
  assert.equal(st.saveProject('__proto__', named('x')), false)     // 入らない名前は、入ったと言わない
})

const nm = (e) => e.state.meta.name

test('間違えて「戻す」を押しても、押す前の作業が消えない（R1）', () => {
  const st = K.createStore(box(), 'a')
  st.remember(named('最初'), 'カットを消す前')                  // カットを1つ消し、そのあと1時間かけて「大作」を書いた
  assert.equal(nm(st.undo(named('大作'))), '最初')                // 間違えて「戻す」
  st.remember(named('最初'), 'カットを消す前')                  // やり直さずに、別のカットを消した
  assert.equal(st.redos().length, 0)
  assert.equal(nm(st.undo(named('最初・1カット減'))), '最初')
  assert.equal(nm(st.undo(named('最初'))), '大作')                // もう一度戻せば、書いた内容が出てくる
})

test('「戻す」のあとに画面を開き直しても、やり直せる（R1）', () => {
  const b = box(), st = K.createStore(b, 'a')
  st.remember(named('1'), 'x'); st.remember(named('2'), 'y')
  assert.equal(nm(st.undo(named('3'))), '2'); assert.equal(nm(st.undo(named('2'))), '1')
  const again = K.createStore(b, 'z'); again.open()
  assert.equal(nm(again.redo(named('1'))), '2'); assert.equal(nm(again.redo(named('2'))), '3'); assert.equal(again.redo(named('3')), null)
  assert.equal(nm(again.undo(named('3'))), '2')                  // やり直したあとも、また戻せる
})

test('何も書いていない画面から戻したときは、空の控えを増やさない', () => {
  const st = K.createStore(box(), 'a')
  st.remember(named('1'), 'x'); st.undo(K.freshState(), true)
  st.remember(named('1'), 'y')
  assert.equal(st.backups().length, 1)
})

test('消した作品は、作品の一覧に戻る。いまの画面の内容は返さない（R11）', () => {
  const st = K.createStore(box(), 'a')
  st.saveProject('A', named('A')); st.saveCurrent(named('作業中'))
  const p = st.getProject('A'); st.deleteProject('A'); st.remember(p, '消した「A」', { project: 'A', gone: true })
  const e = st.undo(named('作業中'))
  assert.equal(e.project, 'A'); assert.equal(e.state, undefined)
  assert.equal(st.getProject('A').meta.name, 'A'); assert.equal(st.read().current.meta.name, '作業中')
  assert.equal(st.redo(named('作業中')).removed, true); assert.equal(st.hasProject('A'), false)
  assert.equal(st.undo(named('作業中')).project, 'A'); assert.equal(st.hasProject('A'), true)
})

test('消したあと同じ名前で保存していたら、別の名前で戻し、新しい方を上書きしない（R11）', () => {
  const st = K.createStore(box(), 'a')
  st.remember(named('古い'), '消した「A」', { project: 'A', gone: true })
  st.saveProject('A', named('新しい'))
  assert.equal(st.undo(named('今')).project, 'A（戻した分）')
  assert.equal(st.getProject('A').meta.name, '新しい'); assert.equal(st.getProject('A（戻した分）').meta.name, '古い')
})

test('上書きした作品も、一覧の中で元に戻せる。上書きした方も消えない', () => {
  const st = K.createStore(box(), 'a')
  st.saveProject('A', named('新')); st.remember(named('旧'), '上書きした「A」', { project: 'A' })
  st.undo(named('今')); assert.equal(st.getProject('A').meta.name, '旧')
  st.remember(named('今'), '別の操作の前')
  st.undo(named('今')); st.undo(named('今')); assert.equal(st.getProject('A').meta.name, '新')
})

test('容量が足りなくて一覧に戻せないときは、控えを残して知らせる（R11）', () => {
  const b = box(24000), st = K.createStore(b, 'a')
  st.remember(named('A', 9000), '消した「A」', { project: 'A', gone: true })
  st.saveProject('B', named('B', 20000 - 0))
  const e = st.undo(named('今'))
  assert.equal(e.failed, true); assert.equal(st.hasProject('A'), false)
  st.deleteProject('B'); assert.equal(st.undo(named('今')).project, 'A')
})

test('控えが端末に入らなかったら、そう分かる（R13）', () => {
  const b = box(11000), st = K.createStore(b, 'a')
  st.saveCurrent(named('A', 7000)); assert.equal(st.kept(), true)
  const long = pro(['あ'.repeat(4000)])
  st.remember(long, '新規にする前')
  assert.equal(st.kept(), false); assert.equal(st.read().backups.length, 0)
  assert.equal(st.undo(named('A')).state.beats[0].event.length, 4000)   // 開いている間は戻せる
  const ok = K.createStore(box(), 'c'); ok.remember(long, '新規にする前'); assert.equal(ok.kept(), true)
})

test('書き直せない端末でも、同じ控えをくり返し出さない', () => {
  const b = box(), st = K.createStore(b, 'a')
  st.remember(named('1'), 'x'); st.remember(named('2'), 'y')
  b.limit = 10
  assert.equal(nm(st.undo(named('3'))), '2'); assert.equal(nm(st.undo(named('2'))), '1'); assert.equal(st.undo(named('1')), null)
})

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
  assert.ok(st.takeBack().state.refs[0].thumb.length === 8000)      // 開いている間は、絵ごと戻せる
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
  assert.equal(st.takeBack().label, 'その6'); assert.equal(st.takeBack().label, 'その5')
})

test('変わった名前でも、ほかの作品に影響しない', () => {
  const st = K.createStore(box(), 'a')
  for (const n of ['constructor', 'toString', '夏/秋"<b>']) { assert.equal(st.hasProject(n), false); assert.equal(st.saveProject(n, named(n)), true); assert.equal(st.getProject(n).meta.name, n) }
  assert.equal(st.saveProject('__proto__', named('x')), false)     // 入らない名前は、入ったと言わない
})

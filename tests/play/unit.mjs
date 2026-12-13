import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Angling, shoal, aimX, castingField } from '../../src/play/angling.ts'
import { createRecords, sanitise, SAVE_KEY, OLD_KEY } from '../../src/play/model.ts'

function storage(initial = {}) {
  const log = []
  const data = { ...initial }
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k) => data[k] ?? null,
      setItem: (k, v) => {
        data[k] = v
        log.push(k)
      },
    },
    configurable: true,
  })
  return { log, data }
}
const steps = (angling, n) => {
  for (let j = 0; j < n; j++) angling.tick(1 / 60)
}
const bite = (g, id) => {
  g.cast(id)
  steps(g, 230)
  assert.equal(g.phase, 'bite')
}
test('Every casting point stays on screen in both orientations and inverts to its original bearing', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [768, 1024],
    [1280, 800],
    [1728, 720],
  ]) {
    const field = castingField(w, h)
    assert(field.span <= w && field.span <= h)
    for (const x of [0.19, ...aimX, 0.85]) {
      const rendered = field.project(x)
      assert(rendered > 0 && rendered < w)
      assert(Math.abs(field.unproject(rendered) - x) < 1e-10)
    }
  }
})
test('Switching timing after a long pause gives a fresh interval at the bite and on the line', () => {
  const g = new Angling(true)
  bite(g, 0)
  steps(g, 1800)
  g.switchTiming()
  steps(g, 90)
  assert.equal(g.phase, 'bite')
  g.hook()
  g.reel()
  steps(g, 77)
  assert(g.urgent)
  g.switchTiming()
  assert.equal(g.urgent, false)
  assert.equal(g.reeling, false)
  steps(g, 1800)
  g.switchTiming()
  steps(g, 90)
  assert.equal(g.phase, 'fight')
})
test('Pool choice, bearings and the two conditions on the moon koi', () => {
  const g = new Angling(false)
  g.aim(0.72, 0.8)
  assert.equal(g.lane, 2)
  assert.equal(g.y, 0.657)
  g.choose(3)
  assert.equal(g.lane, 0)
  g.choose(-1)
  assert.equal(g.lane, 2)
  assert.deepEqual(shoal(false, false), [1, 0, 2])
  assert.deepEqual(shoal(false, true), [1, 0, 3])
  assert.deepEqual(shoal(true, false), [2, 1, 0])
  assert.deepEqual(shoal(true, true), [2, 1, 3])
})
for (const id of [0, 1, 2, 3]) {
  test('Species ' + id + ' can slip away, snap, recover, and land in short pulls', () => {
    const g = new Angling(false)
    bite(g, id)
    steps(g, 300)
    assert.equal(g.outcome, 'missed')
    bite(g, id)
    g.hook()
    g.reel()
    steps(g, 180)
    assert.equal(g.outcome, 'snapped')
    bite(g, id)
    g.hook()
    steps(g, 1090)
    assert.equal(g.outcome, 'slack')
    bite(g, id)
    g.hook()
    for (let i = 0; i < 8 && g.phase === 'fight'; i++) {
      g.reel()
      steps(g, 52)
      g.release()
      steps(g, 44)
    }
    assert.equal(g.phase, 'landed')
    assert.equal(g.pull, 1)
    assert.equal(g.reeling, false)
  })
  test('Species ' + id + ' waits in gentle mode, even after repeated pauses and taps', () => {
    const g = new Angling(true)
    bite(g, id)
    steps(g, 15000)
    assert.equal(g.phase, 'bite')
    g.hook()
    for (let i = 0; i < 4; i++) {
      g.reel()
      g.reel()
      g.release()
      steps(g, 500)
      if (!i) assert(g.pull < 0.4)
    }
    assert.equal(g.phase, 'landed')
  })
}
test('Old saves migrate by species and seed index, without changing the old key', () => {
  const old = JSON.stringify({
    fish: { 0: { caught: 2, best: 17 }, 3: { caught: 5, best: 58 } },
    plots: [{ seed: 0, stage: 3 }, null, { seed: 2, stage: 2 }],
    fed: 1,
    mill: true,
    stars: 4,
    flowers: 2,
  })
  const { data, log } = storage({ [OLD_KEY]: old })
  const notices = []
  const s = createRecords((a) => notices.push(a))
  assert.equal(s.state.fish[0].caught, 2)
  assert.equal(s.state.fish[3].best, 58)
  assert.equal(s.state.trust, 2)
  assert.equal(s.state.stars, 3)
  assert.deepEqual(s.state.plots, [{ seed: 0, stage: 3 }, null, { seed: 2, stage: 2 }])
  assert.equal(data[OLD_KEY], old)
  assert.deepEqual(log, [SAVE_KEY])
  s.record({ type: 'pet' })
  s.record({ type: 'pet' })
  assert.equal(notices.length, 1)
  assert.equal(s.state.trust, 3)
  assert.deepEqual(createRecords(() => {}).state, s.state)
})
test('Malformed fields are ignored without interpolating arbitrary content', () => {
  for (const item of [null, '', 3, [], false]) assert.deepEqual(sanitise(item), sanitise({}))
  const p = sanitise({
    fish: { 1: { best: '<h1>', caught: 3 }, 2: { best: 25, caught: -2 }, 3: { caught: 2, best: Infinity } },
    plots: [
      { seed: 5, stage: 2 },
      { seed: '2', stage: 1 },
      { seed: 0, stage: 0 },
    ],
    flowers: NaN,
    trust: -1,
    tree: true,
    mill: 1,
    shrine: true,
    fed: { text: 'x' },
    stars: '1',
    tea: { foo: 'bar' },
  })
  assert.deepEqual(p, sanitise({}))
  storage({ [SAVE_KEY]: '{!', [OLD_KEY]: '{"flowers":1,"stars":2}' })
  assert.equal(createRecords(() => {}).state.stars, 2)
})
test('A catch has one share, no carry-over on release and no decline in best length', () => {
  storage()
  const events = []
  const r = createRecords((s) => events.push(s))
  r.record({ type: 'share', id: 0 })
  assert.equal(r.state.fed, 0)
  r.record({ type: 'land', id: 0, length: 17 })
  r.record({ type: 'share', id: 0 })
  r.record({ type: 'share', id: 0 })
  assert.equal(r.state.fed, 1)
  r.record({ type: 'land', id: 0, length: 12 })
  r.release()
  r.record({ type: 'share', id: 0 })
  assert.equal(r.state.fed, 1)
  assert.deepEqual(r.state.fish[0], { best: 17, last: 12, caught: 2 })
  r.record({ type: 'land', id: 3, length: 53 })
  r.record({ type: 'share', id: 3 })
  assert.equal(r.state.fed, 1)
  assert.equal(events.length, 4)
  assert.deepEqual(createRecords(() => {}).state, r.state)
})
test('A lake catch can be carried between visits and offered at most once',()=>{
 storage()
 const r=createRecords(()=>{})
 r.record({type:'pack',id:1})
 assert(!r.state.supper)
 r.record({type:'land',id:0,length:11})
 r.record({type:'pack',id:0})
 r.record({type:'share',id:0})
 assert.deepEqual(r.state.supper,{id:0,caught:1})
 assert.equal(r.state.fed,0)
 const next=createRecords(()=>{})
 next.record({type:'offer'})
 assert.equal(next.state.fed,1)
 assert(!next.state.supper)
 r.record({type:'offer'})
 assert.equal(createRecords(()=>{}).state.fed,1)
 assert(!sanitise({fish:{0:{best:11,caught:1}},supper:{id:0,caught:3}}).supper)
})
test('Private storage errors never prevent progress in memory', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw new DOMException('blocked', 'SecurityError')
    },
    configurable: true,
  })
  const r = createRecords(() => {})
  r.record({ type: 'land', id: 1, length: 24 })
  r.record({ type: 'share', id: 1 })
  assert.equal(r.saved, false)
  assert.equal(r.state.fed, 1)
  delete globalThis.localStorage
})
test('Two open visits keep independent plantings, harvests and best catches', () => {
  const { log } = storage()
  const a = createRecords(() => {})
  const b = createRecords(() => {})
  assert.equal(log.length, 1, 'An unchanged save does not need a write on entry')
  a.record({ type: 'plant', slot: 0, seed: 0 })
  a.record({ type: 'water', slot: 0, night: false })
  a.record({ type: 'water', slot: 0, night: false })
  a.record({ type: 'harvest', slot: 0 })
  b.record({ type: 'plant', slot: 1, seed: 1 })
  assert.equal(b.state.flowers, 1)
  a.record({ type: 'land', id: 1, length: 31 })
  b.record({ type: 'land', id: 1, length: 22 })
  a.record({ type: 'share', id: 1 })
  b.record({ type: 'share', id: 1 })
  const c = createRecords(() => {}).state
  assert.deepEqual(c.fish[1], { best: 31, last: 22, caught: 2 })
  assert.equal(c.fed, 2)
  assert.equal(c.flowers, 1)
  assert.deepEqual(c.blooms, [1, 0, 0])
  assert.deepEqual(c.plots, [null, { seed: 1, stage: 1 }, null])
  assert(a.refresh())
  assert.deepEqual(c, a.state)
  assert(!a.refresh())
})
test('A stale hand cannot pick a replacement, water the wrong plant or spend a second catch', () => {
  storage({ [SAVE_KEY]: JSON.stringify({ plots: [{ seed: 0, stage: 3 }, { seed: 1, stage: 1 }, null] }) })
  const a = createRecords(() => {})
  const b = createRecords(() => {})
  const c = createRecords(() => {})
  a.record({ type: 'harvest', slot: 0 })
  a.record({ type: 'plant', slot: 0, seed: 1 })
  a.record({ type: 'water', slot: 0, night: false })
  a.record({ type: 'water', slot: 0, night: false })
  a.record({ type: 'water', slot: 1, night: false })
  a.record({ type: 'land', id: 0, length: 15 })
  b.record({ type: 'harvest', slot: 0 })
  c.record({ type: 'water', slot: 1, night: false })
  b.record({ type: 'share', id: 0 })
  c.record({ type: 'share', id: 0 })
  const seen = createRecords(() => {}).state
  assert.equal(seen.flowers, 1)
  assert.equal(seen.fed, 0)
  assert.deepEqual(seen.plots, [{ seed: 1, stage: 3 }, { seed: 1, stage: 2 }, null])
})
test('Replanting the same species only invalidates an old cut in that pot', () => {
  storage({ [SAVE_KEY]: JSON.stringify({ plots: [{ seed: 1, stage: 3 }, { seed: 1, stage: 3 }, null] }) })
  const first = createRecords(() => {})
  const second = createRecords(() => {})
  const third = createRecords(() => {})
  first.record({ type: 'harvest', slot: 0 })
  first.record({ type: 'plant', slot: 0, seed: 1 })
  first.record({ type: 'water', slot: 0, night: false })
  first.record({ type: 'water', slot: 0, night: false })
  second.record({ type: 'harvest', slot: 0 })
  third.record({ type: 'harvest', slot: 1 })
  const saved = createRecords(() => {}).state
  assert.equal(saved.flowers, 2)
  assert.deepEqual(saved.blooms, [0, 2, 0])
  assert.deepEqual(saved.harvestsByPot, [1, 1, 0])
  assert.deepEqual(saved.plots, [{ seed: 1, stage: 3 }, null, null])
})

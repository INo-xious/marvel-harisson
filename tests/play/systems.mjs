import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createRecords,
  sanitise,
  update,
  charts,
  millFlow,
  rotatePipe,
  route,
  newPipes,
  turn,
} from '../../src/play/model.ts'

const fresh = () => sanitise({})
const restore = (state) => sanitise(JSON.parse(JSON.stringify(state)))
const move = (state, index) => update(state, { type: 'turn', index })
const solve = (state) => {
  let s = state
  for (const i of [3, 0, 1, 4, 7, 8, 5]) {
    for (let n = 0; n < 4 && !s.mill && s.pipes[i] !== route[i]; n++) s = move(s, i)
  }
  return s
}
const plant = (s, slot = 0, seed = 0) => update(s, { type: 'plant', slot, seed })
const water = (s, slot = 0, night = false) => update(s, { type: 'water', slot, night })
const pick = (s, slot = 0) => update(s, { type: 'harvest', slot })
const auto = (s, night = false) => update(s, { type: 'irrigate', night })
const sign = (s, index) => update(s, { type: 'sign', index })
const tree = (s) => update(s, { type: 'tree' })
const trace = (s, chart, star) => update(s, { type: 'trace', chart, star })

test('Pipe connectivity agrees with an independent flood fill for every orientation', () => {
  let possible = 0
  for (let z = 0; z < 131072; z++) {
    let key = z
    const mask = newPipes().map((_, i) => {
      const shapes = i === 4 ? [5, 10] : [3, 6, 9, 12]
      const tile = shapes[key % shapes.length]
      key = Math.floor(key / shapes.length)
      return tile
    })
    const { done, wet } = millFlow(mask)
    const connected = new Set()
    if (mask[3] & 8) connected.add(3)
    for (const i of connected) {
      if (i > 2 && mask[i] & 1 && mask[i - 3] & 4) connected.add(i - 3)
      if (i % 3 < 2 && mask[i] & 2 && mask[i + 1] & 8) connected.add(i + 1)
      if (i < 6 && mask[i] & 4 && mask[i + 3] & 1) connected.add(i + 3)
      if (i % 3 > 0 && mask[i] & 8 && mask[i - 1] & 2) connected.add(i - 1)
    }
    assert.equal(done, connected.has(5) && !!(mask[5] & 2))
    assert.equal(wet.size, connected.size)
    for (const i of connected) assert(wet.has(i))
    if (done) possible++
  }
  assert(possible > 0)
})
test('The repair preserves partial turns, accepts a working path, and survives repeated input', () => {
  const a = fresh()
  assert.deepEqual(a.pipes, newPipes())
  const initial = move(a, 3)
  assert.equal(initial.pipes[3], 9)
  assert.equal(a.pipes[3], 12)
  assert.deepEqual(restore(initial), initial)
  const repaired = solve(initial)
  assert(repaired.mill)
  assert.equal(repaired, move(repaired, 8))
  assert.deepEqual(repaired, restore(repaired))
  assert.deepEqual(sanitise({ pipes: [1] }).pipes, newPipes())
  assert.deepEqual(sanitise({ pipes: [...route] }).pipes, newPipes())
  assert(millFlow(sanitise({ mill: true, pipes: ['oops'] }).pipes).done)
  for (let i = 0; i < 9; i++) {
    let b = turn(newPipes(), i)
    for (let j = 0; j < 3; j++) b = turn(b, i)
    assert.deepEqual(b, newPipes())
    assert.equal(b[i], rotatePipe(turn(turn(turn(b, i), i), i)[i]))
  }
})
test('First seed packet opens with Moth. Water twice, wait for moonlight and harvest exactly once', () => {
  const a = fresh()
  assert.equal(plant(a, 2, 2), a)
  const fed = update(update(a, { type: 'land', id: 0, length: 15 }), { type: 'share', id: 0 })
  const bud = water(plant(fed, 2, 2), 2)
  assert.equal(bud.plots[2].stage, 2)
  assert.equal(bud, water(bud, 2))
  assert.equal(bud, pick(bud, 2))
  assert.equal(bud, plant(bud, 2, 1))
  assert.equal(bud, auto(bud, true))
  const blossom = water(restore(bud), 2, true)
  assert.equal(blossom.plots[2].stage, 3)
  const s = pick(blossom, 2)
  assert.deepEqual(s.blooms, [0, 0, 1])
  assert.equal(s.flowers, 1)
  assert.equal(pick(s, 2), s)
  assert.equal(s.plots[2], null)
  assert.deepEqual(s, restore(s))
})
test('A running mill affects planted pots, never spends an open flower and respects the moon', () => {
  let a = sanitise({ fed: 1, mill: true })
  for (let i = 0; i < 3; i++) a = plant(a, i, i)
  const b = auto(auto(a))
  assert.deepEqual(
    b.plots.map((p) => p.stage),
    [3, 3, 2],
  )
  assert.equal(b, auto(b))
  const c = auto(pick(b), true)
  assert.deepEqual(
    c.plots.map((p) => p?.stage),
    [undefined, 3, 3],
  )
  const d = pick(pick(c, 1), 2)
  assert.equal(d.flowers, 3)
  assert.deepEqual(d.blooms, [1, 1, 1])
})
test('Shrine and tree require water, a harvest and a complete sequence, in either quest order', () => {
  const a = fresh()
  const harvest = (s) => pick(water(water(plant(s))))
  for (const s of [a, solve(a), harvest(a)]) {
    assert.equal(sign(s, 0), s)
    assert.equal(tree(s), s)
  }
  for (const s of [solve(harvest(a)), harvest(solve(a))]) {
    assert.equal(sign(s, 1), s)
    const b = restore(sign(s, 0))
    assert.equal(b.signs, 1)
    assert.equal(sign(b, 0), b)
    assert.equal(tree(b), b)
    const c = sign(sign(b, 1), 2)
    assert(c.shrine)
    assert.equal(c, sign(c, 2))
    const d = tree(c)
    assert(d.tree)
    assert.equal(tree(d), d)
    assert.deepEqual(restore(d), d)
  }
})
test('Each star is credited only on its chart, in order, and partial traces and discoveries survive reload', () => {
  let s = fresh()
  for (let chart = 0; chart < charts.length; chart++) {
    for (const [star] of charts[chart].points.entries()) {
      assert.equal(trace(s, chart + 1, star), s)
      assert.equal(trace(s, chart, star + 1), s)
      s = restore(trace(s, chart, star))
      assert.equal(trace(s, chart, star), s)
    }
    assert.equal(s.stars, chart + 1)
    assert.equal(s.trace, 0)
    assert.equal(trace(s, chart, 0), s)
  }
  assert.equal(trace(s, 3, 0), s)
  assert.equal(sanitise({ stars: 19, trace: 2 }).trace, 0)
  assert.equal(sanitise({ stars: 0, trace: 14 }).trace, 0)
})
test('All three tea blends are repeatable without inflating discoveries and handle storage denial', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw new Error('Denied')
    },
    configurable: true,
  })
  const saves = []
  try {
    const r = createRecords((s) => saves.push(s))
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) r.record({ type: 'taste', blend: i })
    assert.equal(r.saved, false)
    assert(r.state.tea)
    assert.equal(r.state.brews, 7)
    assert.equal(saves.length, 3)
    assert.deepEqual(restore(r.state), r.state)
  } finally {
    delete globalThis.localStorage
  }
})

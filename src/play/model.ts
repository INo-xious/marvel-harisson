// Positions in these arrays are part of the local save format. Append, never reorder.
export const species = [
  {
    name: 'Copper dace',
    min: 9,
    max: 19,
    note: 'A flash of copper in the slow water. It takes the float in one quick gulp.',
  },
  {
    name: 'Brook trout',
    min: 17,
    max: 33,
    note: 'Look for the spotted back in shade. Ease the line when it darts upstream.',
  },
  {
    name: 'Sun carp',
    min: 19,
    max: 43,
    note: 'Broad gold scales catch the sun. A patient pull coaxes it from the reeds.',
  },
  {
    name: 'Moon koi',
    min: 30,
    max: 59,
    note: 'Its fins trail the light of the River Fish, even beneath the darkest ripples.',
  },
] as const
export const locketTune = [0, 2, 4, 5, 7, 4, 2, 0]
export const seeds = ['Marigold', 'Aster', 'Moonflower'] as const
export const blends = ['Mint', 'Jasmine', 'Peach'] as const
// The first drawing also appears in the cottage. Coordinates are in a 149 × 100
// field so they scale with the brass telescope and the smaller journal plates.
export const charts = [
  {
    name: 'River Fish',
    points: [
      [18, 28],
      [48, 50],
      [83, 24],
      [128, 47],
      [86, 77],
      [18, 75],
    ],
    joins: [
      [5, 0],
      [4, 1],
    ],
    bearing: 2,
  },
  {
    name: 'Kite',
    points: [
      [33, 71],
      [63, 79],
      [83, 59],
      [60, 31],
      [98, 10],
      [125, 38],
    ],
    joins: [
      [5, 2],
      [2, 4],
      [3, 5],
    ],
    bearing: -1,
  },
  {
    name: 'Teapot',
    points: [
      [13, 29],
      [31, 56],
      [48, 79],
      [98, 79],
      [129, 68],
      [128, 39],
      [98, 37],
      [72, 12],
      [49, 34],
    ],
    joins: [
      [8, 1],
      [8, 6],
      [6, 3],
      [8, 0],
    ],
    bearing: 1,
  },
] as const

// A pipe's north, east, south and west openings are bits 1, 2, 4 and 8.
// Each piece has precisely two openings. Follow the current from the west
// end of the middle row until it reaches the outlet or a dry joint.
export const route = [6, 12, 6, 9, 5, 6, 3, 3, 9] as const
export const rotatePipe = (mask: number) => ((mask << 1) & 15) | (mask >> 3)
export const newPipes = () => [12, 6, 6, 12, 10, 9, 6, 6, 12]
export function turn(pipes: number[], i: number) {
  const next = pipes.slice()
  next[i] = rotatePipe(next[i])
  return next
}
export function millFlow(pipes: number[]) {
  const wet = new Map<number, number>()
  let tile = 3
  let inlet = 8
  while (tile >= 0 && tile < 9 && !wet.has(tile) && pipes[tile] & inlet) {
    wet.set(tile, inlet)
    const outlet = pipes[tile] ^ inlet
    if (tile === 5 && outlet === 2) return { wet, done: true }
    if ((outlet === 2 && tile % 3 === 2) || (outlet === 8 && tile % 3 === 0)) break
    tile += outlet === 1 ? -3 : outlet === 2 ? 1 : outlet === 4 ? 3 : -1
    inlet = outlet > 2 ? outlet >> 2 : outlet << 2
  }
  return { wet, done: false }
}
function validatePipes(input: unknown, mill: boolean) {
  if (
    Array.isArray(input) &&
    input.length === 9 &&
    input.every((mask, i) => (i === 4 ? [5, 10] : [3, 6, 9, 12]).includes(mask)) &&
    millFlow(input).done === mill
  )
    return input.slice() as number[]
  return mill ? [...route] : newPipes()
}
export type Species = 0 | 1 | 2 | 3
export type Seed = 0 | 1 | 2
export type Pot = { seed: Seed; stage: 1 | 2 | 3 } | null
type CatchRecord = { caught: number; best: number; last?: number }
export type Progress = {
  fish: Partial<Record<Species, CatchRecord>>
  fed: number
  supper?: {id:0|1; caught:number}
  trust: number
  flowers: number
  blooms: number[]
  harvestsByPot: number[]
  plots: Pot[]
  mill: boolean
  pipes: number[]
  stars: number
  trace: number
  shrine: boolean
  signs: number
  tree: boolean
  tea: boolean
  brews: number
  gentle: boolean
}

export const SAVE_KEY = 'willow.brook.play.2'
export const OLD_KEY = 'willow.brook.play.1'
const MAX_COUNT = 1e8
const count = (n: unknown, max = MAX_COUNT) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? Math.min(n, max) : 0
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function sanitise(input: unknown): Progress {
  const raw = isRecord(input) ? input : {}
  const fish: Progress['fish'] = {}
  for (const id of [0, 1, 2, 3] as const) {
    const row = isRecord(raw.fish) ? raw.fish[id] : null
    if (!isRecord(row)) continue
    const caught = count(row.caught)
    const { min, max } = species[id]
    const best = count(row.best)
    const last = count(row.last)
    if (caught && best >= min && best <= max) {
      fish[id] = { caught, best, ...(last >= min && last <= best ? { last } : {}) }
    }
  }
  const plots = ([0, 1, 2] as const).map<Pot>((i) => {
    const pot = Array.isArray(raw.plots) ? raw.plots[i] : null
    if (!isRecord(pot)) return null
    const { seed, stage } = pot
    return (seed === 0 || seed === 1 || seed === 2) && (stage === 1 || stage === 2 || stage === 3)
      ? { seed, stage }
      : null
  })
  const blooms = seeds.map((_, i) => count(Array.isArray(raw.blooms) ? raw.blooms[i] : 0))
  const harvestsByPot = plots.map((_, i) =>
    count(Array.isArray(raw.harvestsByPot) ? raw.harvestsByPot[i] : 0),
  )
  const meal=isRecord(raw.supper)?raw.supper:null
  const caught=count(meal?.caught)
  const supper=meal&&(meal.id===0||meal.id===1)&&caught>0&&caught<=(fish[meal.id]?.caught??0)
    ? {id:meal.id as 0|1,caught} : undefined
  const fed = count(raw.fed)
  const flowers = count(raw.flowers)
  const mill = raw.mill === true
  const shrine = raw.shrine === true && mill && flowers > 0
  const stars = count(raw.stars, 3)
  const trace = count(raw.trace)
  const tea = raw.tea === true
  return {
    fish,
    ...(supper?{supper}:{}),
    fed,
    flowers,
    plots,
    blooms,
    harvestsByPot,
    mill,
    pipes: validatePipes(raw.pipes, mill),
    shrine,
    signs: shrine ? 3 : mill && flowers ? Math.min(2, count(raw.signs)) : 0,
    trust: Math.max(fed ? 2 : 0, count(raw.trust, 3)),
    stars,
    trace: stars < 3 && trace < charts[stars].points.length ? trace : 0,
    tea,
    brews: tea && count(raw.brews) < 8 ? count(raw.brews) : 0,
    tree: shrine && raw.tree === true,
    gentle: raw.gentle === true,
  }
}

export type Discovery =
  | { type: 'timing'; gentle: boolean }
  | { type: 'land'; id: Species; length: number }
  | { type: 'share'; id: Species }
  | { type: 'pack'; id: Species }
  | { type: 'offer' }
  | { type: 'pet' }
  | { type: 'plant'; slot: number; seed: Seed }
  | { type: 'water'; slot: number; night: boolean }
  | { type: 'irrigate'; night: boolean }
  | { type: 'harvest'; slot: number }
  | { type: 'turn'; index: number }
  | { type: 'trace'; chart: number; star: number }
  | { type: 'sign'; index: number }
  | { type: 'tree' }
  | { type: 'taste'; blend: number }

export function canWater(plot: Pot, night: boolean) {
  return !!plot && plot.stage < 3 && (plot.seed !== 2 || plot.stage === 1 || night)
}

export function update(state: Progress, event: Discovery): Progress {
  switch (event.type) {
    case 'timing':
      return event.gentle === state.gentle ? state : { ...state, gentle: event.gentle }
    case 'land': {
      const { id, length } = event
      if (!Number.isInteger(length) || length < species[id].min || length > species[id].max) return state
      const previous = state.fish[id]
      const row: CatchRecord = {
        caught: count((previous?.caught ?? 0) + 1),
        best: Math.max(previous?.best ?? 0, length),
        last: length,
      }
      return { ...state, fish: { ...state.fish, [id]: row } }
    }
    case 'pack': {
      const id=event.id,caught=state.fish[id]?.caught
      if(state.supper||(id!==0&&id!==1)||!caught)return state
      return {...state,supper:{id,caught}}
    }
    case 'offer': {
      if(!state.supper)return state
      const {supper,...rest}=state
      return update(rest,{type:'share',id:supper.id})
    }
    case 'share':
      if (!state.fish[event.id] || event.id > 1) return state
      return { ...state, fed: count(state.fed + 1), trust: Math.min(3, Math.max(2, state.trust + 1)) }
    case 'pet': {
      const trust = state.fed ? 3 : Math.max(1, state.trust)
      return state.trust === trust ? state : { ...state, trust }
    }
    case 'plant': {
      const { slot, seed } = event
      if (state.plots[slot] !== null || (seed === 2 && !state.fed) || !seeds[seed]) return state
      const plots = state.plots.slice()
      plots[slot] = { seed, stage: 1 }
      return { ...state, plots }
    }
    case 'water':
    case 'irrigate': {
      if (event.type === 'irrigate' && !state.mill) return state
      const plots = state.plots.slice()
      let changed = false
      for (const [slot, plot] of plots.entries()) {
        if (event.type === 'water' && event.slot !== slot) continue
        if (!plot || !canWater(plot, event.night)) continue
        plots[slot] = { seed: plot.seed, stage: plot.stage === 1 ? 2 : 3 }
        changed = true
      }
      return changed ? { ...state, plots } : state
    }
    case 'harvest': {
      const plot = state.plots[event.slot]
      if (plot?.stage !== 3) return state
      const plots = state.plots.slice()
      plots[event.slot] = null
      const blooms = state.blooms.slice()
      blooms[plot.seed] = count(blooms[plot.seed] + 1)
      const harvestsByPot = state.harvestsByPot.slice()
      harvestsByPot[event.slot] = count(harvestsByPot[event.slot] + 1)
      return { ...state, plots, blooms, harvestsByPot, flowers: count(state.flowers + 1) }
    }
    case 'turn': {
      if (state.mill || !state.pipes[event.index]) return state
      const pipes = turn(state.pipes, event.index)
      return { ...state, pipes, mill: millFlow(pipes).done }
    }
    case 'trace': {
      if (event.chart !== state.stars || state.stars >= charts.length || event.star !== state.trace)
        return state
      const trace = state.trace + 1
      return trace === charts[event.chart].points.length
        ? { ...state, stars: state.stars + 1, trace: 0 }
        : { ...state, trace }
    }
    case 'sign': {
      if (state.shrine || !state.mill || !state.flowers || state.signs !== event.index) return state
      const signs = state.signs + 1
      return { ...state, signs, shrine: signs === 3 }
    }
    case 'tree':
      return !state.shrine || state.tree ? state : { ...state, tree: true }
    case 'taste': {
      if (!blends[event.blend] || state.brews & (1 << event.blend)) return state
      return { ...state, tea: true, brews: state.brews | (1 << event.blend) }
    }
  }
}

// A visit can outlive another tab at the same address. Apply its actions
// to the current journal. A tap on a flower belongs to the plant that was
// under the visitor's finger, never a new planting in that pot.
type Entry = { seen: Progress; event: Discovery }
function applyEntry(latest: Progress, { seen, event }: Entry) {
  if(event.type==='offer'&&(seen.supper?.id!==latest.supper?.id||seen.supper?.caught!==latest.supper?.caught))return latest
  if (event.type === 'water' || event.type === 'harvest') {
    const a = seen.plots[event.slot],
      b = latest.plots[event.slot]
    if (!a || !b || a.seed !== b.seed || a.stage !== b.stage) return latest
    // The same species can grow back to the same stage between two visits.
    if (seen.harvestsByPot[event.slot] !== latest.harvestsByPot[event.slot]) return latest
  }
  return update(latest, event)
}

// Some WebKit processes receive localStorage events after the next tab
// has the lock. Keep the last transition in a single transactional slot.
// Only a page open during that transition, still seeing the exact prior
// bytes, may use it. It is never read to restore a save on page load.
type Receipt = { before: string; after: string; time: number }
function journalChannel() {
  let connection: Promise<IDBDatabase> | undefined
  function open() {
    return (connection ??= new Promise<IDBDatabase>((ok, fail) => {
      const request = indexedDB.open(SAVE_KEY + '.exchange', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('last')
      request.onerror = request.onblocked = () => fail()
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          connection = undefined
        }
        ok(db)
      }
    }))
  }
  return async (commit: (recent?: Receipt) => Receipt | undefined) => {
    const db = await open()
    await new Promise<void>((ok, fail) => {
      const tx = db.transaction('last', 'readwrite')
      tx.oncomplete = () => ok()
      tx.onabort = () => fail()
      const store = tx.objectStore('last')
      const read = store.get(0)
      read.onsuccess = () => {
        const written = commit(read.result)
        if (written) store.put(written, 0)
      }
    })
  }
}

export function createRecords(change: (state: Progress, remote?: boolean) => void) {
  const opened = Date.now(),
    exchange = journalChannel()
  let saved = true
  function raw(key: string) {
    try {
      return localStorage.getItem(key)
    } catch {
      saved = false
      return null
    }
  }
  function parse(v: string | null) {
    try {
      if (v) {
        const raw: unknown = JSON.parse(v)
        if (
          isRecord(raw) &&
          ('fish' in raw || 'plots' in raw || 'mill' in raw || 'fed' in raw || 'stars' in raw)
        )
          return sanitise(raw)
      }
    } catch {
      /* Try a previous edition when the current one is malformed. */
    }
  }
  let written = raw(SAVE_KEY)
  let state = parse(written) ?? parse(raw(OLD_KEY)) ?? sanitise({})
  function write() {
    if (!saved) return
    try {
      const text = JSON.stringify(state)
      if (text !== written) localStorage.setItem(SAVE_KEY, text)
      written = text
    } catch {
      saved = false
    }
  }
  write()
  const pending: Entry[] = []
  function newer(recent?: Receipt) {
    if (!saved) return
    let text = raw(SAVE_KEY)
    if (text && recent && recent.time >= opened && recent.before === text && typeof recent.after === 'string')
      text = recent.after
    if (text === written || !saved) return
    const incoming = parse(text)
    if (incoming) written = text
    return incoming
  }
  function refresh() {
    if (pending.length) return false
    const other = newer()
    if (!other) return false
    state = other
    change(state, true)
    return true
  }
  // The game changes immediately. Serialize a burst of writes (for
  // example, a continuous trace through six stars) in one origin lock.
  // A navigation must not depend on one last asynchronous callback.
  function commit(recent?: Receipt): Receipt | undefined {
    if (!pending.length) return
    const other = newer(recent)
    const before = written
    const optimistic = other && JSON.stringify(state)
    if (other) state = pending.reduce(applyEntry, other)
    pending.length = 0
    write()
    if (optimistic && JSON.stringify(state) !== optimistic) change(state, true)
    if (saved && before && written && before !== written) return { before, after: written, time: Date.now() }
  }
  function flush() {
    commit()
  }
  function save(entry: Entry) {
    if (!saved) return
    if (pending.push(entry) > 1) return
    try {
      if (typeof window !== 'undefined' && window.navigator.locks) {
        void window.navigator.locks.request(SAVE_KEY, () => exchange(commit).catch(flush)).catch(flush)
        return
      }
    } catch {
      /* Synchronous writes also support origins without Web Locks. */
    }
    flush()
  }
  let canShare: Species | undefined
  function record(event: Discovery) {
    if (event.type === 'share' || event.type==='pack') {
      if (canShare !== event.id) return state
      canShare = undefined
    }
    const seen = state
    const entry = { seen, event }
    const other = pending.length ? undefined : newer()
    const base = other ?? seen
    const next = other ? applyEntry(other, entry) : update(seen, event)
    if (next !== base) {
      if (event.type === 'land') canShare = event.id
      state = next
      save(entry)
      change(state, !!other)
    } else if (other) {
      state = other
      change(state, true)
    }
    return state
  }
  return {
    get state() {
      return state
    },
    get saved() {
      return saved
    },
    release() {
      canShare = undefined
    },
    refresh,
    flush,
    record,
  }
}

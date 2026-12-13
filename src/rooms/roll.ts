// A take stores only timed key and pedal changes. Time begins at the first
// hammer strike so that finding a key doesn't create a long silent lead-in.
export type Strike = [time: number, note: number, down: boolean]
export const limits = {ms: 90000, events: 1600}
const storage = 'willow.brook.piano.1'
const read = (): Strike[] => {
  try {
    const raw = localStorage.getItem(storage)
    if (!raw || raw.length > 36000) return []
    const roll: unknown = JSON.parse(raw)
    if (!Array.isArray(roll) || roll.length > limits.events) return []
    let last = 0
    for (const edge of roll) {
      if (!Array.isArray(edge) || edge.length !== 3) return []
      const [t, key, down] = edge
      if (!Number.isInteger(t) || t < last || t > limits.ms || typeof down !== 'boolean') return []
      if (!Number.isInteger(key) || (key !== 0 && (key < 36 || key > 84))) return []
      last = t
    }
    return roll
  } catch { return [] }
}

export class MusicRoll {
  mode: 'record'|'play'|'idle' = 'idle'
  private last?: Strike[]
  private track: Strike[] = []
  private start?: number
  private index = 0
  get ready() {
    this.last ??= read()
    return this.last.length > 0
  }

  record() {
    this.start = undefined
    this.track = []
    this.mode = 'record'
  }
  play() {
    if (!this.ready) return
    this.mode = 'play'
    this.track = this.last!
    this.start = performance.now()
    this.index = 0
  }
  elapsed() {
    return this.start === undefined ? 0 : Math.round(performance.now() - this.start)
  }
  change(key: number, down: boolean, pedal: boolean) {
    if (this.mode !== 'record' || this.track.length >= limits.events) return
    if (this.start === undefined) {
      if (!key || !down) return
      this.start = performance.now()
      if (pedal) this.track.push([0, 0, true])
    }
    this.track.push([Math.min(limits.ms, this.elapsed()), key, down])
  }
  // A single frame may contain every note of a chord.
  advance(hit: (key: number, down: boolean) => void) {
    if (this.mode === 'idle') return false
    const elapsed = this.elapsed()
    if (this.mode === 'record') return elapsed >= limits.ms || this.track.length >= limits.events
    while (this.index < this.track.length && elapsed >= this.track[this.index][0]) {
      const [, key, down] = this.track[this.index++]
      hit(key, down)
    }
    return elapsed > this.track[this.track.length - 1][0] + 100
  }
  stop() {
    if (this.mode === 'record' && this.track.length) {
      this.last = this.track
      try { localStorage.setItem(storage, JSON.stringify(this.last)) } catch { /* Keep the take in memory. */ }
    }
    this.mode = 'idle'
  }
}

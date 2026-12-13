// Minimal WebAssembly host shared by the dedicated browser worker and the
// native-parity test. There is no virtual filesystem or general UCI input.
export const netFile = 'marvelous-60c67769.bin'
export const netSize = 25_200_704
export type Line = { depth: number; moves: string[]; score: number; mate: boolean }
export type Choice = { best: string; lines: Line[]; nodes: number; ideas: string[] }
export type Search = {
  moves: string[]
  budget: number
  depth: number
  variations: number
}

type Exports = {
  memory: WebAssembly.Memory
  _initialize(): void
  network(): number
  moves(): number
  boot(): number
  think(count: number, depth: number, milliseconds: number, variations: number): number
}
const lan = /^[a-h][1-8][a-h][1-8][qrbn]?$/

// Read directly into WASM linear memory. Only the running mean of one king
// bucket is needed. The gzip CRC covers the packed stream. A verifier checks
// all 25,200,704 decoded bytes against the original network SHA-256.
export async function unpack(
  stream: ReadableStream<Uint8Array<ArrayBuffer>>,
  weights: Int16Array,
  progress: (percent: number) => void,
) {
  const reader = stream.pipeThrough(new DecompressionStream('gzip')).getReader()
  const stride = 768 * 1024
  const sum = new Int32Array(stride)
  let n = 0,
    escaped = 0,
    low = 0,
    marker = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      for (const byte of value) {
        if (n >= weights.length) throw Error('Too many parameters')
        const offset = n % stride,
          bucket = (n / stride) | 0
        let parameter: number
        if (escaped === 1) {
          low = byte
          escaped = 2
          continue
        } else if (escaped === 2) {
          parameter = ((low | (byte << 8)) << 16) >> 16
          escaped = 0
        } else if (byte === 128) {
          escaped = 1
          continue
        } else {
          const mean = bucket && bucket < 16 ? Math.trunc(sum[offset] / bucket) : 0
          parameter = mean + ((byte << 24) >> 24)
        }
        sum[offset] += parameter
        weights[n++] = parameter
      }
      const percent = Math.trunc((n * 20) / weights.length) * 5
      if (percent > marker) progress((marker = percent))
    }
    if (escaped || n !== netSize / 2) throw Error('Incomplete parameters')
  } finally {
    reader.releaseLock()
  }
}

export async function compile(bytes: ArrayBuffer) {
  let host: Exports
  let consume: (line: string) => void = () => {}
  let pending = ''
  const decoder = new TextDecoder()
  const imports = {
    wasi_snapshot_preview1: {
      proc_exit: () => {
        throw Error('Engine stopped')
      },
      clock_time_get: (_clock: number, _precision: bigint, time: number) => {
        new DataView(host.memory.buffer).setBigUint64(
          time,
          BigInt(Math.trunc(performance.now() * 1_000_000)),
          true,
        )
        return 0
      },
      environ_sizes_get: (count: number, size: number) => {
        const data = new DataView(host.memory.buffer)
        data.setUint32(count, 0, true)
        data.setUint32(size, 0, true)
        return 0
      },
      environ_get: () => 0,
      fd_close: () => 8,
      fd_seek: () => 8,
      fd_write: (file: number, vectors: number, count: number, written: number) => {
        const memory = host.memory.buffer
        const words = new DataView(memory)
        let size = 0
        for (let i = 0; i < count; i++) {
          const p = words.getUint32(vectors + 8 * i, true)
          const len = words.getUint32(vectors + 8 * i + 4, true)
          if (file === 1) pending += decoder.decode(new Uint8Array(memory, p, len))
          size += len
        }
        words.setUint32(written, size, true)
        let next
        while ((next = pending.indexOf('\n')) >= 0) {
          consume(pending.slice(0, next))
          pending = pending.slice(next + 1)
        }
        return 0
      },
    },
  }
  const { instance } = await WebAssembly.instantiate(bytes, imports)
  host = instance.exports as unknown as Exports
  host._initialize()
  const weights = new Int16Array(host.memory.buffer, host.network(), netSize / 2)
  const moves = new Uint8Array(host.memory.buffer, host.moves(), 1024 * 6)

  function play({ moves: history, budget, depth, variations }: Search): Choice {
    if (history.length > 1024) throw Error('Game too long')
    moves.fill(0)
    history.forEach((move, i) => {
      if (!lan.test(move)) throw Error('Bad square')
      for (let j = 0; j < move.length; j++) moves[6 * i + j] = move.charCodeAt(j)
    })
    let best = '',
      nodes = 0
    const lines: Line[] = []
    // Watch mode can trace a discarded favourite before revealing the
    // final one. Keep only first moves that actually led a search depth.
    const ideas: string[] = []
    pending = ''
    consume = (s) => {
      if (s.startsWith('bestmove ')) best = s.split(' ')[1]
      const m =
        /^info depth (\d+) seldepth \d+ multipv (\d+) score (cp|mate) (-?\d+) .*?nodes (\d+) .*? pv (.*)$/.exec(
          s,
        )
      if (!m) return
      const id = Number(m[2]) - 1
      if (id < 0 || id >= variations) return
      const moves = m[6].split(' ').slice(0, 10)
      if (!moves.length || !moves.every((s) => lan.test(s))) return
      nodes = Number(m[5])
      lines[id] = { depth: Number(m[1]), mate: m[3] === 'mate', score: Number(m[4]), moves }
      if (!id && ideas.at(-1) !== moves[0]) ideas.push(moves[0])
    }
    const result = host.think(history.length, depth, budget, variations)
    consume = () => {}
    if (!result || !lan.test(best)) throw Error('No legal reply')
    return { best, nodes, lines: lines.filter(Boolean), ideas }
  }

  return {
    weights,
    ready: () => {
      if (!host.boot()) throw Error('Engine could not start')
      return play
    },
  }
}

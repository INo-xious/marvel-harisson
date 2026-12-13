import { compile, netFile, unpack, type Search } from './marvelous'

// The browser worker is the only search thread. It can be terminated
// immediately during either the initial download or a deep calculation.
const post = (value: object) => self.postMessage(value)
async function asset(name: string, reload: boolean) {
  const r = await fetch('/chess/' + name, {
    mode: 'same-origin',
    credentials: 'omit',
    cache: reload ? 'reload' : 'force-cache',
    redirect: 'error',
  })
  if (!r.ok || !r.body) throw Error('Chess files unavailable')
  return r
}
async function start(reload: boolean) {
  let core
  try {
    const bytes = await (await asset('marvelous-simd.wasm?v=15240448', reload)).arrayBuffer()
    core = await compile(bytes)
  } catch {
    const bytes = await (await asset('marvelous.wasm?v=366d6183', reload)).arrayBuffer()
    core = await compile(bytes)
  }
  const data = await asset(netFile, reload)
  await unpack(data.body!, core.weights, (loading) => post({ loading }))
  return core.ready()
}

let engine: ReturnType<typeof start> | undefined
self.onmessage = async (event: MessageEvent<Search & { reload: boolean }>) => {
  try {
    const think = await (engine ??= start(event.data.reload))
    post({ ready: true })
    const result = think(event.data)
    post({ result })
  } catch {
    post({ failed: true })
  }
}

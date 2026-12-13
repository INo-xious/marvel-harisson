import type { Pace } from './game'

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const aborted = () => {
      clearTimeout(timer)
      reject()
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', aborted)
      resolve()
    }, ms)
    signal.addEventListener('abort', aborted, { once: true })
  })

// Static copies outside loopback always stay in two-player mode. A Vite
// preview can opt in to the same local helper as a development visit.
type Request = { check: true } | { moves: string[]; level: Pace }
export async function ask(data: Request, controller: AbortController) {
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) ||
    !['http:', 'https:'].includes(location.protocol)
  )
    return
  const signal = controller.signal
  const timer = setTimeout(() => controller.abort(), 4500)
  try {
    if ('moves' in data) {
      if (data.moves.length > 384) return
      await pause(270, signal)
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await fetch('/__willow/chess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Willow-Chess': '1' },
        cache: 'no-store',
        mode: 'same-origin',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify(data),
        signal,
      })
      if (response.status === 429 && attempt < 2) {
        await pause(320, signal)
        continue
      }
      if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json'))
        return
      const payload: unknown = await response.json()
      if (!payload || typeof payload !== 'object') return
      if ('check' in data) return 'available' in payload && payload.available === true
      if ('move' in payload && typeof payload.move === 'string') return payload.move
      return
    }
  } catch {
    /* No local engine, an interrupted search or a closed table. */
  } finally {
    clearTimeout(timer)
  }
}

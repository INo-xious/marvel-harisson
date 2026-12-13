import type { Choice, Search } from './marvelous'
import type { Pace } from './game'

export const supported = () =>
  typeof Worker !== 'undefined' &&
  typeof WebAssembly !== 'undefined' &&
  typeof DecompressionStream !== 'undefined'

const presets = {
  quick: { budget: 100, depth: 2 },
  steady: { budget: 240, depth: 6 },
  deep: { budget: 680, depth: 14 },
}

// A single table can own only one search at a time. Every cancellation
// discards that worker, so a late result can never mutate another position.
export class BrowserEngine {
  private worker?: Worker
  private release = 0
  private pending?: () => void
  private reload = false

  private terminate() {
    clearTimeout(this.release)
    this.worker?.terminate()
    this.worker = undefined
  }

  dispose() {
    this.pending?.()
    this.terminate()
  }

  search(
    moves: string[],
    level: Pace | 'study',
    signal: AbortSignal,
    progress: (percent: number) => void,
  ): Promise<Choice | undefined> {
    if (signal.aborted || !supported()) return Promise.resolve(undefined)
    this.pending?.()
    clearTimeout(this.release)
    const request: Search =
      level === 'study'
        ? { moves, variations: 3, depth: 13, budget: 480 }
        : { moves, variations: 1, ...presets[level] }
    const cold = !this.worker
    try {
      this.worker ??= new Worker(new URL('./engine.worker.ts', import.meta.url), {
        type: 'module',
        name: 'Marvelous · Garden Library',
      })
    } catch {
      return Promise.resolve(undefined)
    }
    const worker = this.worker
    return new Promise((resolve) => {
      let timer = 0,
        done = false
      const finish = (value?: Choice) => {
        if (done) return
        done = true
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        this.pending = undefined
        worker.onmessage = worker.onerror = worker.onmessageerror = null
        if (!value) {
          this.terminate()
          if (!signal.aborted) this.reload = true
        } else {
          this.reload = false
          this.release = window.setTimeout(() => this.terminate(), 120_000)
        }
        resolve(value)
      }
      const cancel = () => finish()
      const limit = (ms: number) => {
        clearTimeout(timer)
        timer = window.setTimeout(cancel, ms)
      }
      this.pending = cancel
      signal.addEventListener('abort', cancel, { once: true })
      worker.onmessage = ({ data }) => {
        if (typeof data?.loading === 'number') {
          limit(45_000)
          progress(data.loading)
        } else if (data?.ready) {
          limit(4_000)
          progress(100)
        } else finish(data?.result)
      }
      worker.onerror = worker.onmessageerror = (event: Event) => {
        event.preventDefault()
        cancel()
      }
      limit(cold ? 45_000 : 5_000)
      if (cold) progress(0)
      worker.postMessage({ ...request, reload: this.reload })
    })
  }
}

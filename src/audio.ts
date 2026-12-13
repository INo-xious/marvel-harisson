import { makeStage, type SoundFrame } from './music/stage'
export type { SoundFrame } from './music/stage'

const key = 'willow.brook.sound.1'

/** Call unlock in a trusted user gesture. Reading an opted-in preference
 * alone must never start a context, request permission or play a note. */
export function createAudio() {
  let enabled = false, paused = false, disposed = false, live = false
  let ctx: AudioContext | null = null
  let stage: ReturnType<typeof makeStage> | null = null
  let pending: Promise<void> | null = null
  let quiet: ReturnType<typeof setTimeout> | undefined
  try { enabled = localStorage.getItem(key) === 'on' } catch { /* In-memory preference. */ }

  function remember(value: boolean) {
    enabled = value
    try { localStorage.setItem(key, value ? 'on' : 'off') } catch { /* Storage can be unavailable. */ }
  }

  function silence() {
    clearTimeout(quiet)
    if (live && ctx) stage?.fade(false, ctx.currentTime)
    live = false
    // Let the gain reach silence before stopping the hardware clock.
    if (ctx) quiet = setTimeout(() => {
      if ((!enabled || paused) && ctx?.state === 'running') void ctx.suspend().catch(() => {})
    }, 110)
  }

  async function start() {
    try {
      if (!ctx || ctx.state === 'closed') {
        const Context = window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Context) throw new Error('Web Audio is not supported')
        ctx = new Context({ latencyHint: 'interactive' })
        stage = null
        live = false
      }
      const device = ctx
      if (device.state !== 'running') await device.resume()
      if (disposed || ctx !== device) return
      if (!enabled || paused) {
        silence()
        return
      }
      if(!stage){
        const active=stage=makeStage(device)
        // Never wait on an animal sound to start the score. The decode
        // belongs to this graph and cannot start a voice on its own.
        for(const [id,name] of [['purr','breath'],['mew','hello']] as const){
          void fetch('/audio/moth-'+name+'.mp3').then(async response=>{
            if(!response.ok)return
            const clip=await device.decodeAudioData(await response.arrayBuffer())
            if(!disposed&&stage===active)active.voice(id,clip)
          }).catch(()=>{})
        }
      }
      stage.fade(true, device.currentTime)
      live = true
    } catch (err) {
      if (disposed) return
      // A policy failure can be retried by the next gesture. Hardware or
      // unsupported-API failures leave an honest, usable Off switch.
      if (!(err instanceof DOMException && err.name === 'NotAllowedError')) {
        remember(false)
        silence()
      }
    }
  }

  async function unlock() {
    if (disposed || !enabled || paused || (live && ctx?.state === 'running')) return
    clearTimeout(quiet)
    pending ??= start().finally(() => { pending = null })
    await pending
  }

  async function toggle() {
    if (disposed) return
    remember(!enabled)
    if (!enabled) silence()
    else await unlock()
  }

  function suspend(value: boolean) {
    if (disposed || paused === value) return
    paused = value
    if (value) silence()
    else if (ctx) void unlock()
  }

  return {
    get enabled() { return enabled },
    get context(){return enabled&&!paused&&!disposed?ctx??undefined:undefined},
    toggle, unlock, suspend,
    step(dt: number, params: SoundFrame) {
      if (live && ctx?.state === 'running') stage?.step(dt, params, ctx.currentTime)
    },
    cue(name: string, note?: number) {
      if (live && ctx?.state === 'running') stage?.cue(name, note, ctx.currentTime)
    },
    dispose() {
      if (disposed) return
      disposed = true
      live = false
      clearTimeout(quiet)
      stage?.dispose()
      if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
      stage = null
      ctx = null
    },
  }
}

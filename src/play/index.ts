import {returnSpace} from '../ui/return-key'
import './play.css'
import { createRecords, SAVE_KEY, type Seed } from './model'
import { focus, type Activity, type PlayOptions, type PlayContext, type Session } from './context'
import { openJournal } from './journal'
import { fishing } from './fishing'
import { cat } from './cat'
import { garden } from './garden'
import { mill } from './mill'
import { sky } from './sky'
import { tea } from './tea'
import { tree } from './tree'
import { paint } from './paint'

export type { PlayOptions, PlayContext, Cue, Destination, Activity } from './context'
export type { Progress, Pot, Species, Seed } from './model'
export type Play = ReturnType<typeof createPlay>

export function createPlay(host: PlayOptions) {
  const lifetime = new AbortController()
  let session: Session = {}
  const records = createRecords((state, remote) => {
    host.change(state)
    if (remote) session.refresh?.()
  })
  let teardown: (() => void) | undefined
  let suspend: ((paused: boolean) => void) | undefined
  let current: Activity | undefined
  // Keep a place in this visit's book, without changing the saved collection.
  const bookmark: { flower?: Seed; fresh?: boolean } = {}
  let resting = false
  // A cast, trace or mechanism already in hand keeps its controls. The
  // next action or return reconciles its state with the other window.
  function receive() {
    if (!current) records.refresh()
    else session.checkSave?.()
  }
  window.addEventListener(
    'storage',
    (e) => {
      if (e.key === SAVE_KEY) receive()
    },
    lifetime,
  )
  window.addEventListener('pageshow', receive, lifetime)
  window.addEventListener('focus', receive, lifetime)
  window.addEventListener('pagehide', records.flush, lifetime)
  function close() {
    teardown?.()
    teardown = undefined
    suspend = undefined
    current = undefined
    resting = false
    session = {}
    records.refresh()
  }
  function open(activity: Activity, view?: 'close') {
    close()
    const listeners = new AbortController()
    const { signal } = listeners
    current = activity
    const screen = document.createElement('div')
    screen.className = 'wbp'
    screen.dataset.activity = activity
    if (host.reduced()) screen.classList.add('wbp-reduced')
    const stage = document.createElement('div')
    stage.className = 'wbp-stage'
    screen.append(stage)
    host.root.append(screen)
    let journal: ReturnType<typeof openJournal> | undefined, prior: HTMLElement | undefined
    let external = false,
      blur = false,
      paused = false
    const sync = () => {
      const next = external || blur || document.hidden || !!journal
      if (next === paused) return
      paused = next
      resting = paused
      stage.classList.toggle('wbp-paused', paused)
      session.pause?.(paused)
      host.pauseChanged?.(paused)
    }
    suspend = (on) => {
      external = on
      sync()
    }
    const back = () => {
      if (activity === 'journal') {
        host.close()
        return
      }
      journal?.detach()
      journal?.element.remove()
      journal = undefined
      stage.inert = false
      sync()
      if (prior?.isConnected) focus(prior)
    }
    function read() {
      if (journal || signal.aborted) return
      prior = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
      stage.inert = true
      const showCutting = !!bookmark.fresh && (activity === 'garden' || activity === 'journal')
      journal = openJournal(ctx, screen, back, activity !== 'journal', bookmark, showCutting)
      if (showCutting) bookmark.fresh = false
      sync()
    }
    const ctx: PlayContext = {
      ...host,
      records,
      stage,
      signal,
      journal: read,
      tuck: (seed) => {
        bookmark.flower = seed
        bookmark.fresh = true
      },
      paused: () => paused || signal.aborted,
    }
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || external) return
      if (
        !paused &&
        !journal &&
        event.code === 'KeyJ' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !(
          event.target instanceof HTMLElement &&
          event.target.closest('input,textarea,select,[contenteditable]')
        )
      ) {
        event.preventDefault()
        if (!event.repeat) read()
        return
      }
      if (event.key !== 'Escape' && !returnSpace(event)) return
      event.preventDefault()
      event.stopPropagation()
      if (event.repeat) return
      if (journal) {
        if (!journal.escape()) back()
      } else if (!session.escape?.()) host.close()
    }
    // Clicking blank scenery can move focus to the body while the world is inert.
    // Returning takes priority over a focused button's native Space click.
    window.addEventListener('keydown', e => {
      if (returnSpace(e)) key(e)
    }, { signal, capture: true })
    document.addEventListener('keydown', key, { signal })
    document.addEventListener('visibilitychange', sync, { signal })
    window.addEventListener(
      'blur',
      () => {
        blur = true
        sync()
      },
      { signal },
    )
    window.addEventListener(
      'focus',
      () => {
        blur = false
        sync()
      },
      { signal },
    )
    teardown = () => {
      listeners.abort()
      screen.remove()
    }
    switch (activity) {
      case 'fish':
        session = fishing(ctx)
        break
      case 'cat':
        session = cat(ctx)
        break
      case 'garden':
        session = garden(ctx, view === 'close')
        break
      case 'mill':
        session = mill(ctx)
        break
      case 'wheel':
        session = ctx.views?.()?.wheel(ctx) ?? {}
        break
      case 'arm':
        session = ctx.workbench?.(ctx) ?? {}
        break
      case 'paint':
        session = paint(ctx)
        break
      case 'sky':
        session = sky(ctx)
        break
      case 'tea':
        session = tea(ctx)
        break
      case 'shrine':
        session = ctx.views?.()?.visitShrine(ctx) ?? {}
        break
      case 'tree':
        session = tree(ctx)
        break
      case 'journal':
        read()
        break
    }
    sync()
  }
  return {
    open,
    close,
    pause(paused: boolean) {
      suspend?.(paused)
    },
    dispose() {
      lifetime.abort()
      records.flush()
      close()
    },
    timing(gentle?: boolean) {
      if (gentle !== undefined) records.record({ type: 'timing', gentle })
      return records.state.gentle
    },
    get state() {
      return records.state
    },
    get active() {
      return current
    },
    get suspended() {
      return resting
    },
  }
}

import type { createRecords, Progress, Seed } from './model'

export type Activity = 'fish' | 'cat' | 'journal' | 'garden' | 'mill' | 'wheel' | 'sky' | 'shrine' | 'tea' | 'tree' | 'arm' | 'paint'
export type Destination = 'bridge' | 'lake' | 'library' | 'mill' | 'observatory' | 'tea' | 'shrine' | 'tree'
export type Cue =
  | 'click'
  | 'splash'
  | 'pluck'
  | 'bell'
  | 'success'
  | 'error'
  | 'cast'
  | 'reel'
  | 'pour'
  | 'sow'
  | 'bloom'
  | 'snip'
  | 'wing'
  | 'dew'
  | 'water'
  | 'servo'
  | 'steep'
  | 'porcelain'
  | 'purr'
  | 'mew'
  | 'nibble'
  | 'turn'
  | 'star'
  | 'dab'
  | 'dip'

export interface PlayOptions {
  root: HTMLElement
  change: (state: Progress) => void
  close: () => void
  go: (place: Destination) => void
  switchActivity?: (next: Activity) => void
  pauseChanged?: (paused: boolean) => void
  aimAtMoonfish?: () => boolean
  carryingSeeds?: () => boolean
  takeSeeds?: () => void
  views?: () => import('./views').PlayViews | undefined
  audioOn?: (on?:boolean)=>boolean
  workbench?: (ctx:PlayContext)=>Session
  collect?: (id:string,label:string,detail:string)=>void
  garden?: () => import('../world/garden').Garden | undefined
  casement?: () => import('../world/casement').Casement | undefined
  moth?: () => import('../world/companion').Companion | undefined
  sound: (cue: Cue, note?: number) => void
  place: () => string
  night: () => boolean
  setNight: (night: boolean) => void
  /** Seconds until full darkness, measured on the valley clock. */
  nightfall?: () => number
  reduced: () => boolean
}
export interface PlayContext extends PlayOptions {
  stage: HTMLElement
  journal: () => void
  tuck?: (seed: Seed) => void
  signal: AbortSignal
  records: ReturnType<typeof createRecords>
  paused: () => boolean
}
export interface Session {
  pause?: (paused: boolean) => void
  escape?: () => boolean
  refresh?: () => void
  checkSave?: () => void
}

export function find<T extends HTMLElement = HTMLButtonElement>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector)
  if (!node) throw new Error('Missing activity control ' + selector)
  return node
}
export function focus(el: HTMLElement) {
  el.focus({ preventScroll: true })
}

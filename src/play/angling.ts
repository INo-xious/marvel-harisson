import type { Species } from './model'

export type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'fight' | 'landed'
export type Outcome = 'missed' | 'snapped' | 'slack' | 'retrieved'
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
export const castDuration = 0.62
export const hookWindow = 3.8
export const aimX = [0.23, 0.5, 0.77]
export const aimY = [0.54, 0.585, 0.53]
export const pools = ['Left pool', 'Middle pool', 'Right pool']
export const biteDelay = [1.8, 2.28, 2.64, 2.15]
const pullRate = [0.443, 0.399, 0.357, 0.328]
const tensionRate = [0.517, 0.593, 0.54, 0.617]

// The input layer chooses one of three distinct casting spots. Night only adds a koi
// after the River Fish is traced, so a bright reflection is also a reliable cue.
export function shoal(lake: boolean, mirror: boolean): Species[] {
  return lake ? [2, 1, mirror ? 3 : 0] : [1, 0, mirror ? 3 : 2]
}

// Fish and the reticle share this projection. The camera reveals more bank
// on a wide monitor. Keep the same river width rather than stretching to land.
export function castingField(width: number, height: number) {
  const span = Math.min(width, height)
  const center = width * 0.5 + Math.min((width - span) * 0.43, height * 0.068)
  return {
    center,
    span,
    project: (x: number) => center + (x - 0.5) * span,
    unproject: (pixel: number) => 0.5 + (pixel - center) / span,
  }
}

export const result: Record<Outcome, string> = {
  missed: 'It slipped away. Hook as soon as the float dips.',
  snapped: 'The line snapped. Let go when the tension climbs.',
  retrieved: 'Line retrieved. Choose a pool and cast again.',
  slack: 'Too much slack. Reel in short pulls to keep the fish close.',
}

export class Angling {
  get instruction() {
    if (this.urgent) return 'Let go now. Give the line some slack.'
    return this.gentle ? 'Tap the rod or water for a short pull.' : 'Hold the rod or press on the water to reel.'
  }
  get action() {
    if (this.urgent) return 'Let go!'
    if (this.reeling) return 'Reeling…'
    return this.gentle ? 'Reel a little' : 'Hold to reel'
  }
  phase: Phase = 'idle'
  age = 0
  held = false
  pull = 0
  tension = 0
  lane = 1
  x = aimX[1]
  y = aimY[1]
  outcome?: Outcome
  private id: Species = 0
  private pulse = 0
  private slack = 0
  get species() {
    return this.id
  }
  get reeling() {
    return this.held || this.pulse > 0
  }
  get urgent() {
    return this.tension >= 0.68
  }
  gentle: boolean
  constructor(gentle: boolean) {
    this.gentle = gentle
  }
  switchTiming() {
    this.gentle = !this.gentle
    this.resetInput()
    this.slack = 0
    if (this.phase === 'bite') this.age = 0
    if (this.gentle) this.tension = Math.min(this.tension, 0.6)
  }
  private transition(phase: Phase) {
    this.phase = phase
    this.age = 0
  }
  aim(x: number, y: number) {
    if (this.phase !== 'idle') return
    this.outcome = undefined
    this.x = clamp(x, 0.19, 0.85)
    this.y = clamp(y, 0.502, 0.657)
    this.lane = x < 0.36 ? 0 : x < 0.64 ? 1 : 2
  }
  choose(index: number) {
    const i = (index + 3) % 3
    this.aim(aimX[i], aimY[i])
  }
  cast(id: Species) {
    if (this.phase !== 'idle') return
    this.id = id
    this.outcome = undefined
    this.transition('cast')
  }
  hook() {
    if (this.phase !== 'bite') return
    this.resetInput()
    this.tension = 0.09
    this.pull = 0.03
    this.slack = 0
    this.transition('fight')
  }
  resetInput() {
    this.held = false
    this.pulse = 0
  }
  // A short tap on the hold control still moves the fish. Comfortable timing
  // schedules a single bounded pull. Additional taps cannot queue a second one.
  reel() {
    if (this.phase !== 'fight') return
    if (this.gentle) {
      if (this.pulse === 0) this.pulse = 0.56
    } else {
      this.held = true
      this.pulse = 0.11
    }
  }
  release() {
    this.held = false
  }
  reset(reason?: Outcome) {
    this.resetInput()
    this.pull = 0
    this.tension = 0
    this.outcome = reason
    this.transition('idle')
  }
  tick(seconds: number) {
    const dt = clamp(seconds, 0, 0.064)
    this.age += dt
    switch (this.phase) {
      case 'cast':
        if (this.age >= castDuration) this.transition('wait')
        break
      case 'wait':
        if (this.age >= biteDelay[this.id]) this.transition('bite')
        break
      case 'bite':
        if (!this.gentle && this.age >= hookWindow) this.reset('missed')
        break
      case 'fight': {
        const a = this.age
        const wave = [
          0.16 * Math.sin(4 * a),
          0.33 * Math.sin(7 * a),
          0.2 * Math.sin(2.3 * a),
          0.29 * Math.cos(5.1 * a),
        ][this.id]
        if (this.reeling) {
          this.pulse = Math.max(0, this.pulse - dt)
          this.slack = 0
          this.pull += dt * (this.gentle ? 0.49 : pullRate[this.id])
          this.tension = Math.min(
            this.gentle ? 0.6 : 1,
            this.tension + dt * tensionRate[this.id] * (1 + wave),
          )
        } else {
          this.slack += dt
          this.tension = Math.max(0, this.tension - dt * (this.gentle ? 1.2 : 0.82))
          if (!this.gentle) this.pull = Math.max(0, this.pull - dt * 0.044)
        }
        if (this.pull >= 1) {
          this.pull = 1
          this.resetInput()
          this.transition('landed')
        } else if (this.tension >= 1) this.reset('snapped')
        else if (!this.gentle && this.slack >= 18) this.reset('slack')
        break
      }
    }
  }
}

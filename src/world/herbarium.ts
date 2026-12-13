import * as T from 'three'
import { clamp, mix, smooth } from '../geo'
import { seeds, type Seed } from '../play/model'
import type { Finish } from './finish'
import { KeptBloom } from './kept-bloom'
import { P } from './mesh'
import { PressLight } from './press-light'
import { desk } from './press-desk'
import { SpecimenLeaf } from './press-paper'
import type { Painter } from './shade'

const { cos, sin, PI } = Math
type Page = { plate: KeptBloom; leaf: SpecimenLeaf }
type Change = { seed: Seed; direction: number }
type Crossing = Change & { progress: number; reverse: boolean; reopen: boolean }

export class Herbarium {
  scene = new T.Scene()
  eye = new T.PerspectiveCamera(30, 1, 0.048, 7)
  light: PressLight
  plate: KeptBloom
  private back: SpecimenLeaf
  private guards: SpecimenLeaf[]
  private cache = new Map<Seed, Page>()
  private last = ''
  age = 0
  time = 0
  value = 0
  raised = false
  yaw = 0
  tilt = 0
  spin = 0
  roll = 0
  hold = false
  paused = false
  private seen = false
  turn?: Crossing
  private waiting?: Change
  private delay = 0.93
  changed?: (raised: boolean) => void
  chapter?: () => void

  constructor(
    private art: Painter,
    public seed: Seed,
  ) {
    this.light = new PressLight(Math.min(innerWidth, innerHeight) < 600 ? 768 : 1024)
    desk(this.light, this.scene)
    this.back = new SpecimenLeaf(this.light, this.scene)
    this.guards = [new SpecimenLeaf(this.light, this.scene), new SpecimenLeaf(this.light, this.scene)]
    this.plate = this.create(seed).plate
    this.select(seed)
  }
  private create(seed: Seed) {
    const prior = this.cache.get(seed)
    if (prior) return prior
    const plate = new KeptBloom(this.art, seed, this.light.paint('PETAL'), this.light.paint('BRASS'))
    const leaf = new SpecimenLeaf(this.light, this.scene, plate, seeds[seed])
    const data = { plate, leaf }
    this.cache.set(seed, data)
    return data
  }
  // Each side has a plain guard sheet one card below the visible page.
  // Keep it under the stack until the sheet above starts to lift. This
  // preserves the exact visible edges on the first and last frames.
  private stack(left: number, right: number) {
    for (const [i, recess] of [right, left].entries()) {
      const guard = this.guards[i]
      guard.binding.visible = recess < 0.019
      guard.pose(i, 0.041 + recess)
    }
  }
  private openAt(seed: Seed) {
    this.turn = this.waiting = undefined
    this.seed = seed
    const { plate, leaf } = this.create(seed)
    for (const page of this.cache.values()) page.leaf.binding.visible = page.leaf === leaf
    this.plate = plate
    this.stack(0, 0)
    this.back.pose(1)
    leaf.pose(0)
  }
  select(seed: Seed) {
    this.openAt(seed)
    this.yaw = this.tilt = this.spin = this.roll = this.age = this.value = 0
    this.seen = this.hold = this.raised = false
    this.last = ''
    this.plate.pose(0)
    this.chapter?.()
  }
  get automatic() {
    return !this.seen && !this.turn
  }
  get destination() {
    return this.waiting?.seed ?? (this.turn && !this.turn.reverse ? this.turn.seed : this.seed)
  }
  // Keep only the most recent intention. A reversal rewinds the same hinge.
  turnTo(seed: Seed, direction: number, still: boolean) {
    if (still) {
      this.select(seed)
      return
    }
    if (this.turn) {
      this.waiting = undefined
      if (seed === this.seed && this.turn.progress === 0) {
        const { reopen } = this.turn
        this.openAt(seed)
        this.lift(reopen)
      } else if (seed === this.seed || seed === this.turn.seed) this.turn.reverse = seed === this.seed
      else this.waiting = { seed, direction }
    } else if (seed !== this.seed) {
      const reopen = this.raised || this.automatic
      this.lift(false)
      this.turn = { seed, direction, progress: 0, reverse: false, reopen }
      const page = this.create(seed)
      page.plate.pose(0)
      page.leaf.binding.visible = true
    }
    this.last = ''
    this.chapter?.()
  }
  private crossing(dt: number) {
    const flip = this.turn!
    if (this.value > 0 && !flip.reverse) return
    const direction = flip.reverse ? -1 : 1
    flip.progress = clamp(flip.progress + (direction * dt) / (this.waiting ? 0.49 : 0.695))
    if (flip.progress === 1 || (flip.reverse && flip.progress === 0)) {
      const next = this.waiting
      this.delay = 0.38
      this.select(flip.reverse ? this.seed : flip.seed)
      if (next) this.turnTo(next.seed, next.direction, false)
    }
  }
  private compose() {
    const flip = this.turn
    if (!flip) return
    const first = this.create(this.seed).leaf
    const next = this.create(flip.seed).leaf
    const forward = flip.direction > 0
    const active = forward ? first : next
    const under = forward ? next : first
    // A buckle changes sides under acceleration. The reverse shot uses
    // precisely the same geometry, down to the curl at the outer edge.
    const t = forward ? flip.progress : 1 - flip.progress
    const sweep = smooth(0, 1, t)
    const bend = 0.76 * sin(2 * PI * t) * sin(PI * t)
    const left = 0.041 * smooth(0.36, 0.86, sweep)
    const right = 0.041 * (1 - smooth(0.14, 0.64, sweep))
    active.pose(sweep, 0, bend)
    under.pose(0, right)
    this.back.pose(1, left)
    this.stack(left, right)
  }
  lift(raised: boolean) {
    this.seen = true
    if (raised && !this.raised && this.value === 0) this.yaw = this.tilt = this.spin = this.roll = 0
    if (!raised) this.home()
    if (this.raised !== raised) this.changed?.(raised)
    this.raised = raised
    this.last = ''
  }
  look(yaw: number, tilt: number) {
    this.yaw = yaw
    this.tilt = clamp(tilt, -1.18, 1.13)
    this.last = ''
  }
  home() {
    // During the rise the bearing is still easing in. Discard whole
    // revolutions only when one revolution is an identical pose.
    if (this.value >= 0.921) this.spin = Math.atan2(sin(this.spin), cos(this.spin))
    this.look(0, 0)
  }
  pose(aspect: number, still: boolean) {
    const breath = still ? 0 : sin(this.time * 2.08) * 0.74
    this.plate.pose(this.value, this.spin, this.roll, breath)
    this.light.life.value = smooth(0.24, 0.91, this.value)
    this.light.time.value = still ? 0 : this.time
    this.compose()
    const eye = this.eye
    eye.aspect = aspect
    const h = Math.max(1.166, 0.97 / aspect)
    eye.fov = (2 * Math.atan((0.5 * h) / 2.01) * 180) / Math.PI
    eye.position.set(-0.032, -0.316, 2.04)
    eye.up.set(sin(0.046), 1, 0)
    eye.lookAt(P(0, -0.007, 0.08))
    eye.updateProjectionMatrix()
    eye.updateMatrixWorld()
    this.scene.updateMatrixWorld(true)
  }
  draw(r: T.WebGLRenderer, finish: Finish, delta: number, still: boolean) {
    const aspect = innerWidth / innerHeight
    const key = aspect + '/' + finish.frame.width + '/' + finish.frame.height + '/' + still
    if ((this.paused || still) && this.last === key) return
    this.last = key
    const dt = this.paused || still ? 0 : Math.min(0.067, delta)
    this.age += dt
    this.time += dt
    if (still && this.turn) this.select(this.destination)
    if (this.automatic && this.age > this.delay && !still && !this.hold && !this.paused) this.lift(true)
    const duration = this.turn ? 0.424 : 1.24
    this.value = still ? Number(this.raised) : clamp(this.value + (this.raised ? dt : -dt) / duration)
    const step = still ? 1 : 1 - Math.exp(-(this.hold ? 24 : 11) * dt)
    this.spin = mix(this.spin, this.yaw, step)
    this.roll = mix(this.roll, this.tilt, step)
    if (this.turn && dt > 0) this.crossing(dt)
    this.pose(aspect, still)
    const u = finish.u
    const room = u.room.value,
      night = u.night.value,
      iris = u.throughGlass.value
    r.info.reset()
    try {
      this.light.cast(r, this.scene)
      u.room.value = 1
      u.night.value = 0
      u.throughGlass.value = 0
      finish.draw(r, this.scene, this.eye)
    } finally {
      u.room.value = room
      u.night.value = night
      u.throughGlass.value = iris
    }
  }
  dispose() {
    this.light.dispose()
    this.back.dispose()
    for (const page of this.guards) page.dispose()
    this.cache.forEach((v) => v.leaf.dispose())
    this.cache.clear()
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    this.scene.clear()
  }
}

import * as T from 'three'
import { clamp, smooth, TAU } from '../geo'
import { P } from './mesh'
import type { Study } from './reading-place'

const equator = P(Math.sin(0.374), Math.cos(0.374), 0)
const north = P(0, 1, 0)
const difference = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

class Prize {
  readonly origin: T.Vector3
  readonly initial: T.Quaternion
  readonly dot = P()
  phase = 0
  face = 0
  constructor(readonly body: T.Object3D) {
    this.origin = body.position.clone()
    this.initial = body.quaternion.clone()
  }
  reset() {
    this.body.position.copy(this.origin)
    this.body.quaternion.copy(this.initial)
  }
}

// A medal travels out from its backing pin, up to eye level and then
// settles. Moving it closer to the lens preserves its actual dimensions.
export class Cabinet {
  private prizes: Prize[] = []
  private globe?: T.Object3D
  private readonly eye: T.Vector3
  private readonly toward: T.Vector3
  private readonly upright: T.Quaternion
  private readonly close = P()
  private readonly lift = P(-Math.sin(0.716), 0, Math.cos(0.716))
  private readonly roll = new T.Quaternion()
  private turn = 0
  private goal = 0
  private speed = 0
  private selected = -1
  private ignoreClick = false
  private held?: {
    id: number
    x: number
    last: number
    t: number
    grip: number
    start: number
    spin: number
    turning: boolean
  }
  private stop = new AbortController()
  private lang = ''
  private watch?: MutationObserver
  private current?: HTMLElement
  private impulse = 0
  constructor(
    private root: HTMLElement,
    room: T.Group,
    private camera: T.PerspectiveCamera,
    detail: Study,
    private refresh: () => void,
    private reduced: () => boolean,
    private chime: (name: string, n?: number) => void,
  ) {
    this.eye = P(...detail.eye)
    this.toward = P(...detail.focus)
      .sub(this.eye)
      .normalize()
    this.upright = new T.Quaternion()
      .setFromRotationMatrix(new T.Matrix4().lookAt(this.eye, P(...detail.focus), north))
      .multiply(new T.Quaternion().setFromAxisAngle(north, 0.716 + 0.066))
    if (root.dataset.page === 'resume') this.globe = room.getObjectByName('Orrery')
    else
      for (let i = 0; i < 3; i++) {
        const part = room.getObjectByName('Prize' + i)
        if (part) this.prizes.push(new Prize(part))
      }
    this.mount()
    this.watch = new MutationObserver(() => this.mount())
    this.watch.observe(root, { childList: true })
    const options = { signal: this.stop.signal }
    root.addEventListener('pointerdown', this.down, options)
    root.addEventListener('pointermove', this.drag, options)
    root.addEventListener('pointerup', this.up, options)
    root.addEventListener('pointercancel', this.interrupt, options)
    root.addEventListener('lostpointercapture', this.interrupt, options)
    root.addEventListener('click', this.tap, { ...options, capture: true })
    // WebKit can leave focus on the document body after a pointer
    // gesture. Put a held medal back before closing the chapter.
    document.addEventListener('keydown', this.key, { ...options, capture: true })
    window.addEventListener('blur', this.cancel, options)
  }
  private mount() {
    this.cancel()
    this.current = this.root.querySelector<HTMLElement>('.folio-object')!
    this.lang = this.root.lang
    this.labels()
  }
  private labels() {
    if (this.globe) return
    const { root, selected: i } = this
    const jp = this.lang === 'ja'
    const back = root.querySelector<HTMLButtonElement>('.folio-put-back')!
    const buttons = root.querySelectorAll<HTMLButtonElement>('[data-prize]')
    const action = this.current?.querySelector<HTMLElement>('[data-action-name]')
    if (!back || !action) return
    if (i === -1) {
      delete root.dataset.prize
      action.textContent = jp ? 'メダルを見る' : 'Examine the medals'
    } else {
      root.dataset.prize = String(i)
      action.textContent = jp ? 'メダルを回す' : 'Turn the medal'
    }
    this.current?.setAttribute(
      'aria-label',
      i === -1 ? action.textContent : action.textContent + ' · ' + buttons[i]?.textContent,
    )
    if (document.activeElement === back && i === -1) this.current?.focus({ preventScroll: true })
    back.hidden = i === -1
    buttons.forEach((b, id) => {
      b.disabled = false
      b.setAttribute('aria-pressed', String(id === i))
    })
  }
  private choose(index: number) {
    this.cancel()
    this.selected = index
    this.speed = 0
    this.turn = this.prizes[index]?.face ?? 0
    this.goal = Math.round(this.turn / TAU) * TAU
    this.labels()
    this.refresh()
    this.chime(index < 0 ? 'click' : 'pluck', index + 2)
  }
  private flip() {
    const piece = this.prizes[this.selected]
    if (this.globe) {
      if (this.reduced()) this.turn += TAU / 6
      else this.speed = clamp(this.speed + 4.1, -5.4, 5.4)
      this.chime('turn')
    } else if (piece) {
      if (Math.abs(this.goal - this.turn) < Math.PI * 0.73) this.goal += Math.PI
      this.chime('turn')
    } else this.choose(0)
    this.refresh()
  }
  private nearest(x: number, y: number) {
    let best = -1,
      gap = Infinity
    const rect = this.current!.getBoundingClientRect()
    for (const [i, p] of this.prizes.entries()) {
      const v = p.body.getWorldPosition(p.dot).project(this.camera)
      const px = (v.x + 1) * innerWidth * 0.5,
        py = (1 - v.y) * innerHeight * 0.5
      const d = Math.hypot(px - x, py - y)
      if (d < Math.min(gap, Math.max(34, 0.16 * Math.min(rect.width, rect.height)))) {
        gap = d
        best = i
      }
    }
    return best
  }
  private tap = (e: MouseEvent) => {
    const target = (e.target as Element).closest<HTMLElement>(
      '[data-prize]:not(.folio),.folio-put-back,.folio-object',
    )
    if (!target || e.defaultPrevented || target.closest('[inert]')) return
    e.stopPropagation()
    if (target.classList.contains('folio-put-back')) {
      this.choose(-1)
      return
    }
    if (target.dataset.prize) {
      const i = Number(target.dataset.prize)
      this.choose(i === this.selected ? -1 : i)
      return
    }
    if (e.detail && this.ignoreClick) {
      this.ignoreClick = false
      return
    }
    if (!this.globe && this.selected === -1 && e.detail) {
      const i = this.nearest(e.clientX, e.clientY)
      if (i >= 0) {
        this.choose(i)
        return
      }
    }
    this.flip()
  }
  private key = (e: KeyboardEvent) => {
    if (
      !this.root.isConnected ||
      e.defaultPrevented ||
      e.isComposing ||
      e.keyCode === 229 ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      this.root.classList.contains('folio-open')
    )
      return
    if (e.key === 'Escape' && (this.held || this.selected >= 0)) {
      e.preventDefault()
      if (this.held) this.cancel()
      else if (!e.repeat) this.choose(-1)
      return
    }
    if (e.target !== this.current || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    if (e.repeat) return
    const d = e.key === 'ArrowLeft' ? -1 : 1
    if (this.globe) {
      this.turn += (d * Math.PI) / 8
      this.speed = 0
      this.refresh()
    } else this.choose(this.selected < 0 ? (d === 1 ? 0 : 2) : (this.selected + 3 + d) % 3)
  }
  private down = (e: PointerEvent) => {
    if (e.button || !e.isPrimary || this.held || !(e.target as Element).closest('.folio-object')) return
    this.ignoreClick = false
    if (!this.globe && this.selected < 0) return
    this.held = {
      id: e.pointerId,
      x: e.clientX,
      last: e.clientX,
      t: e.timeStamp,
      grip: this.turn,
      start: this.goal,
      spin: this.speed,
      turning: false,
    }
    this.speed = 0
    this.current?.setPointerCapture(e.pointerId)
  }
  private drag = (e: PointerEvent) => {
    const d = this.held
    if (!d || e.pointerId !== d.id) return
    const dx = e.clientX - d.x
    if (!d.turning && Math.abs(dx) < 5) return
    this.ignoreClick = d.turning = true
    const scale = Math.PI / Math.max(92, this.current!.clientWidth * 0.41)
    const v = ((e.clientX - d.last) * scale * 1000) / Math.max(10, e.timeStamp - d.t)
    this.impulse = clamp(v * 0.66 + this.impulse * 0.34, -7, 7)
    this.turn = d.grip + dx * scale
    d.last = e.clientX
    d.t = e.timeStamp
    this.refresh()
  }
  private up = (e: PointerEvent) => {
    const d = this.held
    if (!d || e.pointerId !== d.id) return
    this.held = undefined
    if (!d.turning) {
      this.speed = d.spin
      return
    }
    this.speed = this.reduced() || e.timeStamp - d.t > 100 ? 0 : this.impulse
    if (!this.globe) this.goal = Math.round((this.turn + this.speed * 0.104) / Math.PI) * Math.PI
    this.impulse = 0
    this.refresh()
  }
  private interrupt = (e: PointerEvent) => {
    if (this.held?.id === e.pointerId) this.cancel()
  }
  private cancel = () => {
    const d = this.held
    if (!d) return
    this.turn = d.grip
    this.speed = d.spin
    this.goal = d.start
    this.held = undefined
    this.impulse = 0
    if (this.current?.hasPointerCapture(d.id)) this.current.releasePointerCapture(d.id)
    this.refresh()
  }
  get moving() {
    return (
      !!this.held ||
      Math.abs(this.speed) > 0.06 ||
      this.prizes.some((p, i) => p.phase !== Number(i === this.selected))
    )
  }
  step(dt: number, rect: DOMRect) {
    const still = this.reduced()
    if (!this.held) {
      if (this.globe) {
        if (still) this.speed = 0
        else {
          this.turn += dt * (this.speed + 0.11)
          this.speed *= Math.exp(-dt * 1.87)
        }
      } else if (still) {
        this.turn = this.goal
        this.speed = 0
      } else {
        // Critical damping in closed form so a slow frame cannot fling it.
        const delta = this.turn - this.goal,
          v = this.speed + 15 * delta,
          decay = Math.exp(-15 * dt)
        this.turn = this.goal + (delta + dt * v) * decay
        this.speed = (this.speed - 15 * dt * v) * decay
      }
    }
    if (this.globe) {
      this.globe.quaternion.setFromAxisAngle(equator, this.turn)
      return
    }
    // Only one piece passes the hooks at a time. When the visitor
    // changes their mind, retrace the current angle without a snap.
    const prior = this.prizes.some((p, i) => i !== this.selected && p.phase > 0.074)
    const diameter = Math.max(50, Math.min(rect.height * 0.54, rect.width * 0.65))
    const distance = (0.162 * innerHeight) / (Math.tan((this.camera.fov * Math.PI) / 360) * diameter)
    this.close.copy(this.eye).addScaledVector(this.toward, distance)
    for (const [i, p] of this.prizes.entries()) {
      const held = this.selected === i
      const prev = smooth(0.07, 0.65, p.phase)
      p.phase = still ? Number(held) : clamp(p.phase + (held && !prior ? 1.92 : -2.35) * dt)
      if (!p.phase) {
        p.reset()
        p.face = 0
        continue
      }
      const lift = smooth(0.07, 0.65, p.phase)
      const reach = smooth(0.126, 1, p.phase)
      const body = p.body
      body.position
        .copy(p.origin)
        .addScaledVector(this.lift, 0.393 * lift)
        .lerp(this.close, reach)
      body.position.y += 0.05 * Math.sin(reach * Math.PI)
      if (held) p.face = this.turn * lift
      else p.face = prev ? (difference(p.face, 0) * lift) / prev : 0
      body.quaternion.copy(p.initial).slerp(this.upright, lift)
      this.roll.setFromAxisAngle(north, p.face + 0.149 * Math.sin(reach * Math.PI))
      body.quaternion.multiply(this.roll)
    }
  }
  dispose() {
    this.stop.abort()
    this.watch?.disconnect()
    this.cancel()
    this.selected = -1
    this.labels()
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('button[data-prize]')) b.disabled = true
    for (const p of this.prizes) p.reset()
    this.globe?.quaternion.identity()
    delete this.root.dataset.prize
  }
}

import * as T from 'three'
import type { Painter } from '../world/shade'
import type { PlayContext } from './context'
import { sluice, installedBoard } from './sluice'
import { fishingRig } from './river-play'
import { byHand } from './offering'
import { scope } from './observatory'
import { teaService } from './tea-service'
import { Keeper, sealView } from './guardian'
import { playBells } from './mill-bells'
import { shrine } from './shrine'
import { openLocket } from './locket'
import type { Angling } from './angling'
import type { Species, Progress } from './model'

type Locate = (world: T.Vector3) => T.Vector3
type Contact = {
  button: HTMLButtonElement
  anchor: Locate
  radius: number | (() => number)
  aspect: number | (() => number)
  lastX: number
  lastY: number
  lastSize: number
  lastHeight: number
}

// The Valley owns the render loop and camera. Every activity shares those two
// resources, the scene lighting, water reflection pass and the same time step.
export class PlayViews {
  readonly byHand = byHand
  study?: import('../world/underwater').RiverStudy | import('../world/herbarium').Herbarium
  offering?: import('../world/companion').Offering
  skyTilt = 0
  azimuth = 0
  private board?: ReturnType<typeof installedBoard>
  private facts?: Progress
  private keeper?: Keeper
  apply(s: Progress) {
    this.facts = s
    this.keeper?.apply(s)
    this.board?.apply(s.pipes)
  }
  private attachShrine() {
    if (this.keeper) return this.keeper
    const house = this.scene.children.find((o) => o.name === 'shrine')
    if (!house?.getObjectByName('GuardianEyesGlow')) return
    this.keeper = new Keeper(this, house)
    if (this.facts) this.keeper.apply(this.facts)
    return this.keeper
  }
  wheel(ctx: PlayContext) {
    return playBells(this.open(ctx),this.drive)
  }
  visitShrine = shrine
  shrine(ctx: PlayContext) {
    const keeper = this.attachShrine()
    return keeper ? sealView(this.open(ctx), keeper) : undefined
  }
  mill(ctx: PlayContext) {
    return sluice(ctx, this)
  }
  sky(ctx: PlayContext) {
    return scope(this.open(ctx))
  }
  tea(ctx: PlayContext) {
    return teaService(this.open(ctx))
  }
  locket(ctx: PlayContext, b: HTMLButtonElement) {
    return openLocket(this.open(ctx), b)
  }
  fish(ctx: PlayContext, game: Angling, shoal: Species[]) {
    return fishingRig(this.open(ctx), game, shoal)
  }
  active?: SceneView
  constructor(
    public scene: T.Scene,
    public camera: T.PerspectiveCamera,
    public art: Painter,
    private drive: import('../world/engine').Millworks,
  ) {}
  open(ctx: PlayContext) {
    this.active?.dispose()
    const next = new SceneView(this, ctx)
    this.active = next
    return next
  }
  frame(dt: number, still = false) {
    this.attachShrine()?.update(dt, still)
    if (!this.board && this.facts) {
      const room = this.scene.children.find((o) => o.name === 'mill · inside' && o.visible)
      if (room) {
        this.board = installedBoard(this, room)
        this.board.apply(this.facts.pipes)
      }
    }
    this.board?.idle(dt, still)
    this.active?.frame(dt)
  }
}

export class SceneView {
  unseal?: import('./unseal').Unseal
  moonlight?: import('./moonlight').Moonlight
  group = new T.Group()
  gardenLens?: (wide: import('../world/valley').Lens) => import('../world/valley').Lens
  paintLens?: (wide: import('../world/valley').Lens) => import('../world/valley').Lens
  contacts: Contact[] = []
  private readonly resources = new Set<{ dispose: () => void }>()
  private disposed = false
  private readonly point = new T.Vector3()
  private readonly ray = new T.Raycaster()
  private readonly pointer = new T.Vector2()
  private readonly cleanup: (() => void)[] = []
  tick: (dt: number) => void = () => {}
  constructor(
    public host: PlayViews,
    public ctx: PlayContext,
  ) {
    this.group.name = 'In hand'
    host.scene.add(this.group)
    ctx.signal.addEventListener('abort', () => this.dispose(), { once: true })
  }
  get camera() {
    return this.host.camera
  }
  get scene() {
    return this.host.scene
  }
  get art() {
    return this.host.art
  }
  own<T extends { dispose: () => void }>(resource: T) {
    this.resources.add(resource)
    return resource
  }
  onExit(fn: () => void) {
    this.cleanup.push(fn)
  }
  contact(button: HTMLButtonElement, anchor: T.Object3D | Locate, radius: number | (() => number) = 0, aspect: number | (() => number) = 1) {
    const locate: Locate = typeof anchor === 'function' ? anchor : (p) => anchor.getWorldPosition(p)
    const contact = { button, anchor: locate, radius, aspect, lastX: Infinity, lastY: Infinity, lastSize: 0, lastHeight: 0 }
    this.contacts.push(contact)
    button.classList.add('wbp-touch')
    return contact
  }
  sight(x: number, y: number) {
    this.pointer.set(x * 2 - 1, 1 - y * 2)
    this.ray.setFromCamera(this.pointer, this.camera)
    return this.ray
  }
  frame(dt: number) {
    if (this.disposed) return
    if (!this.ctx.paused()) this.tick(dt)
    if (!this.contacts.length) return
    const w = innerWidth,
      h = innerHeight
    const k = h / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    for (const mark of this.contacts) {
      const { button, anchor } = mark
      const radius = typeof mark.radius === 'function' ? mark.radius() : mark.radius
      if (button.hidden || !button.isConnected) continue
      const q = anchor(this.point)
      const d = q.distanceTo(this.camera.position)
      q.project(this.camera)
      const x = Math.round((q.x + 1) * w * 0.5),
        y = Math.round((1 - q.y) * h * 0.5)
      const size = Math.max(44, Math.round((radius * 2 * k) / Math.max(d, 0.05)))
      if (x !== mark.lastX || y !== mark.lastY) {
        button.style.left = x + 'px'
        button.style.top = y + 'px'
        mark.lastX = x
        mark.lastY = y
      }
      const aspect = typeof mark.aspect === 'function' ? mark.aspect() : mark.aspect
      const height = Math.max(44, Math.round(size * aspect))
      if (size !== mark.lastSize || height !== mark.lastHeight) {
        button.style.width = size + 'px'
        button.style.height = height + 'px'
        mark.lastSize = size
        mark.lastHeight = height
      }
    }
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.cleanup.forEach((fn) => fn())
    this.group.removeFromParent()
    this.group.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) this.own(o.geometry)
    })
    this.resources.forEach((g) => g.dispose())
    this.contacts.length = 0
    if (this.host.active === this) {
      this.host.active = undefined
      this.host.offering = undefined
      this.host.skyTilt = 0
      this.host.azimuth = 0
    }
  }
}

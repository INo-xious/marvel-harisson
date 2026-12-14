import * as T from 'three'
import { Cabinet } from './cabinet'
import { LetterPaper } from './letter-paper'
import { clamp, mix, smooth } from '../geo'
import { study, frameStudy, type Study } from './reading-place'
import type { ReadingSpot } from '../folio'
import type { PocketBook } from './pocket-book'
import type { Travel } from './travel'
import type { atlas, Spread } from './atlas-print'

/** One paper leaf laid against the binding in the modelling file. The
 * long edge follows the fold. Each strip keeps its length as the leading
 * corner lifts, the body crosses the spine, then the tip settles. */
class Leaf {
  private sheet = new T.PlaneGeometry(1, 1, 22, 64)
  private mesh: T.Mesh
  private turnAxis = new T.Euler(0.396, 0, 0)
  private v = new T.Vector3()
  private lastFold = -1
  private model?: ReturnType<typeof atlas>
  private print?: (old?: Spread) => ReturnType<typeof atlas>
  private shown = -1
  private requested = -1
  private pause = 0
  private progress?: number
  private selected() {
    const links = this.view.querySelectorAll('[data-project]')
    return Array.from(links).findIndex(node => node.hasAttribute('data-previewed'))
  }
  lift(back: boolean) {
    return this.model?.lift(back)
  }
  get modelled() {
    return !!this.model
  }
  private rose?: T.Object3D
  inscribe() {
    if (this.print) {
      const index = this.selected()
      if (index !== this.requested) {
        this.requested = index
        this.pause = 0.066
      }
      // Leave the old ink in place while a pointer skims the project list.
      if (index !== this.shown) return
    }
    this.model?.inscribe()
  }
  row(cam: T.Camera, x: number, y: number) {
    return this.model?.pick?.(cam, x, y)
  }
  get moving() {
    return this.shown !== this.requested || this.progress !== undefined || this.model?.moving
  }
  constructor(
    parent: T.Object3D,
    mat: T.ShaderMaterial,
    front: typeof atlas | undefined,
    private view: HTMLElement,
    refresh: () => void,
    private rustle: () => void,
    portable = false,
    previous?: Spread,
    miniatures = portable,
  ) {
    const color = [],
      cream = new T.Color('#fff1d3'),
      ink = new T.Color('#756650'),
      red = new T.Color('#9e5640')
    for (let j = 0; j <= 64; j++)
      for (let i = 0; i <= 22; i++) {
        const line = j > 12 && j < 56 && j % 5 === 0 && i >= 3 && i <= 18 - (j % 4)
        const title = j === 7 && i > 4 && i < 18
        const c = title ? red : line ? ink : cream
        color.push(c.r, c.g, c.b)
      }
    this.sheet.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    this.mesh = new T.Mesh(this.sheet, mat)
    this.mesh.name = 'A page of the atlas'
    this.mesh.frustumCulled = false
    this.mesh.scale.setScalar(1.094 / parent.scale.x)
    parent.add(this.mesh)
    this.rose = parent.parent?.getObjectByName('PressedRose')
    if (this.rose) this.rose.visible = false
    if (front && (portable || this.rose) && parent instanceof T.Mesh) {
      this.model = front(parent, this.mesh, mat, view, refresh, miniatures, previous)
      if (view.dataset.page === 'projects') {
        this.shown = this.requested = this.selected()
        this.print = old => front(parent, this.mesh, mat, view, refresh, true, old)
      }
      if (previous) this.rustle()
    }
  }
  at(f: number, dt: number, still: boolean) {
    if (this.print && this.model && this.shown !== this.requested) {
      this.pause -= dt
      // Keep one moving leaf. Finish crossing the spine before turning
      // towards the last pointer or keyboard selection, skipping old requests.
      if (still || (this.pause <= 0 && (this.progress ?? f) >= 0.75)) {
        const old = still ? undefined : this.model.lift(this.requested < this.shown)
        const next = this.print(old)
        this.model.dispose()
        this.model = next
        this.shown = this.requested
        this.progress = 0
        if (!still) this.rustle()
      }
    }
    if (this.progress !== undefined) {
      f = this.progress = still ? 1.29 : Math.min(1.29, this.progress + dt / 0.706)
      if (f >= 1.29) this.progress = undefined
    }
    f = this.model?.move(f, dt, still) ?? f
    if (this.lastFold === f) return
    this.lastFold = f
    const pos = this.sheet.getAttribute('position')
    for (let j = 0; j <= 64; j++) {
      const v = j / 64
      const local = smooth(0.066 + v * 0.071, 0.662 + v * 0.088, f)
      let x = 0,
        y = 0.123 - 0.011 * local
      for (let i = 0; i <= 22; i++) {
        const u = i / 22
        const angle =
          mix(0.108, Math.PI - 0.108, local) + Math.sin(local * Math.PI) * (0.68 - u * 1.48 - 0.16 * v)
        this.v.set(x, y, (v - 0.5) * 0.482).applyEuler(this.turnAxis)
        pos.setXYZ(j * 23 + i, this.v.x, this.v.y, this.v.z)
        x += (0.359 / 22) * Math.cos(angle)
        y += (0.359 / 22) * Math.sin(angle)
      }
    }
    pos.needsUpdate = true
    this.sheet.computeVertexNormals()
  }
  dispose() {
    if (this.rose) this.rose.visible = true
    this.model?.dispose()
    this.mesh.removeFromParent()
    this.sheet.dispose()
  }
}

type Shot = {
  f: number
  until: number
  seconds: number
  paper: boolean
  draw: (f: number, dt?: number) => void
  finish: () => void
  touch: (event?: MouseEvent) => string | undefined
  leaf?: Leaf
  moving?: () => boolean
  point?: () => void
}

// The itinerary and keyboard focus remain where the visitor left them.
// Books, letters and the cabinet use the existing room, light and camera.
export class Binding {
  shot?: Shot
  view?: HTMLElement
  page = ''
  private sinceDraw = 0
  private dirty = false
  private revision = 0
  private watch?: ResizeObserver
  private surface?: DOMRect
  private paper?: LetterPaper
  private local = false
  private previous?: Spread
  constructor(
    private t: Travel,
    private cue: (name: string, amount?: number) => void,
    private soundChanged: () => void,
  ) {}
  end(turn?: 'back' | 'forward') {
    this.previous?.release()
    this.previous = turn && !this.t.reduced ? this.shot?.leaf?.lift(turn === 'back') : undefined
    this.revision++
    this.watch?.disconnect()
    this.watch = undefined
    this.paper?.dispose()
    this.paper = undefined
    this.surface = undefined
    this.sinceDraw = 0
    if (this.view) {
      delete this.view.dataset.live
      delete this.view.dataset.paper
    }
    this.page = ''
    this.view = undefined
    const s = this.shot
    if (!s) return
    s.finish()
    this.shot = undefined
    const { world } = this.t
    world.camera.clearViewOffset()
    if (!this.local) this.t.showSurfaces(this.t.room)
    world.pose(this.t.current)
    world.n = 0
    this.soundChanged()
  }
  display(page: string, view: HTMLElement, prop: boolean, spot?:ReadingSpot) {
    if (this.view === view) return
    if (this.view || this.shot) this.end()
    const serial = this.revision
    this.page = page
    this.view = view
    const t = this.t,
      w = t.world,
      chapter = page === 'projects' || page.startsWith('projects/') || page === 'contributions' || page === 'lab',
      desk = (spot?.room === 'library' && !spot.upstairs && chapter) || view.hasAttribute('data-from-book'),
      detail = study(desk ? 'projects' : page)
    this.local=!!spot
    const here=spot&&!spot.upstairs&&(spot.room?spot.room===detail.house:!detail.house&&spot.place==='river')
    const handheld=!!spot&&!here
    const arrive = (room?: T.Group, pocket?:typeof PocketBook) => {
      if (serial !== this.revision || !view.isConnected) return
      w.openingLeaf.pos = 0
      w.finish.clearCut()
      if(!spot)t.showSurfaces(detail.house,true)
      this.shot = handheld ? this.atHand(pocket,prop) : this.arrange(detail, room, prop)
      if (!this.shot.leaf?.modelled) this.previous?.release()
      this.previous = undefined
      delete view.dataset.still
      view.dataset.live = spot?.room ?? spot?.place ?? detail.house ?? 'river'
      this.watch = new ResizeObserver(() => {
        this.dirty = true
      })
      this.watch.observe(view)
      this.watch.observe(view.querySelector('.folio-sheet')!)
      const contact = view.querySelector('.folio-contact')
      if (contact) this.watch.observe(contact)
      this.dirty = true
      this.frame(0)
      this.soundChanged()
    }
    // A chapter opened while exploring never reveals another building,
    // even briefly. Only inspect furniture on the same floor of this room.
    if(handheld){
      if(chapter){
        void Promise.all([import('./pocket-book'),import('./atlas-print')]).then(
          ([p,print])=>{
            if(serial!==this.revision||!view.isConnected)return
            w.structures.book=print.atlas
            arrive(undefined,p.PocketBook)
          },
          ()=>arrive()
        )
      }else arrive()
      return
    }
    if (!detail.house) {
      arrive()
      return
    }
    // On a cold page the GLB can arrive before its movable parts. Let the
    // local modules join it, without ever holding up selectable text.
    const building = w.structures.inside.get(detail.house) ?? w.structures.load(detail.house, true)
    const parts =
      detail === study('projects') && !w.structures.book
        ? import('./atlas-print').then((m) => {
            w.structures.book = m.atlas
          })
        : detail.house === 'post' && !w.structures.press
          ? import('./postmark').then((m) => {
              w.structures.press = m.letterpress
            })
          : undefined
    const ready = parts
      ? Promise.race([parts.catch(() => {}), new Promise((resolve) => setTimeout(resolve, 450))])
      : undefined
    void Promise.all([building, ready]).then(
      ([model]) => arrive(model),
      () => {
        // Keep the village and the useful chapter even if one building fails.
        if (serial !== this.revision) return
        this.previous?.release()
        this.previous = undefined
        view.dataset.still = ''
        w.draw(t.current, 0, t.reduced)
      },
    )
  }
  frame(dt: number) {
    const s = this.shot
    if (!s || !this.view) return
    const world = this.t.world
    if (!this.view.isConnected) {
      this.end()
      return
    }
    const still = this.t.reduced
    const rest = s.f >= s.until
    this.sinceDraw += dt
    if (rest && !this.dirty && !world.dirty && (still || (this.sinceDraw < 0.032 && !s.moving?.()))) return
    if (this.dirty || !this.surface) {
      this.surface = this.view.querySelector('.folio-view')!.getBoundingClientRect()
      this.paper?.fit(this.view)
      this.dirty = false
    }
    s.f = still ? s.until : clamp(s.f + this.sinceDraw / s.seconds, 0, s.until)
    s.draw(s.f, still ? 0 : this.sinceDraw)
    this.sinceDraw = 0
    if (!rest && s.f >= s.until) this.soundChanged()
  }
  touch(event?: MouseEvent) {
    this.dirty = true
    return this.shot?.touch(event)
  }
  point() {
    this.shot?.point?.()
    const contact = this.view?.querySelector('.folio-contact')
    if (contact) this.watch?.observe(contact)
    this.dirty = true
  }
  private atHand(Book:typeof PocketBook|undefined,prop:boolean):Shot{
    const t=this.t,w=t.world,ink=w.art.ink('HOUSE INSIDE')
    const book=Book?new Book(ink):undefined
    const leaf=book?new Leaf(book.book,ink,w.structures.book,this.view!,()=>{this.dirty=true},()=>this.cue('paper'),true,this.previous):undefined
    const paper=this.paper=new LetterPaper(w.art)
    let previous=0
    return {
      leaf,f:0,seconds:this.previous ? .87 : 1.17,until:leaf?1.29:0,paper:!!leaf,
      draw:(f,dt=0)=>{
        if(prop&&leaf&&!t.reduced&&previous<.124&&f>=.124)this.cue('paper')
        previous=f
        const lens=t.lens
        const old=w.finish.foreground
        if(book){
          w.pose(lens)
          book.place(w.camera,this.surface!,this.view?.hasAttribute('data-continued')?1:f)
          leaf!.at(f,dt,t.reduced)
          w.finish.foreground=book
        }
        try{w.draw(lens,dt,t.reduced)}finally{w.finish.foreground=old}
        paper.draw(w.render,lens.day,dt,t.reduced)
        if(this.view&&!this.view.hasAttribute('data-paper'))this.view.dataset.paper=''
      },
      finish(){leaf?.dispose();book?.dispose()},
      touch:(event)=>{
        if(this.page==='contributions'&&event?.detail&&book){
          this.cue('click')
          return leaf?.row(book.camera,event.clientX,event.clientY)
        }
      },
      point:()=>leaf?.inscribe(),
      moving:()=>!!leaf?.moving,
    }
  }
  private arrange(detail: Study, room: T.Group | undefined, prop: boolean): Shot {
    const t = this.t,
      w = t.world,
      article = this.page
    const cabinet =
      room && detail.house === 'observatory'
        ? new Cabinet(
            this.view!,
            room,
            w.camera,
            detail,
            () => {
              this.dirty = true
            },
            () => t.reduced,
            this.cue,
          )
        : undefined
    const turn = detail === study('projects')
    const post = article === 'contact'
    const obj = post || turn ? room?.getObjectByName(post ? 'Letter' : 'ReadingBook') : undefined
    const start = obj?.position.clone(),
      rotation = obj?.quaternion.clone()
    const leaf =
      turn && obj
        ? new Leaf(obj, w.art.ink('HOUSE INSIDE'), w.structures.book, this.view!, () => {
            this.dirty = true
          }, () => this.cue('paper'), false, this.previous, article === 'projects' || article.startsWith('projects/') || article === 'lab')
        : undefined
    const handle = post && room?.getObjectByName('Handstamp')
    const stamp = handle && obj ? w.structures.press?.(obj, handle) : undefined
    this.paper = new LetterPaper(w.art, stamp?.watch)
    const until = leaf ? 1.29 : stamp ? 1.31 : 1
    const turning = !!this.previous && !!leaf
    const seconds = turning ? 0.87 : leaf ? 1.46 : stamp ? 1.26 : 0.816
    let previous = 0,
      repeat = false
    // A link from a room sounds like paper. A link opened directly from
    // outside the game follows the same motion in silence.
    let audible = prop
    const draw = (f: number, dt = 0) => {
      const crossed = (u: number) => audible && !t.reduced && previous < u && u <= f
      if ((leaf || stamp) && crossed(0.11)) this.cue('paper')
      if (stamp && crossed(0.611)) this.cue('postmark')
      if (leaf && article !== 'contributions' && crossed(0.728)) this.cue('rivet')
      previous = f
      const lift = repeat || turning ? 1 : smooth(0.083, leaf ? 0.655 : 0.519, f)
      const curve = Math.sin(lift * Math.PI)
      if (obj && start) {
        obj.position.copy(start)
        if (post) {
          obj.position.y += 0.237 * lift + 0.044 * curve
          obj.position.z += 0.216 * lift
          obj.position.x += 0.028 * lift
          obj.rotation.set(0.126 * lift, -0.079 * lift - 0.24 * curve, -0.046 * lift + 0.105 * curve)
          stamp?.at(f, repeat)
        } else {
          obj.position.y += 0.162 * lift
          obj.position.z += 0.115 * lift
          obj.rotation.x = -0.148 * lift
          leaf?.at(f, dt, t.reduced)
        }
      }
      const space = this.surface!
      const lens = frameStudy(detail, this.local ? t.light : t.day ?? detail.light, w.camera, space)
      if (cabinet) {
        w.pose(lens)
        cabinet.step(dt, space)
      }
      w.draw(lens, dt, t.reduced)
      this.paper?.draw(w.render, lens.day, dt, t.reduced)
      if (this.paper && this.view && !this.view.hasAttribute('data-paper')) this.view.dataset.paper = ''
    }
    const finish = () => {
      if (obj && start && rotation) {
        obj.position.copy(start)
        obj.quaternion.copy(rotation)
      }
      cabinet?.dispose()
      leaf?.dispose()
      stamp?.dispose()
    }
    const touch = (event?: MouseEvent) => {
      if (article === 'contributions') {
        this.cue('click')
        if (event?.detail) return leaf?.row(w.camera, event.clientX, event.clientY)
      } else if (article === 'about') {
        if (w.magic.hearth?.puff(w.time, t.reduced)) this.cue('bellows')
      } else if (article === 'timeline') {
        if (w.bird.whistle(w.time, t.reduced)) this.cue('whistle', w.bird.flight)
      } else if (this.shot && this.shot.f >= until && stamp && !t.reduced) {
        repeat = audible = true
        this.shot.f = 0
        previous = 0
        this.soundChanged()
      }
    }
    return {
      f: 0,
      seconds,
      until,
      leaf,
      paper: !!leaf || !!stamp,
      draw,
      finish,
      touch,
      point: () => leaf?.inscribe(),
      moving: () => !!(cabinet?.moving || leaf?.moving),
    }
  }
}

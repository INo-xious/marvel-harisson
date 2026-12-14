import { Vector3 } from 'three'
import type { HouseHost } from '../living/contracts'
import { noteName, notes, type Piano, start } from './instrument'

const letters = 'AWSEDFTGYHUJK'
const bass = 'ZXCVBNM', low = [0, 2, 4, 5, 7, 9, 11]

interface Input {
  play: (source:string, midi?:number)=>void
  change: (dir:number)=>void
  pedal: (on:boolean)=>void
}

/** Transparent touch targets projected from the piano, including the raised
 * black keys. The outlines, dip, shadows and moving parts live in Three. */
export class Keys {
  private pitch = 60
  private width = 0
  private height = 0
  private focus = 60
  private buttons: HTMLButtonElement[] = []
  private root: HTMLElement
  private clickOff = 0
  register = 4

  constructor(
    private host: HouseHost, private piano: Piano,
    root: HTMLElement, input: Input, signal: AbortSignal,
  ) {
    this.root = root
    for (const note of notes) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = note.sharp ? 'ebony' : 'ivory'
      b.dataset.midi = String(note.midi)
      b.setAttribute('aria-label', noteName(note.midi).replace('♯', ' sharp '))
      b.tabIndex = -1
      b.innerHTML = '<span aria-hidden="true"></span>'
      root.appendChild(b)
      this.buttons.push(b)
    }
    const opt = {signal}
    const key = (target: EventTarget|null) => target instanceof Element ?
      target.closest<HTMLButtonElement>('.piano-keys [data-midi]') : null
    const note = (target: EventTarget|null) => Number(key(target)?.dataset.midi) || undefined
    const id = (e:PointerEvent) => 'pointer'+e.pointerId
    root.addEventListener('pointerdown', e => {
      const midi = note(e.target)
      if (e.button !== 0 || !midi) return
      e.preventDefault()
      root.setPointerCapture(e.pointerId)
      this.select(midi)
      input.play(id(e), midi)
    }, opt)
    root.addEventListener('pointermove', e => {
      if (!root.hasPointerCapture(e.pointerId)) return
      input.play(id(e), note(document.elementFromPoint(e.clientX, e.clientY)))
    }, opt)
    for (const kind of ['pointerup','pointercancel','lostpointercapture'] as const) {
      root.addEventListener(kind, e => input.play(id(e)), opt)
    }
    // Assistive software may invoke a key as an ordinary button.
    root.addEventListener('click', e => {
      const midi = note(e.target)
      if (e.detail || !midi) return
      this.select(midi)
      input.play('click', midi)
      clearTimeout(this.clickOff)
      this.clickOff = window.setTimeout(()=>input.play('click'), 292)
    }, opt)
    const code = (e:KeyboardEvent) => e.code || (e.key === 'Shift' ? 'ShiftLeft' : 'Key'+e.key.toUpperCase())
    const pedal = (typed:string) => typed === 'ShiftLeft' || typed === 'ShiftRight'
    window.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.defaultPrevented) return
      const typed = code(e), current = note(e.target)
      const char = typed.startsWith('Key') ? typed.slice(3) : '?'
      const i = letters.indexOf(char), j = bass.indexOf(char)
      // A letter can arrive between the octave shortcut and the next
      // render. Play in the new range even while camera projection catches up.
      const octave = (this.register+1)*12
      if (i >= 0 || (j >= 0 && octave > 36)) {
        e.preventDefault()
        if (!e.repeat) {
          if (!current) this.select(this.pitch)
          input.play(typed, i >= 0 ? octave+i : octave - 12 + low[j])
        }
      } else if (typed === 'BracketLeft' || typed === 'BracketRight') {
        e.preventDefault()
        if (!e.repeat) input.change(typed === 'BracketRight' ? 1 : -1)
      } else if (current) {
        if (pedal(typed) || typed === 'Enter') {
          e.preventDefault()
          if (e.repeat) return
          if (pedal(typed)) input.pedal(true)
          else input.play(typed, current)
        } else {
          const visible = this.buttons.filter(b=>!b.hidden)
          const n = visible.indexOf(key(e.target)!)
          const dir: Record<string,number> = {ArrowRight:n+1, ArrowLeft:n-1, Home:0, End:visible.length-1}
          if (!Object.hasOwn(dir,typed)) return
          e.preventDefault()
          const next = visible[dir[typed]]
          if (next) this.select(Number(next.dataset.midi))
        }
      }
    }, opt)
    window.addEventListener('keyup', e => {
      const typed = code(e)
      if (pedal(typed)) input.pedal(false)
      else input.play(typed)
    }, opt)
    signal.addEventListener('abort', ()=>clearTimeout(this.clickOff), {once:true})
    this.layout()
  }

  private select(midi:number) {
    const b = this.buttons[midi-36]
    if (!b || b.hidden) return
    this.buttons[this.focus-36].tabIndex = -1
    this.focus = midi
    b.tabIndex = 0
    b.focus({preventScroll:true})
  }

  layout() {
    const w = innerWidth, h = innerHeight, octave = (this.register + 1) * 12
    if (this.width === w && this.height === h && this.pitch === octave) return
    this.width = w
    this.height = h
    this.pitch = octave
    const returnFocus = this.root.contains(document.activeElement)
    const active = this.piano.root
    active.updateWorldMatrix(true, false)
    const project = (x:number, y:number, z:number) => {
      const v = new Vector3(x,y,z).applyMatrix4(active.matrixWorld).project(this.host.world.camera)
      return {x:(1+v.x)*w*.5, y:(1-v.y)*h*.5}
    }
    for (const [i,{x,w:span,h:high,d,sharp,midi}] of notes.entries()) {
      const b = this.buttons[i]
      const front = start + d, lip = high - (sharp ? .035 : .026)
      const corners = [
        project(x - span/2, high, start),
        project(x + span/2, high, start),
        project(x + span/2, high, front),
        project(x + span/2, lip, front),
        project(x - span/2, lip, front),
        project(x - span/2, high, front)
      ]
      const west = Math.min(...corners.map(p=>p.x)), east = Math.max(...corners.map(p=>p.x))
      const top = corners[0].y, bottom = corners[3].y
      const center = project(x, high, start + d * (sharp ? .663 : .832))
      b.hidden = east < 0 || west > w
      b.tabIndex = midi === octave ? 0 : -1
      if (b.hidden) continue
      const polygon = corners.map(p=>(p.x-west)+'px '+(p.y-top)+'px').join(',')
      b.style.cssText = 'left:'+west+'px;top:'+top+'px;width:'+(east-west)+'px;height:'+(bottom-top)+'px;'+
        'clip-path:polygon('+polygon+');--engrave-x:'+(center.x-west)+'px;--engrave-y:'+(center.y-top)+'px'
      const label = letters[midi-octave]
      const name = noteName(midi)
      const face = b.firstElementChild as HTMLElement
      face.textContent = label || ''
      face.dataset.note = name.replace(/\d/g,'')
      if (label) b.setAttribute('aria-keyshortcuts', label)
      else b.removeAttribute('aria-keyshortcuts')
      b.title = label ? name+' · '+label : name
      b.classList.toggle('marked', !!label)
    }
    this.focus = octave
    if (returnFocus) this.select(octave)
  }
}

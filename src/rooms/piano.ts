import type { Group } from 'three'
import type { HouseHost } from '../living/contracts'
import { glyph } from '../ui/glyphs'
import { Piano, noteName } from './instrument'
import { Keys } from './keys'
import { Strings } from './resonance'
import { limits, MusicRoll } from './roll'
import './piano.css'

const score = [0, 4, 7, 9, 7]
function clock(ms:number) {
  return Math.floor(ms / 60000)+':'+String(Math.floor(ms / 1000) % 60).padStart(2,'0')
}

/** Own a single set of inputs while seated. Only the piano and last take
 * persist when standing up. A finger and letter can share the same key. */
function sit(host:HouseHost, instrument:Piano, roll:MusicRoll) {
  const strings = new Strings()
  const hands = new Map<string,number>()
  const held = new Set<number>()
  const history:number[] = []
  let pedal = false, latch = false, foot = false
  let active:Keys
  let report:(()=>void)|undefined, timer:HTMLElement|undefined
  let message = '', toastUntil = 0
  function hint(line:string) {
    message = line
    toastUntil = performance.now() + 4410
    report?.()
  }
  function sustain(value:boolean) {
    if (pedal === value) return
    pedal = value
    strings.sustain(value)
    roll.change(0, value, value)
    report?.()
  }
  function strike(midi:number, down:boolean) {
    if (!midi) {sustain(down);return}
    if (held.has(midi) === down) return
    roll.change(midi, down, pedal)
    if (down) {
      held.add(midi)
      instrument.strike(midi)
      strings.press(host.audio(), midi)
    } else {
      held.delete(midi)
      strings.release(midi)
    }
    report?.()
  }
  function stop() {
    hands.clear()
    for (const key of held) strike(key, false)
    foot = latch = false
    sustain(false)
    roll.stop()
    report?.()
  }
  function play(source:string, midi?:number) {
    if (midi && roll.mode === 'play') stop()
    const former = hands.get(source)
    if (former === midi) return
    hands.delete(source)
    if (former && !Array.from(hands.values()).includes(former)) strike(former, false)
    if (!midi) return
    hands.set(source, midi)
    if (held.has(midi)) return
    strike(midi, true)
    history.push(midi % 12)
    if (history.length > score.length) history.shift()
    if (score.every((q,i)=>history[i]===q)) {
      instrument.wake()
      if (host.collect('lark','Brass lark','At night, follow the lights west of the forest end of Lantern Bridge.')) {
        hint('The lark spread its wings. Look in your satchel.')
      }
    }
  }
  host.focus({
    title:'The attic piano',posture:'seat',
    pose:()=>instrument.pose(active?.register ?? 4),
    setup(root, close) {
      const abort = new AbortController(), opt = {signal:abort.signal}
      const ui = document.createElement('section')
      ui.className = 'attic-piano'
      ui.innerHTML =
        '<header><button type="button" data-close>'+glyph('return')+'Stand up</button>'+
        '<button type="button" data-audio></button></header>'+
        '<p class="tune-hint" role="status"></p>'+
        '<div class="piano-keys" role="toolbar" aria-label="Piano keys. Use the arrow keys and Enter, or play with A through K. Hold Shift to sustain."></div>'+
        '<footer><div class="pitch" role="group" aria-label="Octave">'+
          '<button type="button" data-low aria-label="Lower octave" aria-keyshortcuts="[" title="Lower octave [">'+glyph('prev')+'</button>'+
          '<span></span>'+
          '<button type="button" data-high aria-label="Higher octave" aria-keyshortcuts="]" title="Higher octave ]">'+glyph('next')+'</button>'+
        '</div>'+
        '<button type="button" data-sustain title="Hold Shift on the keys or tap to sustain">Sustain</button>'+
        '<button type="button" data-record></button><button type="button" data-replay></button></footer>'+
        '<div class="notes-played" aria-hidden="true"></div>'
      root.appendChild(ui)
      const button = (name:string)=>ui.querySelector<HTMLButtonElement>('[data-'+name+']')!
      const back=button('close'),audio=button('audio'),low=button('low'),high=button('high')
      const damper=button('sustain'),record=button('record'),replay=button('replay')
      const pitch=ui.querySelector<HTMLElement>('.pitch span')!
      const hintLine=ui.querySelector<HTMLElement>('.tune-hint')!
      const names=ui.querySelector<HTMLElement>('.notes-played')!
      const targets=ui.querySelector<HTMLElement>('.piano-keys')!
      function octave(direction:number) {
        const next = active.register + direction
        if (next < 2 || next > 5) return
        const focused = document.activeElement
        active.register = next
        report?.()
        if (focused === high && high.disabled) low.focus()
        if (focused === low && low.disabled) high.focus()
      }
      function setPedal(value:boolean){
        foot = value
        sustain(foot || latch)
      }
      active = new Keys(host, instrument, targets, {play, change:octave, pedal:setPedal}, abort.signal)
      const instructions = host.has('piano-page') ? 'The lark’s song   C · E · G · A · G' :
        matchMedia('(pointer:coarse)').matches ? 'Slide a finger along the keys or play a chord.' : 'Play with A–K. Hold Shift to sustain.'
      function write(node:HTMLElement, line:string) {
        if (node.textContent !== line) node.textContent = line
      }
      report = () => {
        const recording = roll.mode === 'record', playing = roll.mode === 'play'
        const sound = host.sound()
        if (audio.getAttribute('aria-pressed') !== String(sound)) {
          audio.setAttribute('aria-pressed', String(sound))
          audio.innerHTML = glyph(sound?'on':'off') + (sound?'Sound on':'Turn on sound')
        }
        low.disabled = active.register <= 2
        high.disabled = active.register >= 5
        write(pitch,'C'+active.register+'–C'+(active.register+1))
        damper.setAttribute('aria-pressed', String(pedal))
        record.setAttribute('aria-pressed', String(recording))
        replay.setAttribute('aria-pressed', String(playing))
        write(record,recording?'Stop':'Record')
        write(replay,playing?'Stop':'Replay')
        replay.disabled = !roll.ready || recording
        record.disabled = playing
        damper.disabled = playing
        const text = recording ? 'Recording' : playing ? 'Playing back' : message || instructions
        if (hintLine.dataset.label !== text) {
          hintLine.dataset.label = text
          write(hintLine, text)
          timer = undefined
          if (recording || playing) {
            timer = document.createElement('span')
            timer.setAttribute('aria-hidden','true')
            hintLine.appendChild(timer)
          }
        }
        write(names, Array.from(held).sort((a,b)=>a-b).map(noteName).join('   '))
      }
      function release(){
        stop()
        strings.close()
      }
      back.onclick=close
      low.onclick=()=>octave(-1)
      high.onclick=()=>octave(1)
      audio.onclick=()=>{
        const on = host.sound(!host.sound())
        if (!on) strings.close()
        else for (const key of held) strings.press(host.audio(),key)
        report?.()
      }
      damper.onclick=()=>{latch=!latch;sustain(foot || latch)}
      record.onclick=()=>{
        const finish = roll.mode === 'record'
        const keep = latch
        stop()
        if (!finish) {
          roll.record()
          latch = keep
          sustain(keep)
        }
        report?.()
      }
      replay.onclick=()=>{
        const finish = roll.mode === 'play'
        stop()
        if (!finish) roll.play()
        report?.()
      }
      window.addEventListener('blur',release,opt)
      document.addEventListener('visibilitychange',()=>{if(document.hidden)release()},opt)
      report()
      // The first Shift should lower the pedal, even before the first note.
      targets.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus({preventScroll:true})
      return ()=>{
        abort.abort()
        report = undefined
        release()
        instrument.animate(0,held,true)
        ui.remove()
      }
    },
    frame(dt){
      active.layout()
      if (roll.advance(strike)) stop()
      if (timer) {
        const text = '   '+clock(roll.elapsed())+(roll.mode==='record'?' / '+clock(limits.ms):'')
        if (timer.textContent !== text) timer.textContent = text
      }
      if (message && performance.now() > toastUntil) {message='';report?.()}
      instrument.animate(dt,held)
    }
  })
}

export function piano(host:HouseHost,loft:Group){
  const instrument=new Piano(host,loft), roll = new MusicRoll()
  host.block('attic',[-1.854,-.844,-.426,-.198])
  host.block('attic',[-1.565,-1.377,-.715,-1.027])
  host.prop({
    floor:'attic',id:'room-piano',label:'Play the piano',
    center:[-1.14,.709,-.656],pin:[-1.14,.881,-.685],size:[1.46,1.02,.975],
    act:()=>sit(host,instrument,roll)
  })
}

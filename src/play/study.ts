import { clamp } from '../geo'
import { glyph } from '../ui/glyphs'
import { RiverStudy } from '../world/underwater'
import { find, focus } from './context'
import { species, type Species } from './model'
import type { PlayViews } from './views'
import './study.css'

// A second lens, never a second game. The host still owns the journal's
// focus, time suspension and saved facts. Escape can cancel just one drag.
export function openStudy(
  views: PlayViews,
  layer: HTMLElement,
  book: HTMLElement,
  id: Species,
  best: number,
  back: () => void,
) {
  const pool = new RiverStudy(views.art, id)
  const screen = document.createElement('section')
  screen.className = 'wbp-pool'
  screen.setAttribute('aria-labelledby', 'pool-title')
  screen.innerHTML = `
   <header><button type="button" data-to-book>${glyph('return')}Field journal</button><span>Best ${best} cm</span></header>
   <button type="button" data-fin aria-label="Return the fish to a side view" aria-describedby="pool-help"></button>
   <div class="wbp-pool-index">
    <div><button type="button" data-port aria-label="Turn left">${glyph('prev')}</button>
      <h2 id="pool-title">${species[id].name}</h2>
      <button type="button" data-starboard aria-label="Turn right">${glyph('next')}</button></div>
    <p id="pool-help">${matchMedia('(pointer: coarse)').matches ? 'Drag to turn. Tap to face right.' : 'Drag or use the arrow keys. Home resets the view.'}</p>
   </div>`
  const shut = find(screen, '[data-to-book]'),
    fin = find(screen, '[data-fin]')
  layer.append(screen)
  book.hidden = true
  layer.classList.add('underwater')
  views.study = pool
  const input = new AbortController()
  const signal = input.signal
  // A press on the waterline or in the margins must not strand arrow-key
  // steering on the body once the rest of the village becomes inert.
  screen.onpointerdown = (e) => {
    if (!(e.target as Element).closest('button')) {
      e.preventDefault()
      focus(fin)
    }
  }
  // Keep the next arrow or Home press in the lens, including in WebKit.
  screen.onmousedown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    focus((e.target as Element).closest('button') || fin)
  }
  let grip: { id: number; x: number; y: number; yaw: number; tilt: number; drag: boolean } | undefined

  function drop(cancelled = false) {
    if (!grip) return
    const { id, yaw, tilt } = grip
    grip = undefined
    pool.hold = false
    if (cancelled) pool.look(yaw, tilt)
    if (fin.hasPointerCapture(id)) fin.releasePointerCapture(id)
  }
  function dispose() {
    if (signal.aborted) return
    drop()
    input.abort()
    if (views.study === pool) views.study = undefined
    pool.dispose()
    screen.remove()
    layer.classList.remove('underwater')
    book.hidden = false
  }
  function leave() {
    dispose()
    back()
  }
  function escape() {
    if (grip) drop(true)
    else leave()
  }
  function turn(step: number, up = 0) {
    if (grip) return
    pool.look(pool.yaw + (step * Math.PI) / 6, clamp(pool.tilt + up * 0.29, -1.21, 1.21))
  }
  shut.onclick = leave
  find(screen, '[data-port]').onclick = () => turn(-1)
  find(screen, '[data-starboard]').onclick = () => turn(1)
  fin.onclick = (e) => {
    if (!e.detail) pool.look(0, 0)
  }
  fin.onpointerdown = (e) => {
    if (grip || e.button !== 0 || !e.isPrimary) return
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: pool.yaw, tilt: pool.tilt, drag: false }
    pool.hold = true
    fin.setPointerCapture(e.pointerId)
  }
  fin.onpointermove = (e) => {
    if (!grip || grip.id !== e.pointerId) return
    const dx = e.clientX - grip.x,
      dy = e.clientY - grip.y
    if (!grip.drag && Math.hypot(dx, dy) < 5) return
    grip.drag = true
    const span = Math.min(innerWidth, innerHeight * 1.34)
    pool.look(grip.yaw + (dx * 5.7) / span, clamp(grip.tilt + (dy * 3.6) / span, -1.21, 1.21))
  }
  fin.onpointerup = (e) => {
    if (!grip || grip.id !== e.pointerId) return
    const reset = !grip.drag
    drop()
    if (reset) pool.look(0, 0)
  }
  fin.onpointercancel = fin.onlostpointercapture = (e) => {
    if (grip?.id === e.pointerId) drop(true)
  }
  const interrupt = () => drop(true)
  window.addEventListener(
    'blur',
    () => {
      interrupt()
      pool.paused = true
    },
    { signal },
  )
  window.addEventListener(
    'focus',
    () => {
      pool.paused = false
    },
    { signal },
  )
  window.addEventListener('resize', interrupt, { signal })
  document.addEventListener('visibilitychange', interrupt, { signal })
  screen.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
    switch (e.key) {
      case 'ArrowLeft':
        turn(-1)
        break
      case 'ArrowRight':
        turn(1)
        break
      case 'ArrowUp':
        turn(0, -1)
        break
      case 'ArrowDown':
        turn(0, 1)
        break
      case 'Home':
        drop()
        pool.look(0, 0)
        break
      default:
        return
    }
    e.preventDefault()
    e.stopPropagation()
  }
  focus(shut)
  return { dispose, escape }
}

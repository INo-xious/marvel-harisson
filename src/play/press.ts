import { Herbarium } from '../world/herbarium'
import { glyph } from '../ui/glyphs'
import { seeds, type Seed } from './model'
import { find, focus } from './context'
import type { PlayViews } from './views'
import './press.css'

export function openPress(
  views: PlayViews,
  layer: HTMLElement,
  book: HTMLElement,
  initial: Seed,
  blooms: number[],
  back: () => void,
  bookmark: (page: Seed) => void,
  reduced: () => boolean,
) {
  // Only give the visitor plates they have actually put in the book.
  const pages = ([0, 1, 2] as const).filter((i) => blooms[i] > 0)
  const study = new Herbarium(views.art, initial)
  const screen = document.createElement('section')
  screen.className = 'wbp-botany'
  screen.setAttribute('aria-label', 'Pressed flowers')
  screen.innerHTML = `
    <button type="button" data-to-book>${glyph('return')}Field journal</button>
    <button type="button" data-cutting aria-describedby="press-help"></button>
    <div role="status">
      <h2 class="visually-hidden"></h2>
      <p id="press-help"></p>
    </div>
    <button type="button" data-earlier>${glyph('prev')}</button>
    <button type="button" data-later>${glyph('next')}</button>`
  const cutting = find(screen, '[data-cutting]')
  const left = find(screen, '[data-earlier]'),
    right = find(screen, '[data-later]')
  const help = find(screen, '#press-help'),
    title = find(screen, 'h2')
  const bar = find(screen, '[data-to-book]')
  const coarse = matchMedia('(pointer: coarse)')
  const input = new AbortController()
  const { signal } = input
  let drag:
    { id: number; x: number; y: number; yaw: number; tilt: number; up: boolean; moved: boolean } | undefined
  let skip = -1

  function label(up: boolean) {
    const key = document.documentElement.dataset.input === 'keyboard'
    const name = seeds[study.destination].toLowerCase()
    const action = up ? 'Press the ' + name + ' flat' : 'Lift the ' + name
    if (cutting.getAttribute('aria-label') !== action) cutting.setAttribute('aria-label', action)
    cutting.dataset.lifted = String(up)
    const verb = coarse.matches ? 'Tap' : 'Click'
    const line =
      study.turn || (study.automatic && !reduced())
        ? ''
        : up
          ? key
            ? 'Arrows rotate the flower.\nEnter presses it flat.'
            : 'Drag to rotate the flower.\n' + verb + ' to press it flat.'
          : key
            ? 'Enter to lift the flower.'
            : verb + ' the flower to lift it.'
    if (help.textContent !== line) help.textContent = line
  }
  function leaf(direction: number) {
    const i = pages.indexOf(study.destination)
    return pages[(i + pages.length + direction) % pages.length]
  }
  function chapter() {
    // Let the browser load the new impression behind the specimen.
    // A cancelled turn still points to the last complete page.
    if (!study.turn) bookmark(study.seed)
    title.textContent = seeds[study.destination] + ' from the Garden Library'
    cutting.setAttribute('aria-disabled', String(!!study.turn))
    left.hidden = right.hidden = pages.length === 1
    left.setAttribute('aria-keyshortcuts', 'PageUp')
    right.setAttribute('aria-keyshortcuts', 'PageDown')
    left.setAttribute('aria-label', 'Previous flower, ' + seeds[leaf(-1)])
    right.setAttribute('aria-label', 'Next flower, ' + seeds[leaf(1)])
    label(study.raised)
  }
  study.changed = label
  study.chapter = chapter
  chapter()
  layer.append(screen)
  book.hidden = true
  layer.classList.add('press-open')
  views.study = study

  function release(cancel = false) {
    if (!drag) return
    const { id, up, moved, yaw, tilt } = drag
    drag = undefined
    if (moved || cancel) skip = performance.now() + 500
    study.hold = false
    if (cancel && moved) {
      study.look(yaw, tilt)
      study.lift(up)
    }
    if (cutting.hasPointerCapture(id)) cutting.releasePointerCapture(id)
  }
  const interrupt = () => release(true)
  function go(direction: number) {
    if (pages.length < 2) return
    interrupt()
    study.turnTo(leaf(direction), direction, reduced())
    focus(cutting)
  }
  function dispose() {
    if (signal.aborted) return
    input.abort()
    study.changed = undefined
    study.chapter = undefined
    interrupt()
    if (views.study === study) views.study = undefined
    study.dispose()
    screen.remove()
    layer.classList.remove('press-open')
    book.hidden = false
  }
  function leave() {
    dispose()
    back()
  }
  function escape() {
    if (drag) interrupt()
    else leave()
  }
  bar.onclick = leave
  left.onclick = () => go(-1)
  right.onclick = () => go(1)
  cutting.onpointerdown = (e) => {
    if (drag || study.turn || e.button !== 0 || !e.isPrimary) return
    skip = -1
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: study.yaw,
      tilt: study.tilt,
      up: study.raised,
      moved: false,
    }
    study.hold = true
    cutting.setPointerCapture(e.pointerId)
  }
  cutting.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 6) return
    if (!drag.moved) {
      drag.moved = true
      study.lift(true)
    }
    const width = Math.min(innerWidth, innerHeight * 0.935)
    study.look(drag.yaw + (5.3 * dx) / width, drag.tilt + (3.9 * dy) / width)
  }
  cutting.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    release()
    focus(cutting)
  }
  cutting.onpointercancel = cutting.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) interrupt()
  }
  cutting.onclick = (e) => {
    focus(cutting)
    if (drag || study.turn || (e.detail && performance.now() < skip)) return
    study.lift(!study.raised)
  }
  screen.onpointerdown = (e) => {
    if (!(e.target as Element).closest('button')) {
      e.preventDefault()
      focus(cutting)
    }
    label(study.raised)
  }
  // WebKit leaves focus on the body after a pointer press on a button.
  // Keep the active study reachable for the next keyboard gesture.
  screen.onmousedown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    focus((e.target as Element).closest('button') || cutting)
  }
  screen.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
    label(study.raised)
    if (drag) {
      if (e.target === cutting && ['Enter', ' '].includes(e.key)) e.preventDefault()
      return
    }
    const k = e.key
    if (k === 'PageDown' || k === 'PageUp') {
      if (!e.repeat) go(k === 'PageDown' ? 1 : -1)
    } else if (study.turn) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home'].includes(k)) e.preventDefault()
      return
    } else if (k === 'Home') {
      study.home()
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      study.lift(true)
      study.look(
        study.yaw + (k === 'ArrowLeft' ? -0.42 : k === 'ArrowRight' ? 0.42 : 0),
        study.tilt + (k === 'ArrowUp' ? -0.25 : k === 'ArrowDown' ? 0.25 : 0),
      )
    } else if (e.repeat && e.target === cutting && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      return
    } else return
    e.preventDefault()
    e.stopPropagation()
  }
  window.addEventListener(
    'blur',
    () => {
      study.paused = true
      interrupt()
    },
    { signal },
  )
  window.addEventListener(
    'focus',
    () => {
      study.paused = false
    },
    { signal },
  )
  window.addEventListener('resize', interrupt, { signal })
  document.addEventListener('visibilitychange', interrupt, { signal })
  focus(cutting)
  return { dispose, escape }
}

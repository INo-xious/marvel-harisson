import { find, focus, type PlayContext, type Session } from './context'
import { hands } from './hud'
import { charts } from './model'

const melody = [
  [0, 2, 4, 5, 7, 5],
  [1, 2, 4, 6, 7, 9],
  [0, 1, 3, 5, 7, 6, 3, 2, 5],
]
type Mode = 'closed' | 'opening' | 'aim' | 'trace' | 'complete'
type Point = { x: number; y: number }
type Stroke = {
  id: number
  points: Point[]
  last: Point
  through: number
  moving: boolean
  wrong: boolean
}

// Match the 44 px targets. Sort intersections along each sampled segment so
// a quick stroke can visit more than one star, but only in travel order.
const hitRadius = 22
function crossings(from: Point, to: Point, points: Point[], first: number) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const length = dx * dx + dy * dy
  const hits: { i: number; t: number }[] = []
  if (!length) return hits
  for (let i = first; i < points.length; i++) {
    const x = points[i].x - from.x,
      y = points[i].y - from.y
    if (x * x + y * y <= hitRadius * hitRadius) continue
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / length))
    if (Math.hypot(x - dx * t, y - dy * t) <= hitRadius) hits.push({ i, t })
  }
  return hits.sort((a, b) => a.t - b.t)
}

export function sky(ctx: PlayContext): Session {
  const { stage, records, signal } = ctx
  const { line, bottom, actions } = hands(ctx, 'Telescope')
  const instrument = ctx.views?.()?.sky(ctx)
  if (!instrument) {
    line.textContent = 'Look through the telescope inside the observatory.'
    focus(find(stage, '[data-exit]'))
    return {}
  }
  const { scopeButton, targets, follow, moonlight } = instrument
  const face = document.createElement('div')
  face.className = 'wbp-orbit'
  face.hidden = true
  stage.insertBefore(face, bottom)
  const stars = Array.from({ length: 9 }, (_, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.innerHTML = `<span>${i + 1}</span>`
    b.dataset.star = String(i + 1)
    b.hidden = true
    instrument.bind(b, i)
    // Mouse, pen and touch release through the captured stroke below.
    // Keyboard and assistive activation retain the native button action.
    b.onclick = (e) => {
      if (!e.detail && !stroke) connect(i)
    }
    stage.insertBefore(b, bottom)
    return b
  })
  actions.innerHTML = `<button type="button" data-west>West</button><button type="button" data-east>East</button>
   <button type="button" data-reflection>Watch the koi</button><button type="button" data-skip-moon>Skip</button>
   <button type="button" data-brook>Find the bridge</button><button type="button" data-chart>Next pattern</button>`
  const west = find(actions, '[data-west]'),
    east = find(actions, '[data-east]')
  const brook = find(actions, '[data-brook]'),
    next = find(actions, '[data-chart]')
  const replay=find(actions,'[data-reflection]'),skip=find(actions,'[data-skip-moon]')
  function reflect(){
    if(mode!=='complete'||index!==0||ctx.paused()||moonlight.playing)return
    moonlight.begin(()=>display())
    replay.hidden=brook.hidden=next.hidden=true
    skip.hidden=false
    line.textContent=''
    focus(skip)
  }
  replay.onclick=reflect
  skip.onclick=()=>{if(!ctx.paused())moonlight.stop()}
  let mode: Mode = 'closed'
  let index = records.state.stars % charts.length
  let step = records.state.stars === charts.length ? charts[index].points.length : records.state.trace
  let bearing = step > 0 ? Number(charts[index].bearing) : 0
  let drag: number | undefined
  let stroke: Stroke | undefined
  let grab = 0,
    start = 0
  function release() {
    if (drag !== undefined && face.hasPointerCapture(drag)) face.releasePointerCapture(drag)
    drag = undefined
  }
  function display(autofocus = true) {
    const chart = charts[index],
      count = chart.points.length
    // Disabling a focused button can synchronously move focus to the body.
    const selected = document.activeElement
    const cursor = stroke?.through ?? step
    stage.dataset.sky = mode
    skip.hidden=true
    replay.hidden=mode!=='complete'||index!==0
    stage.style.touchAction = mode === 'trace' ? 'pinch-zoom' : ''
    actions.hidden = mode === 'closed' || mode === 'opening' || mode === 'trace'
    west.hidden = east.hidden = mode !== 'aim'
    brook.hidden = next.hidden = mode !== 'complete'
    west.disabled = bearing === -3
    east.disabled = bearing === 3
    face.hidden = mode !== 'aim'
    for (const [i, b] of stars.entries()) {
      b.hidden = mode !== 'trace' || i < cursor || i >= count
      if (b.hidden) continue
      b.classList.toggle('wbp-now', i === cursor)
      b.setAttribute('aria-label', 'Star ' + (i + 1) + ' of ' + count)
    }
    instrument?.show(index, cursor, mode === 'trace', !!stroke)
    if (mode === 'closed') {
      line.textContent = ctx.night()
        ? 'Look through the telescope.'
        : 'Touch the telescope to wait for nightfall.'
      focus(scopeButton)
    } else if (mode === 'opening') {
      line.textContent = ''
    } else if (mode === 'aim') {
      const n = chart.bearing - bearing
      const times = Math.abs(n) === 1 ? 'one step' : Math.abs(n) === 2 ? 'two steps' : Math.abs(n) + ' steps'
      line.textContent = n
        ? 'Turn ' + times + (n > 0 ? ' east' : ' west') + ' to find the ' + chart.name + '.'
        : ''
      if (
        autofocus ||
        (selected === west && west.disabled) ||
        (selected === east && east.disabled)
      )
        focus(n > 0 ? east : west)
    } else if (mode === 'trace') {
      line.textContent =
        cursor === count
          ? 'Release to finish the ' + chart.name + '.'
          : cursor
            ? 'Find star ' + (cursor + 1) + ' of ' + count + '.'
            : 'Tap or drag from 1 to draw the ' + chart.name + '.'
      if (autofocus && cursor < count) focus(stars[cursor])
    } else {
      next.textContent = records.state.stars === charts.length ? 'Trace another' : 'Next pattern'
      line.textContent = [
        'Moon koi rise at Lantern Bridge and Hidden Lake.',
        'The Kite rises. One last shape hangs above the tea house.',
        'The Teapot. All three shapes are in your journal.',
      ][index]
      if (autofocus) focus(next)
    }
  }
  function centered() {
    if (signal.aborted) return
    const chart = charts[index]
    if (bearing === chart.bearing) {
      release()
      mode = step === chart.points.length ? 'complete' : 'trace'
      ctx.sound('bell', index + 2)
      display()
    } else if (mode === 'opening') {
      mode = 'aim'
      display()
    }
  }
  function turn(value: number) {
    if (ctx.paused() || mode !== 'aim') return
    const goal = charts[index].bearing
    const angle = (goal - bearing) * (goal - value) <= 0 ? goal : Math.max(-3, Math.min(3, value))
    if (bearing === angle) return
    bearing = angle
    instrument?.turn(bearing, centered)
    display(false)
    ctx.sound('turn')
  }
  function commit(through: number) {
    while (step < through) {
      records.record({ type: 'trace', chart: index, star: step })
      step++
    }
    if (step === charts[index].points.length) {
      mode = 'complete'
      ctx.sound('success')
    }
    display()
    if(mode==='complete'&&index===0&&!ctx.reduced())reflect()
  }
  function wrong(expected: number) {
    line.textContent = 'Look for ' + (expected + 1) + ' first.'
    if (!stroke) focus(stars[expected])
    ctx.sound('error')
  }
  function connect(i: number) {
    if (mode !== 'trace' || ctx.paused()) return
    if (i !== step) return wrong(step)
    ctx.sound('star', melody[index][i])
    commit(i + 1)
  }
  // Keep the pre-gesture save until a real release. A canceled stroke can
  // neither complete a chart nor erase stars already saved by earlier taps.
  function dropStroke() {
    const old = stroke
    if (!old) return
    stroke = undefined
    follow()
    if (stage.hasPointerCapture(old.id)) stage.releasePointerCapture(old.id)
    return old
  }
  function cancelStroke() {
    if (dropStroke() && !signal.aborted) display(!ctx.paused())
  }
  function begin(e: PointerEvent) {
    if (mode !== 'trace' || ctx.paused() || e.button !== 0) return
    if (stroke) return cancelStroke()
    if (!e.isPrimary) return
    const button = (e.target as Element).closest('button')
    if (button && !button.dataset.star) return
    const points = targets()
    const last = { x: e.clientX, y: e.clientY }
    const previous = points[step - 1]
    // A visitor can lift anywhere, then resume on the last lit point or
    // on the next number. Completed points need no extra keyboard stops.
    if (!button && (!previous || Math.hypot(last.x - previous.x, last.y - previous.y) > hitRadius)) return
    // Avoid the browser returning focus to a wrong number after wrong()
    // has already focused the star a keyboard visitor should try next.
    e.preventDefault()
    if (button && Number(button.dataset.star) !== step + 1) return wrong(step)
    stage.setPointerCapture(e.pointerId)
    stroke = { id: e.pointerId, points, last, through: button ? step + 1 : step, moving: false, wrong: false }
  }
  function sweep(s: Stroke, e: PointerEvent) {
    const to = { x: e.clientX, y: e.clientY }
    if (!s.moving) {
      if (Math.hypot(to.x - s.last.x, to.y - s.last.y) < 5) return
      s.moving = true
      if (s.through > step) ctx.sound('star', melody[index][step])
      display(false)
    }
    for (const { i } of crossings(s.last, to, s.points, s.through)) {
      if (i !== s.through) {
        s.wrong = true
        wrong(s.through)
        continue
      }
      ctx.sound('star', melody[index][i])
      s.through++
      s.wrong = false
      display(false)
    }
    s.last = to
    follow(s.through - 1, to.x, to.y)
  }
  function move(e: PointerEvent) {
    const s = stroke
    if (!s || s.id !== e.pointerId) return
    if (ctx.paused() || !(e.buttons & 1)) return cancelStroke()
    for (const p of e.getCoalescedEvents?.() ?? []) sweep(s, p)
    sweep(s, e)
  }
  function finish(e: PointerEvent) {
    const s = stroke
    if (!s || s.id !== e.pointerId) return
    if (ctx.paused()) return cancelStroke()
    sweep(s, e)
    dropStroke()
    if (!s.moving && s.through > step) return connect(step)
    commit(s.through)
    if (s.wrong) line.textContent = 'Look for ' + (step + 1) + ' first.'
  }
  stage.addEventListener('pointerdown', begin, { signal })
  stage.addEventListener('pointermove', move, { signal })
  stage.addEventListener('pointerup', finish, { signal })
  for (const event of ['pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(
      event,
      (e) => {
        if (e.pointerId === stroke?.id && (event === 'pointercancel' || e.target === stage)) cancelStroke()
      },
      { signal },
    )
  window.addEventListener('resize', cancelStroke, { signal })
  signal.addEventListener('abort', dropStroke, { once: true })
  scopeButton.onclick = () => {
    if (mode !== 'closed' || ctx.paused()) return
    const dusk = ctx.nightfall?.() ?? 0
    if (!ctx.nightfall && !ctx.night()) ctx.setNight(true)
    instrument.open(bearing, centered, dusk)
    mode = 'opening'
    ctx.sound('turn')
    display()
  }
  west.onclick = () => turn(bearing - 1)
  east.onclick = () => turn(bearing + 1)
  brook.onclick = () => {
    if (!ctx.paused()) ctx.go('bridge')
  }
  next.onclick = () => {
    if (mode !== 'complete' || ctx.paused()) return
    index = (index + 1) % charts.length
    step = 0
    mode = 'aim'
    ctx.sound('turn')
    display()
  }
  stage.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || ctx.paused()) return
      if (e.repeat && (e.key === 'Enter' || e.code === 'Space')) {
        e.preventDefault()
        return
      }
      if (mode === 'aim' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        release()
        turn(bearing + (e.key === 'ArrowLeft' ? -1 : 1))
      }
    },
    { signal },
  )
  face.addEventListener(
    'pointerdown',
    (e) => {
      if (mode !== 'aim' || !e.isPrimary || e.button !== 0 || ctx.paused()) return
      // The lens is a drag surface. Keep the live bearing button as the
      // keyboard target when the browser would otherwise focus the dialog.
      e.preventDefault()
      focus(charts[index].bearing > bearing ? east : west)
      drag = e.pointerId
      start = bearing
      grab = e.clientX
      face.setPointerCapture(drag)
    },
    { signal },
  )
  face.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId === drag) turn(start + Math.round((e.clientX - grab) / (innerWidth * 0.16)))
    },
    { signal },
  )
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    face.addEventListener(
      event,
      (e) => {
        if (e.pointerId === drag) release()
      },
      { signal },
    )
  signal.addEventListener('abort', release, { once: true })
  display()
  return {
    pause(on) {
      if (on) {
        release()
        cancelStroke()
      }
    },
  }
}

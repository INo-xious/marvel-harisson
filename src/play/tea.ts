import { find, focus, type PlayContext, type Session } from './context'
import { hands } from './hud'
import { blends } from './model'

export function tea(ctx: PlayContext): Session {
  const { stage, records } = ctx
  const { line, actions, bottom } = hands(ctx, 'Tea house')
  const set = ctx.views?.()?.tea(ctx)
  if (!set) {
    line.textContent = 'The tea is still on its way.'
    focus(find(stage, '[data-exit]'))
    return {}
  }
  const words = [
    records.state.mill
      ? 'Cool mint. You can hear the wheel across the brook.'
      : 'Cool mint. The steam smells like a handful of garden leaves.',
    'A jasmine petal turns slowly at the bottom of the cup.',
    'Peach on the first sip. A hint of honey on the last.',
  ]
  let state = 'choose',
    blend = 0
  const prompt = 'Tap the pot or drag it to the cup.'
  let grip: { id: number; x: number; y: number; lifting: boolean } | undefined
  let skipClick = false
  function target(label: string) {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('aria-label', label)
    b.hidden = true
    stage.insertBefore(b, bottom)
    return b
  }
  const tins = blends.map((s, i) => {
    const b = target(s + ' tea')
    b.dataset.leaf = String(i)
    set.tin(i, b)
    b.onfocus = b.onmouseenter = () => {
      if (state === 'choose') {
        set.hover(i)
        line.textContent = s + ' tea'
      }
    }
    b.onblur = b.onmouseleave = () => {
      set.hover(-1)
      if (state === 'choose') line.textContent = 'Choose a tin of tea.'
    }
    b.onclick = () => {
      if (ctx.paused() || state !== 'choose') return
      blend = i
      ctx.sound('pluck', i)
      show('scooping', s + ' leaves')
      set.scoop(i, () => show('pour', prompt))
    }
    return b
  })
  const pour = target('Pour hot water')
  const sip = target('Sip the tea')
  pour.dataset.pour = ''
  sip.dataset.sip = ''
  set.pot(pour)
  set.cup(sip)
  const again = document.createElement('button')
  again.type = 'button'
  again.dataset.another = ''
  again.textContent = 'Another cup'
  actions.append(again)
  function show(next: string, hint: string) {
    stage.dataset.tea = state = next
    tins.forEach((b) => (b.hidden = state !== 'choose'))
    pour.hidden = state !== 'pour'
    sip.hidden = state !== 'sip'
    again.hidden = state !== 'rest'
    if (next === 'choose') focus(tins[0])
    if (next === 'pour') focus(pour)
    if (next === 'sip') focus(sip)
    if (next === 'rest') focus(again)
    line.textContent = hint
  }
  function tip(dragged = false) {
    if (ctx.paused() || state !== 'pour') return
    show('pouring', '')
    if (!dragged) ctx.sound('turn')
    set!.pour(() => show('sip', 'Pick up the cup.'), dragged)
  }
  function release(immediate = false) {
    if (!grip) return false
    const { id, lifting } = grip
    grip = undefined
    if (pour.hasPointerCapture(id)) pour.releasePointerCapture(id)
    skipClick = true
    delete stage.dataset.lifted
    if (lifting) set!.release(immediate)
    line.textContent = prompt
    return true
  }
  pour.onpointerdown = (e) => {
    if (ctx.paused() || state !== 'pour' || grip || e.button !== 0 || !e.isPrimary) return
    skipClick = false
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, lifting: false }
    pour.setPointerCapture(e.pointerId)
  }
  pour.onpointermove = (e) => {
    if (!grip || e.pointerId !== grip.id || ctx.paused()) return
    const dx = e.clientX - grip.x,
      dy = e.clientY - grip.y
    if (!grip.lifting) {
      if (Math.hypot(dx, dy) < 7) return
      grip.lifting = true
      stage.dataset.lifted = ''
      line.textContent = ''
      ctx.sound('turn')
    }
    set.carry(dx, dy, e.clientX, e.clientY)
  }
  pour.onpointerup = (e) => {
    if (!grip || e.pointerId !== grip.id) return
    if (!grip.lifting) {
      grip = undefined
      return
    }
    if (ctx.paused() || !set.carry(e.clientX - grip.x, e.clientY - grip.y, e.clientX, e.clientY)) {
      release()
      return
    }
    skipClick = true
    grip = undefined
    delete stage.dataset.lifted
    tip(true)
  }
  pour.onpointercancel = pour.onlostpointercapture = (e) => {
    if (grip?.id === e.pointerId) release()
  }
  window.addEventListener('resize', () => release(true), { signal: ctx.signal })
  ctx.signal.addEventListener('abort', () => release(true), { once: true })
  pour.onclick = (e) => {
    if (grip || (e.detail && skipClick)) return
    tip()
  }
  sip.onclick = () => {
    if (ctx.paused() || state !== 'sip') return
    show('sipping', '')
    ctx.sound('pluck', 4)
    set.sip(() => {
      records.record({ type: 'taste', blend })
      ctx.sound('bell', blend + 1)
      show('rest', words[blend])
    })
  }
  again.onclick = () => {
    if (ctx.paused() || state !== 'rest') return
    set.clear()
    show('choose', 'Choose a tin of tea.')
  }
  show('choose', records.state.tea ? 'The kettle is still warm. Choose a tin.' : 'Choose a tin of tea.')
  return {
    escape: () => release(),
    pause: (paused) => {
      if (paused) release(true)
    },
  }
}

import { castingField, pools, result, type Angling, type Phase } from './angling'
import { hands } from './hud'
import { find, focus } from './context'

// One rod interface for the bridge, Hidden Lake and Mooncap Hollow. The
// world decides what bites and how to land it. This module owns every
// input, prompt, meter and focus change from aiming through the fight.
type RodControls = Parameters<typeof hands>[0] & {
  signal: AbortSignal
  paused(): boolean
  tools?: string
  act(): void
  choose(): void
  aim?(): void
  timing(gentle: boolean): void
  resume?(): void
  warn(): void
}

export function anglingHud(ctx: RodControls, game: Angling) {
  const { stage, signal } = ctx
  const {
    top,
    bottom,
    line: status,
    actions: hud,
  } = hands(
    ctx,
    'Fishing',
    `<button type="button" data-gentle aria-pressed="${game.gentle}" aria-label="Gentle timing" title="No time limit. Tap once for each short pull.">Gentle</button>${ctx.tools ?? ''}`,
  )
  const gentle = find(top, '[data-gentle]')
  status.classList.add('wbp-status')
  const surface = document.createElement('div')
  surface.className = 'wbp-water'
  surface.setAttribute('aria-hidden', 'true')
  stage.prepend(surface)
  const meters = document.createElement('div')
  meters.className = 'wbp-gauges'
  meters.innerHTML = `<div class="wbp-gauge"><span>Catch</span><div data-pull aria-label="Catch" role="meter" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
   <div class="wbp-gauge"><span>Tension</span><div data-tension aria-label="Tension" role="meter" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>`
  bottom.prepend(meters)
  hud.innerHTML = `<button type="button" data-previous aria-label="Previous pool">‹</button>
    <span data-pool class="wbp-silent">Middle pool</span>
    <button type="button" data-action></button>
    <button type="button" data-next aria-label="Next pool">›</button>`
  const pullMeter = find<HTMLElement>(meters, '[data-pull]')
  const tensionMeter = find<HTMLElement>(meters, '[data-tension]')
  const pullFill = find<HTMLElement>(pullMeter, 'i')
  const tensionFill = find<HTMLElement>(tensionMeter, 'i')
  const pool = find<HTMLElement>(hud, '[data-pool]')
  const previous = find(hud, '[data-previous]')
  const after = find(hud, '[data-next]')
  const action = find(hud, '[data-action]')
  let holding: { id: number; target: HTMLElement } | undefined, aiming: number | undefined
  let lastDown: Phase | undefined, heldKey: string | undefined
  let elapsed = 0,
    urgent = false,
    reeling = false,
    lastMeter = -1,
    clickTime = -1

  function stopInput() {
    if (holding?.target.hasPointerCapture(holding.id)) holding.target.releasePointerCapture(holding.id)
    if (aiming !== undefined && surface.hasPointerCapture(aiming)) surface.releasePointerCapture(aiming)
    holding = undefined
    aiming = undefined
    heldKey = undefined
    lastDown = undefined
    game.resetInput()
  }
  function say(text: string) {
    if (status.textContent !== text) status.textContent = text
  }
  function label(text: string) {
    if (action.textContent !== text) action.textContent = text
  }
  function updateFight(dt = 0) {
    elapsed += dt
    pullFill.style.transform = 'scaleX(' + game.pull + ')'
    tensionFill.style.transform = 'scaleX(' + game.tension + ')'
    if (elapsed - lastMeter > 0.12) {
      lastMeter = elapsed
      pullMeter.setAttribute('aria-valuenow', String(Math.round(game.pull * 100)))
      tensionMeter.setAttribute('aria-valuenow', String(Math.round(game.tension * 100)))
    }
    if (urgent !== game.urgent || reeling !== game.reeling) {
      reeling = game.reeling
      urgent = game.urgent
      meters.classList.toggle('wbp-urgent', urgent)
      if (urgent) ctx.warn()
      say(game.instruction)
      action.setAttribute('aria-busy', String(game.gentle && reeling))
      label(game.action)
      surface.style.cursor = game.gentle ? 'pointer' : reeling ? 'grabbing' : 'grab'
    }
  }
  function sync(notice?: string) {
    const phase = game.phase
    surface.style.cursor = phase === 'bite' ? 'pointer' : ''
    stage.dataset.phase = phase
    if (phase !== 'fight') action.removeAttribute('aria-busy')
    meters.hidden = phase !== 'fight'
    previous.hidden = after.hidden = phase !== 'idle'
    if (phase === 'idle') {
      pool.textContent = pools[game.lane]
      label('Cast')
      const coarse = matchMedia('(pointer: coarse)').matches
      const prompt = game.gentle
        ? 'Choose a spot. The bite will wait.'
        : coarse
          ? 'Tap the water to aim.'
          : 'Click the water to aim. Enter casts the line.'
      say(notice ?? (game.outcome ? result[game.outcome] : prompt))
    } else if (phase === 'cast' || phase === 'wait') {
      label('Retrieve')
      say(phase === 'cast' ? 'Casting…' : 'Watch the float. Hook when it dips.')
    } else if (phase === 'bite') {
      label('Hook')
      say(game.gentle ? 'A bite! Hook when you’re ready.' : 'A bite! Hook now.')
    } else if (phase === 'fight') {
      urgent = !game.urgent
      reeling = !game.reeling
      updateFight()
    }
  }
  function choose(i: number) {
    if (game.phase !== 'idle' || ctx.paused()) return
    game.choose(i)
    ctx.choose()
    focus(action)
    sync(pools[game.lane] + '. Cast when you’re ready.')
  }
  previous.onclick = () => choose(game.lane - 1)
  after.onclick = () => choose(game.lane + 1)

  gentle.onclick = () => {
    if (ctx.paused() || game.phase === 'landed') return
    stopInput()
    game.switchTiming()
    ctx.timing(game.gentle)
    gentle.setAttribute('aria-pressed', String(game.gentle))
    if (game.phase === 'idle') {
      sync(
        game.gentle
          ? 'Gentle timing. No missed bites. Tap to reel.'
          : 'Standard timing. Hook on the dip and hold to reel.',
      )
    } else sync()
    focus(action)
    ctx.resume?.()
  }
  function aimAt(e: PointerEvent) {
    const rect = surface.getBoundingClientRect()
    const x = castingField(rect.width, rect.height).unproject(e.clientX - rect.left),
      y = (e.clientY - rect.top) / rect.height
    if (y < 0.37) {
      say('Aim for the ripples below the bank.')
      return
    }
    game.aim(x, y)
    ctx.aim?.()
    sync(pools[game.lane] + '. Cast when you’re ready.')
  }
  // The water, rod and float occupy the same unobstructed part of the scene.
  // A press on any of them owns the line exactly like the keyboard control.
  function down(e: PointerEvent) {
    if (ctx.paused() || surface.hidden || game.phase === 'landed' || !e.isPrimary || e.button !== 0 || holding) return
    const target = e.currentTarget === surface ? surface : action
    lastDown = target === action ? game.phase : undefined
    // WebKit moves focus off a pressed button at mousedown, between
    // pointerdown and pointerup. Keep a held pull on the rod throughout.
    if (target === surface || game.phase === 'fight') {
      e.preventDefault()
      focus(action)
    }
    if (game.phase === 'fight') {
      if (heldKey) return
      target.setPointerCapture(e.pointerId)
      holding = { id: e.pointerId, target }
      ctx.act()
      return
    }
    if (target !== surface) return
    if (game.phase === 'bite') {
      // Hook only. Holding the original dip can never start another pull.
      surface.setPointerCapture(e.pointerId)
      ctx.act()
    } else if (game.phase === 'idle') {
      surface.setPointerCapture(e.pointerId)
      aiming = e.pointerId
      aimAt(e)
    }
  }
  const targets: HTMLElement[] = [action, surface]
  for (const target of targets) {
    target.oncontextmenu = (e) => e.preventDefault()
    target.addEventListener('pointerdown', down, { signal })
  }
  surface.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId === aiming && !ctx.paused()) aimAt(e)
    },
    { signal },
  )
  function up(e: PointerEvent) {
    if (e.pointerId === holding?.id) {
      holding = undefined
      if (e.type !== 'pointerup') game.resetInput()
      else if (!heldKey) game.release()
    }
    if (e.pointerId === aiming) aiming = undefined
  }
  for (const key of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    window.addEventListener(key, up, { signal, capture: true })
  action.onclick = (e) => {
    const pressed = lastDown
    lastDown = undefined
    // A hold already ran on pointerdown. Discard its trailing click, even
    // when a snapped line has put Cast back under the same finger.
    if (e.detail && (!pressed || pressed === 'fight')) return
    if (e.detail && pressed !== game.phase && !(pressed === 'cast' && game.phase === 'wait')) return
    if (e.detail > 1 && e.timeStamp - clickTime < 270) return
    clickTime = e.timeStamp
    // On WebKit clicking a button can leave focus on the document. A
    // player switching from the mouse to Enter still has the same rod.
    focus(action)
    ctx.act()
    if (game.phase === 'fight' && !game.gentle) game.release()
  }
  stage.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || ctx.paused() || event.altKey || event.ctrlKey || event.metaKey) return
      if (game.phase === 'landed' || surface.hidden) {
        if (event.repeat && event.key === 'Enter') event.preventDefault()
        return
      }
      if (game.phase === 'idle' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault()
        choose(game.lane + (event.key === 'ArrowLeft' ? -1 : 1))
        focus(action)
        return
      }
      if (event.key !== 'Enter') return
      if (event.target instanceof HTMLButtonElement && event.target !== action) return
      event.preventDefault()
      if (event.repeat || holding || heldKey) return
      if (game.phase === 'fight') heldKey = event.code
      ctx.act()
    },
    { signal },
  )
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.code === heldKey) {
        heldKey = undefined
        if (holding === undefined) game.release()
      }
    },
    { signal },
  )
  action.addEventListener(
    'blur',
    () => {
      if (heldKey || holding) stopInput()
    },
    { signal },
  )

  return { top, bottom, status, hud, gentle, action, previous, after, surface, meters, sync, stopInput, updateFight }
}

export function inHand(bottom: HTMLElement, caption: string, gift: string, select: (gift: boolean) => void) {
  const landed = document.createElement('div')
  landed.className = 'wbp-in-hand'
  landed.innerHTML = `<p role="status">${caption}</p>
    <div class="wbp-choices"><button type="button" data-release>Release</button>
    ${gift ? '<button type="button" data-feed>'+gift+'</button>' : ''}</div>`
  bottom.append(landed)
  // A touch can still be down as the fish clears the water. Chromium can
  // retarget that touchend and click to a new button in exactly the same
  // place. Only a fresh press or keyboard activation can spend the catch.
  const choose = (button: HTMLButtonElement, gift: boolean) => {
    let fresh = false
    button.onpointerdown = () => {
      fresh = true
    }
    button.onpointercancel = () => {
      fresh = false
    }
    button.onclick = (e) => {
      if (e.detail && !fresh) return
      fresh = false
      select(gift)
    }
  }
  const release = find(landed, '[data-release]')
  choose(release, false)
  if (gift) choose(find(landed, '[data-feed]'), true)
  focus(release)
  return landed
}

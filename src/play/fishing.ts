import { Angling, castingField, pools, shoal, type Outcome, type Phase } from './angling'
import { hands } from './hud'
import { find, focus, type PlayContext, type Session } from './context'
import { species } from './model'

const result: Record<Outcome, string> = {
  missed: 'It slipped away. Hook as soon as the float dips.',
  snapped: 'The line snapped. Let go when the tension climbs.',
  retrieved: 'Line retrieved. Choose a pool and cast again.',
  slack: 'Too much slack. Reel in short pulls to keep the fish close.',
}

export function fishing(ctx: PlayContext): Session {
  const { stage, records, signal } = ctx
  const lake = ctx.place() === 'lake'
  const game = new Angling(records.state.gentle)
  const fish = shoal(lake, ctx.night() && records.state.stars > 0)
  if (ctx.aimAtMoonfish?.() && fish[2] === 3) game.choose(2)
  const rig = ctx.views?.()?.fish(ctx, game, fish)
  const {
    top,
    bottom,
    line: status,
    actions: hud,
  } = hands(
    ctx,
    'Fishing',
    `<button type="button" data-gentle aria-pressed="${game.gentle}" aria-label="Gentle timing" title="No time limit. Tap once for each short pull.">Gentle</button>`,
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
  let landed: HTMLElement | undefined
  let supper: HTMLElement | undefined
  let previousTime = 0,
    elapsed = 0,
    frameId = 0,
    urgent = false,
    reeling = false
  let lastMeter = -1,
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
  function updateFight() {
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
      if (urgent) ctx.sound('bell', 1)
      say(
        urgent
          ? 'Let go now. Give the line some slack.'
          : game.gentle
            ? 'Tap the rod or water for a short pull.'
            : 'Hold the rod or press on the water to reel.',
      )
      label(game.gentle ? 'Reel a little' : urgent ? 'Let go!' : reeling ? 'Reeling…' : 'Hold to reel')
      surface.style.cursor = game.gentle ? 'pointer' : reeling ? 'grabbing' : 'grab'
    }
  }
  function sync(notice?: string) {
    const phase = game.phase
    surface.style.cursor = phase === 'bite' ? 'pointer' : ''
    stage.dataset.phase = phase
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
          : 'Click the water to aim. Space casts the line.'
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
    ctx.sound('click')
    sync(pools[game.lane] + '. Cast when you’re ready.')
  }
  previous.onclick = () => choose(game.lane - 1)
  after.onclick = () => choose(game.lane + 1)

  function settle(share: boolean) {
    if (ctx.paused() || !landed || game.phase !== 'landed') return
    const id = game.species
    const fed = records.state.fed
    landed.remove()
    landed = undefined
    // The landing is beside the bridge. Save the catch in a creel on
    // the other shore, to give to Moth at the next meeting.
    const keep=share&&lake
    const onJetty = keep ? false : rig?.reset(share, !fed)
    gentle.hidden = status.hidden = hud.hidden = false
    game.reset()
    if (keep) {
      records.record({type:'pack',id})
      rig?.again()
      ctx.sound('pluck',1)
    } else if (share) {
      records.record({ type: 'share', id })
      if (!onJetty) ctx.sound('purr')
    } else ctx.sound('splash')
    records.release()
    sync(
      keep?'Saved for Moth in your satchel. Offer it next time you meet.':
      onJetty&&!ctx.reduced()?'Moth sniffs the '+(id?'trout':'dace')+'.':share
        ? fed
          ? 'Moth purrs and settles in beside you.'
          : 'Moth left moonflower seeds for you.'
        : 'Back in the water. Your catch is in the journal.',
    )
    if (onJetty) {
      gentle.hidden = hud.hidden = surface.hidden = true
      stage.dataset.gift = fed ? 'supper' : 'seeds'
      supper = document.createElement('div')
      supper.className = 'wbp-choices'
      supper.innerHTML = `<button type="button" data-garden-gift>${fed?'Find the garden':'Keep the seeds'}</button><button type="button" data-again>Fish again</button>`
      bottom.append(supper)
      const garden = find(supper, '[data-garden-gift]')
      garden.onclick = () => {
        if (ctx.paused()) return
        if (!fed && ctx.takeSeeds) ctx.takeSeeds()
        else ctx.go('library')
      }
      const again = find(supper, '[data-again]')
      again.onclick = () => {
        if (ctx.paused() || !supper) return
        rig?.again()
        supper.remove()
        supper = undefined
        delete stage.dataset.gift
        gentle.hidden = hud.hidden = surface.hidden = false
        sync()
        focus(action)
      }
      focus(again)
      return
    }
    focus(action)
    run()
  }
  function land() {
    if (landed) return
    stopInput()
    const id = game.species
    const info = species[id]
    const length = Math.round(info.min + Math.random() * (info.max - info.min))
    const old = records.state.fish[id]
    const row = records.record({ type: 'land', id, length }).fish[id]!
    const canShare = (id === 0 || id === 1) && (!lake || !records.state.supper)
    gentle.hidden = status.hidden = hud.hidden = true
    landed = document.createElement('div')
    landed.className = 'wbp-in-hand'
    landed.innerHTML = `<p role="status"><span id="wbp-kind">${info.name}</span>, ${length} cm${old && length > old.best ? ' · A new best' : old ? ' · Best ' + row.best + ' cm' : ''}</p>
      <div class="wbp-choices"><button type="button" data-release>Release</button>
       ${canShare ? '<button type="button" data-feed>'+(lake?'Save for Moth':'Feed Moth')+'</button>' : ''}</div>`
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
        settle(gift)
      }
    }
    const release = find(landed, '[data-release]')
    choose(release, false)
    if (canShare) choose(find(landed, '[data-feed]'), true)
    focus(release)
    ctx.sound('success')
  }

  function act() {
    if (ctx.paused() || supper) return
    switch (game.phase) {
      case 'idle':
        stopInput()
        game.cast(fish[game.lane])
        ctx.sound('cast')
        break
      case 'cast':
      case 'wait':
        stopInput()
        game.reset('retrieved')
        ctx.sound('reel')
        break
      case 'bite':
        game.hook()
        ctx.sound('splash')
        break
      case 'fight':
        if (!game.reeling) ctx.sound('reel')
        game.reel()
        break
      default:
        return
    }
    sync()
    run()
  }
  gentle.onclick = () => {
    if (ctx.paused() || landed) return
    stopInput()
    game.switchTiming()
    records.record({ type: 'timing', gentle: game.gentle })
    gentle.setAttribute('aria-pressed', String(game.gentle))
    ctx.sound('click')
    if (game.phase === 'idle') {
      sync(
        game.gentle
          ? 'Gentle timing. No missed bites. Tap to reel.'
          : 'Standard timing. Hook on the dip and hold to reel.',
      )
    } else sync()
    focus(action)
    run()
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
    sync(pools[game.lane] + '. Cast when you’re ready.')
  }
  // The water, rod and float occupy the same unobstructed part of the scene.
  // A press on any of them owns the line exactly like the keyboard control.
  function down(e: PointerEvent) {
    if (ctx.paused() || landed || !e.isPrimary || e.button !== 0 || holding) return
    const target = e.currentTarget === surface ? surface : action
    lastDown = target === action ? game.phase : undefined
    if (target === surface) {
      e.preventDefault()
      focus(action)
    }
    if (game.phase === 'fight') {
      if (heldKey) return
      target.setPointerCapture(e.pointerId)
      holding = { id: e.pointerId, target }
      act()
      return
    }
    if (target !== surface) return
    if (game.phase === 'bite') {
      // Hook only. Holding the original dip can never start another pull.
      surface.setPointerCapture(e.pointerId)
      act()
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
    act()
    if (game.phase === 'fight' && !game.gentle) game.release()
  }
  stage.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || ctx.paused() || event.altKey || event.ctrlKey || event.metaKey) return
      if (landed || supper) {
        if (event.repeat && (event.code === 'Space' || event.key === 'Enter')) event.preventDefault()
        return
      }
      if (game.phase === 'idle' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault()
        choose(game.lane + (event.key === 'ArrowLeft' ? -1 : 1))
        focus(action)
        return
      }
      if (event.code !== 'Space' && event.key !== 'Enter') return
      if (event.target instanceof HTMLButtonElement && event.target !== action) return
      event.preventDefault()
      if (event.repeat || holding || heldKey) return
      if (game.phase === 'fight') heldKey = event.code
      act()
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

  function run() {
    if (game.phase !== 'idle' && !frameId && !ctx.paused() && !signal.aborted && !landed)
      frameId = requestAnimationFrame(frame)
  }
  function frame(time: number) {
    frameId = 0
    if (ctx.paused() || signal.aborted || landed) return
    const dt = previousTime ? Math.min(0.064, (time - previousTime) / 1000) : 0
    previousTime = time
    elapsed += dt
    const oldPhase = game.phase
    game.tick(dt)
    if (oldPhase !== game.phase) {
      if (game.phase === 'wait') ctx.sound('splash')
      if (game.phase === 'bite') ctx.sound('bell', 5)
      if (game.phase === 'landed') {
        sync()
        land()
        return
      }
      if (game.phase === 'idle') {
        stopInput()
        ctx.sound('error')
      }
      sync()
    }
    if (game.phase === 'fight') updateFight()
    if (game.phase !== 'idle' && !(game.phase === 'bite' && game.gentle)) run()
    else previousTime = 0
  }
  signal.addEventListener(
    'abort',
    () => {
      records.release()
      stopInput()
      cancelAnimationFrame(frameId)
    },
    { once: true },
  )
  sync()
  focus(action)
  run()
  return {
    escape() {
      if (!landed) return false
      settle(false)
      return true
    },
    pause(on) {
      previousTime = 0
      if (on) {
        stopInput()
        cancelAnimationFrame(frameId)
        frameId = 0
      } else run()
    },
  }
}

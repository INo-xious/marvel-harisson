import { Angling, shoal } from './angling'
import { anglingHud, inHand } from './angling-hud'
import { find, focus, type PlayContext, type Session } from './context'
import { species } from './model'

export function fishing(ctx: PlayContext): Session {
  const { stage, records, signal } = ctx
  const lake = ctx.place() === 'lake'
  const game = new Angling(records.state.gentle)
  const fish = shoal(lake, ctx.night() && records.state.stars > 0)
  if (ctx.aimAtMoonfish?.() && fish[2] === 3) game.choose(2)
  const rig = ctx.views?.()?.fish(ctx, game, fish)
  let landed: HTMLElement | undefined
  let supper: HTMLElement | undefined
  let previousTime = 0, frameId = 0
  const { bottom, status, hud, gentle, surface, action, stopInput, sync, updateFight } = anglingHud({
    stage, signal, close: ctx.close, journal: ctx.journal, paused: ctx.paused,
    act, resume: run, choose: () => ctx.sound('click'), warn: () => ctx.sound('bell', 1),
    timing(gentle) {
      records.record({ type: 'timing', gentle })
      ctx.sound('click')
    },
  }, game)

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
    const caption = `<span id="wbp-kind">${info.name}</span>, ${length} cm${old && length > old.best ? ' · A new best' : old ? ' · Best ' + row.best + ' cm' : ''}`
    landed = inHand(bottom, caption, canShare ? (lake ? 'Save for Moth' : 'Feed Moth') : '', settle)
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

  function run() {
    if (game.phase !== 'idle' && !frameId && !ctx.paused() && !signal.aborted && !landed)
      frameId = requestAnimationFrame(frame)
  }
  function frame(time: number) {
    frameId = 0
    if (ctx.paused() || signal.aborted || landed) return
    const dt = previousTime ? Math.min(0.064, (time - previousTime) / 1000) : 0
    previousTime = time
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
    if (game.phase === 'fight') updateFight(dt)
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

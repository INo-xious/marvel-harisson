import { Unseal } from './unseal'
import { hands } from './hud'
import { find, focus, type Destination, type PlayContext, type Session } from './context'

const seals = ['Drop', 'Flower', 'Butterfly']
const clues = ['Water first. Touch the drop.', 'What grows when it rains?', 'Who comes to rest on a flower?']
const retry = ['Begin with the drop of water.', 'Find the flower next.', 'The last stone has wings.']

export function shrine(ctx: PlayContext): Session {
  const { records, stage } = ctx
  const { line, actions, bottom } = hands(ctx, 'Forest shrine')
  const altar = ctx.views?.()?.shrine(ctx)
  if (!altar) {
    line.textContent = 'The guardian is deep in the woods.'
    focus(find(stage, '[data-exit]'))
    return {}
  }
  const buttons = seals.map((name, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.seal = String(i)
    b.setAttribute('aria-label', name + ' stone')
    stage.insertBefore(b, bottom)
    altar.bind(b, i)
    b.onclick = () => select(i)
    return b
  })
  let destination: Destination = 'mill'
  const path = document.createElement('button')
  path.type = 'button'
  path.dataset.follow = ''
  path.onclick = () => {
    if (!ctx.paused()) ctx.go(destination)
  }
  const again = document.createElement('button')
  const skip = document.createElement('button')
  again.type = skip.type = 'button'
  again.dataset.watchTree = skip.dataset.skipTree = ''
  again.textContent = 'Watch the tree'
  skip.textContent = 'Skip'
  actions.append(path, again, skip)
  const shot = altar.view.unseal = new Unseal(altar.view, altar.visitor.root, show)
  function watch() {
    if (ctx.paused() || !records.state.shrine || !shot.begin()) return
    path.hidden = again.hidden = true
    skip.hidden = false
    skip.textContent = ctx.reduced() ? 'Back to the shrine' : 'Skip'
    line.textContent = 'The seal on the ancient tree is opening.'
    line.classList.add('wbp-silent')
    focus(skip)
  }
  again.onclick = watch
  skip.onclick = () => { if (!ctx.paused()) shot.stop() }
  function show() {
    const s = records.state
    const open = s.mill && s.flowers > 0 && !s.shrine
    stage.dataset.offering = String(s.signs)
    path.hidden = open
    skip.hidden = true
    again.hidden = !s.shrine || !shot.available
    line.classList.remove('wbp-silent')
    for (const [i, b] of buttons.entries()) {
      b.hidden = !open
      b.disabled = i < s.signs
    }
    if (s.shrine) {
      line.textContent = s.tree
        ? 'The guardian remembers you.'
        : 'The guardian wakes. A door opens in the oldest tree.'
      destination = 'tree'
      path.textContent = 'Find the tree'
    } else if (!s.mill) {
      line.textContent = 'The basin is dry. Mend the pipes inside the watermill.'
      destination = 'mill'
      path.textContent = 'Visit the mill'
    } else if (!s.flowers) {
      line.textContent = 'The guardian sleeps until a butterfly returns. Pick a flower at the library.'
      destination = 'library'
      path.textContent = 'Find the garden'
    } else line.textContent = clues[s.signs]
    focus(open ? buttons[s.signs] : path)
  }
  function select(i: number) {
    if (ctx.paused() || buttons[i].disabled) return
    const s = records.state
    if (s.signs !== i) {
      altar?.pressed(i)
      ctx.sound('error')
      line.textContent = retry[s.signs]
      return
    }
    const n = records.record({ type: 'sign', index: i })
    if (n === s) return
    altar?.update(n)
    ctx.sound(i === 0 ? 'splash' : i === 1 ? 'pluck' : 'success', i + 2)
    show()
    if (n.shrine && !s.shrine && !ctx.reduced()) watch()
  }
  show()
  return {
    escape() {
      if (!shot.playing) return false
      shot.stop()
      return true
    },
  }
}

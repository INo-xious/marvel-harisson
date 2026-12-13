import { hands } from './hud'
import { find, focus, type PlayContext, type Session } from './context'

export function tree(ctx: PlayContext): Session {
  const { line, actions } = hands(ctx, 'Ancient tree')
  const { records } = ctx
  if (!records.state.shrine) {
    line.textContent = 'The door is sealed. A carving shows the sleeping guardian.'
    actions.innerHTML = '<button type="button" data-follow>Find the shrine</button>'
    const visit = find(actions, '[data-follow]')
    visit.onclick = () => {
      if (!ctx.paused()) ctx.go('shrine')
    }
    focus(visit)
    return {}
  }
  const b = document.createElement('button')
  b.type = 'button'
  b.dataset.locket = ''
  b.setAttribute('aria-label', records.state.tree ? 'Play the locket again' : 'Turn the locket')
  const wind = ctx.views?.()?.locket(ctx, b)
  if (!wind) {
    line.textContent = 'Look for the locket inside the old tree.'
    focus(find(ctx.stage, '[data-exit]'))
    return {}
  }
  ctx.stage.append(b)
  line.textContent = records.state.tree ? 'Touch the locket to hear the tune again.' : 'Turn the locket over.'
  b.onclick = () => {
    if (ctx.paused() || b.getAttribute('aria-disabled') === 'true') return
    b.setAttribute('aria-disabled', 'true')
    const known = records.state.tree
    records.record({ type: 'tree' })
    ctx.sound('turn')
    line.textContent = ''
    wind(() => {
      b.setAttribute('aria-label', 'Play the locket again')
      b.removeAttribute('aria-disabled')
      line.textContent = known
        ? 'The little windows go quiet.'
        : 'A willow, a cottage and eight notes. The locket is in your journal.'
    })
  }
  focus(b)
  return {}
}

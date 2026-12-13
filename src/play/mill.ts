import { find, focus, type PlayContext, type Session } from './context'
import { hands } from './hud'

export function mill(ctx: PlayContext): Session {
  const host = ctx.views?.()
  if (host) return host.mill(ctx)
  const { line, top } = hands(ctx, 'Watermill')
  line.textContent = 'The pipes are inside the workshop.'
  focus(find(top, '[data-exit]'))
  return {}
}

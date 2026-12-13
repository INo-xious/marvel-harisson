import type { PlayContext } from './context'

// Established lamps, seeds and buttons never get credited twice by a held key.
// Unmodified Enter and Space still use native button activation and screen readers.
export function singleSteps(ctx: PlayContext) {
  ctx.stage.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat && (e.code === 'Space' || e.key === 'Enter') && e.target instanceof HTMLButtonElement)
        e.preventDefault()
    },
    { signal: ctx.signal },
  )
}

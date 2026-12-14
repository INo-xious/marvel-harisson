import { find, type PlayContext } from './context'
import { glyph } from '../ui/glyphs'
import './hud.css'

// Only the two exits persist. World meshes carry all spatial interaction.
type Hands = Pick<PlayContext, 'stage' | 'close'> & Partial<Pick<PlayContext, 'journal'>>
export function hands(ctx: Hands, title: string, tools = '') {
  const { stage } = ctx
  stage.classList.add('wbp-live')
  stage.setAttribute('role', 'group')
  stage.setAttribute('aria-label', title)
  const top = document.createElement('div')
  top.className = 'wbp-above'
  const journal = ctx.journal ? `<button type="button" data-journal aria-label="Field journal" aria-keyshortcuts="J">${glyph('journal')}Journal</button>` : ''
  top.innerHTML = `<button type="button" data-exit aria-label="Leave activity">${glyph('return')}Leave</button>
     <div>${tools}${journal}</div>`
  find(top, '[data-exit]').onclick = ctx.close
  if (ctx.journal) find(top, '[data-journal]').onclick = ctx.journal
  const bottom = document.createElement('div')
  bottom.className = 'wbp-below'
  const line = document.createElement('p')
  line.setAttribute('role', 'status')
  line.setAttribute('aria-atomic', 'true')
  line.className = 'wbp-line'
  const actions = document.createElement('div')
  actions.className = 'wbp-choices'
  bottom.append(line, actions)
  stage.append(top, bottom)
  return { top, bottom, line, actions }
}

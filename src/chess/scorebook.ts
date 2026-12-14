import { Match, side } from './game.ts'

// The active game still uses willow.brook.chess.1. Pages are independent, so a
// browse, replay, variation or newspaper problem cannot overwrite that save.
const key = 'willow.brook.chess.pages.1'
const limit = 16
type Page = { stamp: number; exhibition: boolean; game: ReturnType<Match['snapshot']> }
let memory: Page[] | undefined

function read(): Page[] {
  if (memory) return memory
  try {
    const raw = localStorage.getItem(key)
    if (!raw || raw.length > 180_000) return []
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    // Full legality is checked on opening a page, before display.
    return list.slice(0, limit).filter((p) => {
      const game = p?.game
      return (
        Number.isSafeInteger(p?.stamp) &&
        p.stamp > 0 &&
        p.stamp < 8_640_000_000_000_000 &&
        Array.isArray(game?.moves) &&
        game.moves.length > 0 &&
        game.moves.length <= 1024 &&
        game.moves.every(
          (m: unknown) => typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m),
        )
      )
    })
  } catch {
    return []
  }
}

export function keep(match: Match, exhibition = false) {
  if (!match.history.length || match.history.length > 1024) return
  const game = match.snapshot()
  const identity = game.moves.join()
  const rest = read().filter((p) => p.game.moves.join() !== identity)
  const next = [{ stamp: Date.now(), game, exhibition }, ...rest.slice(0, limit - 1)]
  try {
    localStorage.setItem(key, JSON.stringify(next))
    memory = undefined
    return true
  } catch {
    memory = next
    return false
  }
}

function notation(match: Match) {
  const { history } = match
  if (!history.length) return '<p>No moves yet. Choose a piece to get started.</p>'
  const step = (i: number) => {
    const turn = history[i]
    if (!turn) return ''
    const name = `Review after ${side(turn.color)} plays ${turn.san} on move ${1 + Math.floor(i / 2)}`
    return `<button data-ch="rewind" data-ply="${i + 1}" aria-label="${name}">${turn.san}</button>`
  }
  const rows = Array.from(
    { length: Math.ceil(history.length / 2) },
    (_, i) =>
      `<tr><th scope="row">${i + 1}.</th><td>${step(2 * i)}</td><td>${step(2 * i + 1)}</td></tr>`,
  ).join('')
  return `<div class="wbc-scores" role="region" aria-label="Game moves">
    <table><thead><tr><th scope="col">Turn</th><th scope="col">White</th><th scope="col">Black</th></tr></thead>
    <tbody>${rows}</tbody></table>
  </div>`
}

function contents(pages: Page[]) {
  if (!pages.length) return ''
  const fmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })
  const options = pages
    .map((p, i) => {
      const count = Math.ceil(p.game.moves.length / 2)
      const game = p.exhibition
        ? 'Exhibition'
        : p.game.player === 'both'
          ? 'Two players'
          : 'Marvelous'
      const label = `${i + 1}. ${fmt.format(p.stamp)} · ${game} · ${count} ${count === 1 ? 'move' : 'moves'}`
      return `<option value="${i}">${label}</option>`
    })
    .join('')
  return `<label>Page<select name="sheet"><option value="-1">Current game</option>${options}</select></label>`
}

export function openPage(main: Match, index: number) {
  const pages = read()
  const saved = index === -1 ? main : Match.read(pages[index]?.game)
  const page = saved ?? main
  const title = page.result?.[0] ?? (index === -1 ? 'At the board' : 'Saved game')
  const caption = saved ? title : 'This page is damaged. Showing the current game.'
  const rules =
    'Choose a piece, then a square. You can also drag, or use arrows with Enter. Space returns. Castle by moving the king two squares.'
  const controls = page.history.length
    ? `
    <p class="wbc-note">Choose a move to study it on the board.</p>
    <div class="wbc-ruled">
      <button data-ch="start-line">Replay from start</button>
      ${page === main ? '<button data-ch="keep">Save game</button>' : ''}
    </div>
    <details><summary>How to play</summary><p>${rules}</p></details>`
    : `<p class="wbc-note">${rules}</p>`
  const body = `${contents(pages)}
    <p class="wbc-running">${caption}</p>
    ${notation(page)}
    ${controls}
    <p class="wbc-note" role="status"></p>`
  return { page, body }
}

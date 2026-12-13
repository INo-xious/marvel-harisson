import { SQUARES, type Move, type Square, type PieceSymbol } from 'chess.js'
import { type Pace, type Player, Match, names, side } from './game'
import { setTable, type Room } from './board'
import { setLibraryBoard } from './library'
import { ask } from './local'
import './table.css'

type Options = Room & {
  departing?: (release: () => void) => void
  close: () => void
  sound: (cue: 'click' | 'bell' | 'turn' | 'success' | 'wood' | 'capture', pan?: number) => void
  reduced: boolean
}

const squares = Array.from(
  { length: 8 },
  () =>
    `<div role="row">${Array.from(
      { length: 8 },
      () => '<div role="gridcell" tabindex="-1" data-square=""></div>',
    ).join('')}</div>`,
).join('')

const sheet = `
<div class="wbc-layout">
  <div class="wbc-status" role="status" aria-live="polite" aria-atomic="true">
    <h2></h2><p></p>
  </div>
  <div class="wbc-space">
    <div class="wbc-grid" role="grid" aria-label="Chessboard" aria-describedby="wbc-instructions">${squares}</div>
    <p class="wbc-hidden" id="wbc-instructions">Move with the arrow keys. Select a piece, then a destination with Enter or Space. Tab reaches the game controls.</p>
  </div>
  <button data-ch="close">Leave table</button>
  <button data-ch="options">Game options</button>
  <button data-ch="undo">Take back</button>
</div>
<div class="wbc-dialog" hidden>
  <section role="dialog" aria-modal="true" aria-labelledby="wbc-popup-name"></section>
</div>`

export function mountChess(root: HTMLElement, options: Options) {
  const { close, sound } = options
  const match = Match.restore()
  const view = document.createElement('div')
  view.className = 'wbc'
  view.innerHTML = sheet
  root.prepend(view)
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    view.querySelector<T>(selector)!
  const layout = find('.wbc-layout')
  const space = find('.wbc-space')
  const grid = find('.wbc-grid')
  const cells = [...grid.querySelectorAll<HTMLElement>('[data-square]')]
  const undo = find<HTMLButtonElement>('[data-ch="undo"]')
  const layer = find('.wbc-dialog')
  const popup = find('.wbc-dialog section')
  const table = setTable(options, match, grid, options.reduced, move => {
    const file = (move.to.charCodeAt(0) - 100.5) / 7
    sound(move.captured ? 'capture' : 'wood', file * (match.flipped ? -1 : 1))
  })
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const probe = new AbortController()
  let search: AbortController | undefined
  let available: boolean | undefined
  let chosen: Square | undefined
  let legal: Move[] = []
  let message = ''
  let cursor: Square = match.flipped ? 'e7' : 'e2'
  let previous: HTMLElement | null = null
  let orientation: boolean | undefined
  let active = true,
    blurred = false
  let promotion: Move[] = []
  let drag: { id: number; source: Square; x: number; y: number; lifted: boolean } | undefined
  let consumedClick = -1
  const ordered = () => (match.flipped ? [...SQUARES].reverse() : SQUARES)
  const square = (node: HTMLElement) => node.dataset.square as Square
  const at = (spot: Square) => cells[ordered().indexOf(spot)]
  const text = (selector: string, value: string) => {
    const node = find(selector)
    if (node.textContent !== value) node.textContent = value
  }
  function rove(spot: Square, focus = false) {
    cursor = spot
    for (const cell of cells) cell.tabIndex = square(cell) === cursor ? 0 : -1
    if (focus) at(cursor).focus({ preventScroll: true })
  }
  function clear() {
    chosen = undefined
    legal = []
    message = ''
  }
  function paint(move?: Move, dropped = false) {
    if (orientation !== match.flipped) {
      orientation = match.flipped
      const list = ordered()
      for (const [i, cell] of cells.entries()) cell.dataset.square = list[i]
      rove(cursor)
    }
    const game = match.game,
      checking = game.isCheck()
    for (const cell of cells) {
      const spot = square(cell),
        piece = game.get(spot),
        target = legal.some((m) => m.to === spot)
      const checked = checking && piece?.type === 'k' && piece.color === game.turn()
      const label = piece ? side(piece.color) + ' ' + names[piece.type] : 'empty'
      cell.dataset.piece = piece ? piece.color + piece.type : ''
      cell.classList.toggle('wbc-target', target)
      cell.setAttribute('aria-selected', String(chosen === spot))
      cell.setAttribute(
        'aria-label',
        spot + ', ' + label + (target ? ', legal move' : '') + (checked ? ', in check' : ''),
      )
    }
    table.sync(chosen, legal, move, dropped)
  }

  function draw(move?: Move, dropped = false) {
    const game = match.game,
      last = match.history.at(-1),
      turn = game.turn()
    const result = match.result,
      thinking = match.engineTurn
    paint(move, dropped)
    grid.setAttribute('aria-readonly', String(!!result || thinking))
    undo.disabled = match.undoCount === 0
    undo.hidden = undo.disabled
    const selected = chosen && game.get(chosen)
    const title =
      result?.[0] ??
      (thinking ? 'Marvelous is thinking' : side(turn) + (game.isCheck() ? ' in check' : ' to move'))
    const actor =
      last && match.player !== 'both' && last.color !== match.player
        ? 'Marvelous'
        : last
          ? side(last.color)
          : ''
    let detail = last
      ? actor + ' played ' + last.san + '.'
      : match.player === 'both'
        ? 'Pass the board between turns.'
        : 'You play ' + side(match.player) + ' against Marvelous.'
    if (selected)
      detail =
        side(turn) +
        ' ' +
        names[selected.type] +
        ' on ' +
        chosen +
        (legal.length ? '' : ' has no legal move.')
    else if (thinking && !last) detail = 'You play Black.'
    text('.wbc-status h2', title)
    text('.wbc-status p', result?.[1] || message || detail)
  }

  function cancel() {
    search?.abort()
    search = undefined
  }
  function fallback() {
    available = false
    match.player = 'both'
    if (!chosen) message = 'Pass the board between turns.'
    draw()
    updateOptions()
  }
  async function engine() {
    if (
      !active ||
      blurred ||
      document.hidden ||
      available !== true ||
      search ||
      !match.engineTurn ||
      !layer.hidden
    )
      return
    const job = new AbortController()
    search = job
    const reply = await ask({ moves: match.history.map((m) => m.lan), level: match.pace }, job)
    if (search !== job || !active) return
    search = undefined
    if (document.hidden || blurred || !layer.hidden) return
    if (typeof reply === 'string') {
      let move: Move
      try {
        move = match.play(reply)
      } catch {
        fallback()
        return
      }
      completed(move)
    } else fallback()
  }
  function completed(move: Move, dropped = false) {
    clear()
    match.save()
    draw(move, dropped)
    if (match.ended || match.game.isCheck()) sound(match.ended ? 'success' : 'bell')
    void engine()
  }
  function choose(spot: Square, quiet = false) {
    chosen = spot
    legal = match.game.moves({ square: spot, verbose: true })
    message = ''
    if (!quiet) sound('click')
    draw()
  }
  function pick(spot: Square, dragged = false) {
    if (!active || match.engineTurn || match.ended || !layer.hidden) return
    rove(spot, true)
    const piece = match.game.get(spot)
    const candidates = legal.filter((m) => m.to === spot)
    if (candidates.length > 1) {
      promotion = candidates
      showDialog(
        'Promote your pawn',
        `<div class="wbc-choices">${(['q', 'r', 'b', 'n'] as PieceSymbol[])
          .map((type) => `<button data-ch="promote" data-type="${type}">${names[type]}</button>`)
          .join('')}</div>`,
      )
    } else if (candidates.length) {
      completed(match.play(candidates[0].lan), dragged)
    } else if (spot === chosen) {
      clear()
      draw()
    } else if (piece?.color === match.game.turn() && !dragged) {
      choose(spot)
    } else {
      message = chosen
        ? 'Choose a marked square.'
        : 'Choose a ' + side(match.game.turn()).toLowerCase() + ' piece.'
      draw()
    }
  }

  function showDialog(title: string, body: string) {
    cancel()
    endDrag()
    if (layer.hidden) previous = document.activeElement as HTMLElement | null
    layout.inert = true
    layer.hidden = false
    popup.innerHTML = `<h3 id="wbc-popup-name">${title}</h3>${body}<button data-ch="dismiss">Back to board</button>`
    popup.querySelector<HTMLElement>('button:enabled,select:enabled')?.focus({ preventScroll: true })
  }
  function hideDialog(resume = true) {
    popup.replaceChildren()
    promotion = []
    layout.inert = false
    layer.hidden = true
    if (previous?.isConnected) previous.focus({ preventScroll: true })
    previous = null
    if (resume) void engine()
  }
  function updateOptions() {
    const who = popup.querySelector<HTMLSelectElement>('[name=opponent]')
    if (!who) return
    const pace = find<HTMLSelectElement>('[name=pace]')
    who.value = match.player
    pace.value = match.pace
    who.disabled = available !== true
    find('.wbc-opponent').hidden = available === false
    find('.wbc-search').hidden = match.player === 'both' || available !== true
    text(
      '.wbc-caption',
      available === false
        ? 'Two players share this board. Marvelous is unavailable on this device.'
        : match.player === 'both'
          ? 'Take turns on this device.'
          : 'Marvelous is Marvel Harisson’s chess engine.',
    )
  }
  function menu() {
    showDialog(
      'Game options',
      `
      <label class="wbc-opponent">Opponent
        <select name="opponent"><option value="w">Marvelous plays Black</option>
          <option value="b">Marvelous plays White</option><option value="both">Two players</option></select>
      </label>
      <label class="wbc-search">Search
        <select name="pace"><option value="quick">Quick</option><option value="steady">Steady</option><option value="deep">Deep</option></select>
      </label>
      <p class="wbc-caption"></p>
      <button data-ch="flip">Turn the board</button>
      <button data-ch="record">Scorebook and controls</button>
      <button data-ch="new" ${match.history.length ? '' : 'disabled'}>New game</button>`,
    )
    updateOptions()
    if (available !== true) find('[data-ch=flip]').focus({ preventScroll: true })
  }
  function book() {
    const moves = match.history
    const length = Math.ceil(moves.length / 2)
    const scores = Array.from(
      { length },
      (_, i) =>
        `<tr><th scope="row">${i + 1}.</th><td>${moves[2 * i].san}</td><td>${moves[2 * i + 1]?.san ?? ''}</td></tr>`,
    ).join('')
    showDialog(
      'Scorebook',
      `
      <p>Pick a piece, then a marked square. You can also drag. On a keyboard, use the arrow keys and Enter or Space.</p>
      <p>Castle by moving your king two squares. When a pawn reaches the far end, choose its new piece.</p>
      ${length ? `<div class="wbc-scores" tabindex="0" role="region" aria-label="Game moves"><table><thead><tr><th>Move</th><th>White</th><th>Black</th></tr></thead><tbody>${scores}</tbody></table></div>` : '<p>Your moves will appear here.</p>'}`,
    )
    const scoresheet = view.querySelector<HTMLElement>('.wbc-scores')
    if (scoresheet) scoresheet.scrollTop = scoresheet.scrollHeight
  }
  function changed() {
    clear()
    match.save()
    draw()
    sound('turn')
    void engine()
  }
  function click(e: MouseEvent) {
    const target = e.target as Element
    if (space.contains(target)) {
      if (e.detail && e.timeStamp - consumedClick < 100) return
      const cell = target.closest<HTMLElement>('[data-square]')
      const spot = e.detail ? table.pick(e.clientX, e.clientY) : cell && square(cell)
      if (spot) pick(spot)
      return
    }
    const button = target.closest<HTMLButtonElement>('button[data-ch]')
    if (!button || button.disabled) return
    switch (button.dataset.ch) {
      case 'close':
        close()
        break
      case 'undo':
        cancel()
        match.undo()
        changed()
        if (undo.disabled) rove(cursor, true)
        break
      case 'options':
        menu()
        break
      case 'flip':
        match.flipped = !match.flipped
        match.save()
        draw()
        sound('turn')
        hideDialog()
        break
      case 'record':
        book()
        break
      case 'new':
        showDialog(
          'Start a new game?',
          `<p>This clears the moves on this board.</p><button data-ch="reset">Start over</button>`,
        )
        break
      case 'reset':
        hideDialog(false)
        match.reset()
        cursor = match.flipped ? 'e7' : 'e2'
        changed()
        rove(cursor, true)
        break
      case 'dismiss':
        hideDialog()
        break
      case 'promote': {
        const move = promotion.find((m) => m.promotion === button.dataset.type)
        if (move) {
          hideDialog(false)
          completed(match.play(move.lan))
        }
        break
      }
    }
  }
  function keys(e: KeyboardEvent) {
    if (!layer.hidden && e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) hideDialog()
      return
    }
    const cell = (e.target as Element).closest<HTMLElement>('[data-square]')
    if (!cell || e.altKey || e.metaKey) return
    let index = cells.indexOf(cell)
    const col = index % 8
    switch (e.key) {
      case 'ArrowRight':
        if (col < 7) index++
        break
      case 'ArrowLeft':
        if (col > 0) index--
        break
      case 'ArrowUp':
        if (index >= 8) index -= 8
        break
      case 'ArrowDown':
        if (index < 56) index += 8
        break
      case 'Home':
        index = e.ctrlKey ? 0 : index - col
        break
      case 'End':
        index = e.ctrlKey ? 63 : index - col + 7
        break
      case ' ':
      case 'Enter':
        e.preventDefault()
        if (!e.repeat) pick(square(cell))
        return
      default:
        return
    }
    e.preventDefault()
    rove(square(cells[index]), true)
  }

  function endDrag() {
    const held = drag
    if (!held) return
    drag = undefined
    if (held.lifted) table.grab()
    if (space.hasPointerCapture(held.id)) space.releasePointerCapture(held.id)
  }
  space.addEventListener(
    'pointerdown',
    (e) => {
      if (drag || !e.isPrimary || e.button !== 0 || match.engineTurn || match.ended) return
      const source = table.pick(e.clientX, e.clientY)
      if (!source || match.game.get(source)?.color !== match.game.turn()) return
      drag = { id: e.pointerId, source, x: e.clientX, y: e.clientY, lifted: false }
      space.setPointerCapture(e.pointerId)
    },
    { signal },
  )
  space.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return
      if (!drag.lifted) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return
        choose(drag.source, true)
        drag.lifted = true
      }
      table.grab(drag.source, e.clientX, e.clientY)
    },
    { signal },
  )
  space.addEventListener(
    'pointerup',
    (e) => {
      if (drag?.id !== e.pointerId) return
      const held = drag
      endDrag()
      if (!held.lifted) return
      consumedClick = e.timeStamp
      const destination = table.pick(e.clientX, e.clientY, true)
      if (destination && destination !== held.source) pick(destination, true)
    },
    { signal },
  )
  for (const event of ['pointercancel', 'lostpointercapture'] as const) {
    space.addEventListener(
      event,
      (e) => {
        if (e.pointerId === drag?.id) endDrag()
      },
      { signal },
    )
  }
  popup.addEventListener(
    'change',
    (e) => {
      const target = e.target as HTMLSelectElement
      if (target.name === 'opponent') {
        match.player = target.value as Player
        if (match.player !== 'both') match.flipped = match.player === 'b'
        cursor = match.flipped ? 'e7' : 'e2'
        changed()
        rove(cursor)
      } else if (target.name === 'pace') {
        match.pace = target.value as Pace
        changed()
      }
      updateOptions()
    },
    { signal },
  )
  view.addEventListener('keydown', keys, { signal })
  view.addEventListener('click', click, { signal })
  function pause() {
    if (blurred || document.hidden) {
      endDrag()
      cancel()
    } else void engine()
  }
  window.addEventListener(
    'blur',
    () => {
      blurred = true
      pause()
    },
    { signal },
  )
  window.addEventListener(
    'focus',
    () => {
      blurred = false
      pause()
    },
    { signal },
  )
  document.addEventListener('visibilitychange', pause, { signal })
  draw()
  rove(cursor, true)
  void ask({ check: true }, probe).then((value) => {
    if (!active) return
    if (value !== true) {
      fallback()
      return
    }
    available = true
    draw()
    updateOptions()
    void engine()
  })
  return () => {
    active = false
    cancel()
    endDrag()
    probe.abort()
    lifecycle.abort()
    setLibraryBoard(options.board, match)
    table.dispose(options.departing)
    view.remove()
  }
}

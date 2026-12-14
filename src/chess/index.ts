import {returnSpace} from '../ui/return-key'
import { SQUARES, type Move, type Square, type PieceSymbol } from 'chess.js'
import { type Pace, type Player, Match, names, side } from './game'
import { setTable, type Room } from './board'
import { setLibraryBoard } from './library'
import { ask } from './local'
import { BrowserEngine, supported } from './engine'
import { keep, openPage } from './scorebook'
import { alternatives, review, type Variation } from './study'
import { gazette, frontPage } from './newspaper'
import './table.css'
import './stationery.css'

type Options = Room & {
  onPuzzleSolved?: () => void
  departing?: (release: () => void) => void
  close: () => void
  sound: (cue: 'click' | 'bell' | 'turn' | 'success' | 'wood' | 'capture', pan?: number) => void
  reduced: boolean
}

type Chapter =
  | { name: 'play' }
  | { name: 'puzzle'; page: ReturnType<typeof gazette>; reply?: string }
  | { name: 'watch'; paused: boolean; step?: boolean }
  | { name: 'study'; line: ReturnType<typeof review>; choices?: Variation[]; choice: number }

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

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
    <p class="wbc-hidden" id="wbc-instructions">Move with the arrow keys. Select a piece, then a destination with Enter. Space returns. Tab reaches the game controls.</p>
  </div>
  <button data-ch="close">Leave table</button>
  <button data-ch="options">Game options</button>
  <button data-ch="undo">Take back</button>
  <button data-ch="daily">Today’s puzzle</button>
  <div class="wbc-detour" hidden>
    <button data-ch="action"></button>
    <button data-ch="ideas" hidden></button>
    <button data-ch="second"></button>
  </div>
  <div class="wbc-study" hidden>
    <div class="wbc-steps" role="group" aria-label="Replay moves">
      <button data-ch="earlier" aria-label="Previous move">‹</button>
      <span></span>
      <button data-ch="later" aria-label="Next move">›</button>
    </div>
    <div class="wbc-lines" role="group" aria-label="Moves considered by Marvelous" hidden></div>
    <button data-ch="try" title="Try this move, then use Next move to follow the line." hidden></button>
  </div>
</div>
<div class="wbc-dialog" hidden>
  <section role="dialog" aria-modal="true" aria-labelledby="wbc-popup-name"></section>
</div>`

export function mountChess(root: HTMLElement, options: Options) {
  const { close, sound } = options
  const main = Match.restore()
  let match = main
  let chapter: Chapter = { name: 'play' }
  let page: Match = main
  let newspaper: ReturnType<typeof gazette> | undefined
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
  const action = find<HTMLButtonElement>('[data-ch=action]')
  const second = find<HTMLButtonElement>('[data-ch=second]')
  const ideas = find<HTMLButtonElement>('[data-ch=ideas]')
  let showIdeas = !options.reduced
  const lines = find('.wbc-lines')
  const tryMove = find<HTMLButtonElement>('[data-ch=try]')
  const primary = () => chapter.name === 'play'
  const locked = () =>
    match.ended ||
    match.engineTurn ||
    chapter.name === 'watch' ||
    (chapter.name === 'puzzle' && !!chapter.reply)
  const layer = find('.wbc-dialog')
  const popup = find('.wbc-dialog section')
  const table = setTable(options, match, grid, options.reduced, (move) => {
    const file = (move.to.charCodeAt(0) - 100.5) / 7
    sound(move.captured ? 'capture' : 'wood', file * (match.flipped ? -1 : 1))
  })
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const probe = new AbortController()
  const web = new BrowserEngine()
  let native = false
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

  function variations() {
    if (chapter.name !== 'study') return
    const { choices = [], choice } = chapter
    const variation = choices[choice]
    const position = match.history.length
    find<HTMLButtonElement>('[data-ch=earlier]').disabled = !position
    find<HTMLButtonElement>('[data-ch=later]').disabled = !chapter.line.forward
    text(
      '.wbc-steps span',
      position
        ? Math.ceil(position / 2) + (position % 2 ? '. ' : '… ') + match.history.at(-1)!.san
        : 'Start',
    )
    lines.hidden = tryMove.hidden = !variation
    if (!variation) return
    const markup = choices
      .map(
        (v, i) => `<button data-ch="line" data-line="${i}" title="${v.detail}">
      <b>${v.san[0]}</b> <span>${v.evaluation}</span>
    </button>`,
      )
      .join('')
    if (lines.dataset.moves !== markup) {
      lines.innerHTML = markup
      lines.dataset.moves = markup
    }
    for (const [i, el] of [...lines.children].entries())
      el.setAttribute('aria-pressed', String(i === choice))
    tryMove.textContent = 'Try ' + variation.san[0]
    table.consider(!chosen ? variation.move : undefined)
    if (!chosen && !message) text('.wbc-status p', variation.san.slice(0, 4).join('  '))
  }

  function chapterView() {
    find('[data-ch=options]').hidden = !primary()
    find('[data-ch=daily]').hidden = !primary() || !!main.history.length
    find('.wbc-detour').hidden = primary()
    ideas.hidden = chapter.name !== 'watch' || match.ended
    ideas.textContent = showIdeas ? 'Hide ideas' : 'Show ideas'
    find('.wbc-study').hidden = chapter.name !== 'study'
    text('[data-ch=close]', primary() ? 'Leave table' : 'Back to game')
    undo.hidden = !primary() || undo.disabled
    if (primary()) return
    const last = match.history.at(-1)
    action.disabled = second.disabled = false
    action.hidden = second.hidden = false
    const status = (title: string, note: string) => {
      text('.wbc-status h2', title)
      text('.wbc-status p', message || note)
    }
    if (chapter.name === 'puzzle') {
      status(
        match.ended
          ? 'Checkmate!'
          : chapter.reply
            ? 'A reply…'
            : last
              ? 'Mate in one'
              : chapter.page.goal,
        match.ended
          ? 'Today’s puzzle is solved.'
          : chosen
            ? find('.wbc-status p').textContent!
            : last
              ? 'Find the finish.'
              : 'The Brook Gazette · ' + chapter.page.date,
      )
      action.textContent = 'Hint'
      action.disabled = match.ended || !!chapter.reply
      second.textContent = 'Start again'
    }
    if (chapter.name === 'watch') {
      const end = match.result
      status(
        end?.[0] ?? (chapter.paused ? 'Paused' : 'Marvelous plays both sides'),
        end?.[1] ??
          (last ? side(last.color) + ' played ' + last.san + '.' : 'An exhibition at the library.'),
      )
      action.textContent = match.ended ? 'Watch again' : chapter.paused ? 'Resume' : 'Pause'
      second.textContent = match.ended ? 'Replay game' : chapter.paused ? 'One move' : 'Save game'
      second.disabled = !!chapter.step || (!chapter.paused && !last)
    }
    if (chapter.name === 'study') {
      status(
        'Study the board',
        chosen
          ? find('.wbc-status p').textContent!
          : (match.result?.[0] ??
              (chapter.line.study
                ? 'Considering alternatives…'
                : 'Move either side to try a variation.')),
      )
      action.textContent = chapter.line.study ? 'Hide lines' : 'Ask Marvelous'
      action.disabled = match.ended || !supported()
      second.textContent = 'Play from here'
      second.disabled = match.ended
      variations()
    }
  }

  function draw(move?: Move, dropped = false) {
    const game = match.game,
      last = match.history.at(-1),
      turn = game.turn()
    const result = match.result,
      thinking = match.engineTurn
    paint(move, dropped)
    grid.setAttribute('aria-readonly', String(locked()))
    undo.disabled = match.undoCount === 0
    undo.hidden = undo.disabled
    const selected = chosen && game.get(chosen)
    const title =
      result?.[0] ??
      (thinking
        ? 'Marvelous is thinking'
        : side(turn) + (game.isCheck() ? ' in check' : ' to move'))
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
    chapterView()
    table.waiting(primary() && !locked() && layer.hidden)
  }

  function cancel() {
    search?.abort()
    search = undefined
    if (chapter.name === 'watch') table.consider()
  }
  function fallback(initial = false) {
    available = false
    main.player = 'both'
    if (!primary()) return
    if (!initial || main.history.length) main.save()
    if (!chosen)
      message =
        initial || !supported()
          ? 'Take turns on this device.'
          : 'Marvelous couldn’t reply. Pass the board or retry in Game options.'
    draw()
    updateOptions()
  }
  function visit(next: Chapter) {
    cancel()
    endDrag()
    clear()
    if (!layer.hidden) hideDialog(false)
    chapter = next
    if (next.name === 'study') match = next.line.board
    else if (next.name === 'puzzle') match = next.page.board
    else if (next.name === 'watch') {
      match = new Match()
      match.player = 'both'
      match.pace = main.pace
    } else match = main
    table.use(match, next.name === 'study')
    layout.dataset.chapter = next.name
    cursor = match.game.turn() === 'b' ? 'e7' : 'e2'
    draw()
    rove(cursor, true)
    sound('turn')
    void engine()
  }
  function study(from: Match, after: number, tips = true) {
    visit({ name: 'study', line: review(from, after, tips && supported()), choice: 0 })
  }
  function invalidate() {
    cancel()
    clear()
    if (chapter.name === 'study') {
      chapter.choice = 0
      chapter.choices = undefined
    }
  }
  async function engine() {
    if (!active || blurred || document.hidden || search || !layer.hidden || match.ended) return
    const mode = chapter
    if (mode.name === 'study' && (!mode.line.study || mode.choices)) return
    if (mode.name === 'puzzle' && !mode.reply) return
    if (mode.name === 'watch' && mode.paused && !mode.step) return
    if (mode.name === 'play' && (available !== true || !match.engineTurn)) return
    const job = new AbortController()
    search = job
    const current = () =>
      search === job && active && chapter === mode && !document.hidden && !blurred && layer.hidden
    const progress = (percent: number) => {
      if (!current() || chosen) return
      if (mode.name === 'watch' && moves.length) return
      text(
        '.wbc-status p',
        percent < 100
          ? 'Loading Marvelous · ' + percent + '%'
          : mode.name === 'study'
            ? 'Considering alternatives…'
            : 'Looking for a reply…',
      )
    }
    const moves = match.history.map((m) => m.lan)
    if (mode.name === 'study') {
      const suggestions = await web.search(moves, 'study', job.signal, progress)
      if (!current()) return
      search = undefined
      mode.choices = suggestions ? alternatives(match, suggestions.lines) : []
      if (!mode.choices.length) {
        mode.line.study = false
        message = 'No analysis available. You can still try both sides.'
      }
      if (!drag) draw()
      return
    }
    let reply: unknown
    if (mode.name === 'puzzle') {
      await delay(options.reduced ? 260 : 720)
      reply = mode.reply
    } else if (mode.name === 'play' && native && moves.length <= 384) {
      reply = await ask({ moves, level: match.pace }, job)
    } else {
      const start = performance.now()
      const answer = await web.search(moves, match.pace, job.signal, progress)
      if (!current()) return
      const waitUntil = (ms: number) => delay(Math.max(0, start + ms - performance.now()))
      if (answer && mode.name === 'watch' && showIdeas) {
        // Let the last piece land first. A different favourite at a shallower
        // depth shows the moment Marvelous changed its mind.
        await waitUntil(435)
        if (!current()) return
        const first = answer.ideas.filter((m) => m !== answer.best).at(-1)
        const legal = match.game.moves({ verbose: true })
        for (const lan of [first, answer.best]) {
          if (!current()) return
          if (!showIdeas) break
          const idea = legal.find((m) => m.lan === lan)
          if (!idea) continue
          table.consider(idea)
          text('.wbc-status p', side(idea.color) + ' considers ' + idea.san + '.')
          await delay(585)
        }
      }
      if (!current()) return
      await waitUntil(mode.name === 'watch' && !mode.step ? 1500 : 430)
      reply = answer?.best
    }
    if (!current()) return
    search = undefined
    let move: Move
    try {
      move = match.play(reply)
    } catch {
      if (mode.name === 'play') return fallback()
      if (mode.name === 'watch') {
        mode.paused = true
        mode.step = false
        message = 'Marvelous couldn’t reply. Resume to try again.'
      } else {
        mode.reply = undefined
        mode.page.reset()
        message = 'Try this position again.'
      }
      draw()
      return
    }
    if (mode.name === 'puzzle') mode.reply = undefined
    if (mode.name === 'watch') mode.step = false
    completed(move)
  }
  function completed(move: Move, dropped = false) {
    invalidate()
    if (chapter.name === 'play') {
      main.save()
      if (match.ended) keep(main)
    } else if (chapter.name === 'watch' && match.ended) keep(match, true)
    else if (chapter.name === 'study') chapter.line.branch(move)
    draw(move, dropped)
    if (match.ended || match.game.isCheck()) sound(match.ended ? 'success' : 'bell')
    void engine()
  }
  function play(candidate: Move, dragged = false) {
    if (chapter.name !== 'puzzle') {
      completed(match.play(candidate.lan), dragged)
      return
    }
    const result = chapter.page.play(candidate)
    if (!result?.move) {
      clear()
      message = 'That leaves an escape. Try a different move.'
      draw()
      sound('click')
      return
    }
    chapter.reply = result.reply
    completed(result.move, dragged)
    if (result.first) options.onPuzzleSolved?.()
  }
  function choose(spot: Square, quiet = false) {
    chosen = spot
    legal = match.game.moves({ square: spot, verbose: true })
    message = ''
    if (!quiet) sound('click')
    draw()
  }
  function pick(spot: Square, dragged = false) {
    if (!active || locked() || !layer.hidden) return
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
      play(candidates[0], dragged)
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

  function showDialog(title: string, body: string, kind = 'menu') {
    cancel()
    endDrag()
    if (layer.hidden) previous = document.activeElement as HTMLElement | null
    layout.inert = true
    table.waiting(false)
    layer.hidden = false
    layer.dataset.kind = kind
    layer.scrollTop = 0
    popup.innerHTML = `<h3 id="wbc-popup-name">${title}</h3>${body}<button data-ch="dismiss">Back to board</button>`
    popup
      .querySelector<HTMLElement>('button:enabled,select:enabled')
      ?.focus({ preventScroll: true })
  }
  function hideDialog(resume = true) {
    popup.replaceChildren()
    delete layer.dataset.kind
    promotion = []
    layout.inert = false
    layer.hidden = true
    table.waiting(primary() && !locked())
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
    find('[data-ch=online]').hidden = available !== false || !supported()
    find('.wbc-search').hidden = match.player === 'both' || available !== true
    text(
      '.wbc-caption',
      available === false
        ? 'Two players share this board. Marvelous is currently offline.'
        : match.player === 'both'
          ? 'Take turns on this device.'
          : native
            ? 'Marvelous is running on this Mac.'
            : 'Marvel Harisson’s engine runs here in your browser. About 10 MB on first use.',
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
      <button data-ch="online" ${available === false && supported() ? '' : 'hidden'}>Load Marvelous in this browser</button>
      <div class="wbc-choices">
        <button data-ch="record">Scorebook</button>
        <button data-ch="study">Study this position</button>
        <button data-ch="paper">Today’s puzzle</button>
        <button data-ch="watch" ${supported() ? '' : 'hidden'}>Watch Marvelous play</button>
      </div>
      <button data-ch="flip">Turn the board</button>
      <button data-ch="new" ${match.history.length ? '' : 'disabled'}>New game</button>`,
    )
    updateOptions()
    if (available !== true) find('[data-ch=flip]').focus({ preventScroll: true })
  }
  function book(index = -1, feedback = '') {
    const sheet = openPage(main, index)
    page = sheet.page
    showDialog('Scorebook', sheet.body, 'book')
    text('.wbc-note[role="status"]', feedback)
    const select = popup.querySelector<HTMLSelectElement>('[name=sheet]')
    if (select) select.value = String(index)
    const scoresheet = view.querySelector<HTMLElement>('.wbc-scores')
    if (scoresheet) {
      scoresheet.scrollTop = scoresheet.scrollHeight
      if (!select)
        popup.querySelector<HTMLElement>('[data-ch=start-line]')?.focus({ preventScroll: true })
    }
  }
  function paper() {
    newspaper = gazette()
    showDialog('The Brook Gazette', frontPage(newspaper), 'news')
  }
  function act() {
    if (chapter.name === 'watch') {
      if (match.ended) {
        visit({ name: 'watch', paused: false })
        return
      }
      cancel()
      chapter.paused = !chapter.paused
      chapter.step = false
      message = ''
      draw()
      void engine()
    } else if (chapter.name === 'puzzle') {
      const hint = chapter.page.hint()
      if (hint) {
        choose(hint.square)
        message = hint.text
        rove(hint.square, true)
        draw()
      }
    } else if (chapter.name === 'study') {
      chapter.line.study = !chapter.line.study
      invalidate()
      draw()
      void engine()
    }
  }
  function alternate() {
    if (chapter.name === 'watch') {
      if (match.ended) study(match, 0, false)
      else if (chapter.paused) {
        chapter.step = true
        draw()
        void engine()
      } else {
        message = keep(match, true) ? 'Saved in the scorebook.' : 'Saved for this visit.'
        text('.wbc-status p', message)
      }
    } else if (chapter.name === 'puzzle') {
      const page = chapter.page
      page.reset()
      visit({ name: 'puzzle', page })
    } else if (chapter.name === 'study') {
      showDialog(
        'Play from here?',
        '<p>The current game will go into the scorebook. Your new line will take its place.</p>' +
          '<button data-ch="commit">Use this position</button>',
      )
    }
  }
  function replay(forward: boolean) {
    if (chapter.name !== 'study') return
    const line = chapter.line
    invalidate()
    const move = forward ? line.step() : (match.undo(), undefined)
    draw(move)
    sound('turn')
    void engine()
    const focus = document.activeElement
    if (!view.contains(focus) || focus?.matches(':disabled')) rove(cursor, true)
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
        if (primary()) close()
        else visit({ name: 'play' })
        break
      case 'daily':
      case 'paper':
        paper()
        break
      case 'solve':
        visit({ name: 'puzzle', page: newspaper ?? gazette() })
        newspaper = undefined
        break
      case 'watch':
        visit({ name: 'watch', paused: false })
        break
      case 'study':
        study(main, main.history.length)
        break
      case 'keep':
        book(-1, keep(main) ? 'Saved in your scorebook.' : 'Saved for this visit.')
        break
      case 'start-line':
      case 'rewind':
        study(page, Number(button.dataset.ply ?? 0), false)
        break
      case 'commit':
        if (chapter.name === 'study') {
          keep(main)
          main.game = match.game
          main.history = match.history
          if (main.player !== 'both' && available !== true) main.player = 'both'
          main.save()
          visit({ name: 'play' })
        }
        break
      case 'action':
        act()
        break
      case 'ideas':
        if (chapter.name === 'watch') {
          showIdeas = !showIdeas
          if (!showIdeas) table.consider()
          chapterView()
        }
        break
      case 'second':
        alternate()
        break
      case 'earlier':
      case 'later':
        replay(button.dataset.ch === 'later')
        break
      case 'line':
        if (chapter.name === 'study') {
          chapter.choice = Number(button.dataset.line)
          clear()
          draw()
        }
        break
      case 'try':
        if (chapter.name === 'study') {
          const turn = chapter.choices?.[chapter.choice]
          if (turn) {
            chapter.line.follow(turn)
            play(turn.move)
            rove(turn.move.to, true)
          }
        }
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
      case 'online':
        native = false
        available = true
        match.player = match.flipped ? 'b' : 'w'
        changed()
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
          `<p>Your current game will go into the scorebook.</p><button data-ch="reset">Start over</button>`,
        )
        break
      case 'reset':
        hideDialog(false)
        keep(main)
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
          play(move)
        }
        break
      }
    }
  }
  function keys(e: KeyboardEvent) {
    if (e.defaultPrevented || e.isComposing) return
    if (layer.hidden && !primary() && (e.key === 'Escape' || returnSpace(e))) {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) visit({ name: 'play' })
      return
    }
    if (!layer.hidden && (e.key === 'Escape' || returnSpace(e))) {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) hideDialog()
      return
    }
    if (!(e.target instanceof Element) || !view.contains(e.target)) return
    const cell = e.target.closest<HTMLElement>('[data-square]')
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
      if (drag || !e.isPrimary || e.button !== 0 || locked()) return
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
      if (target.name === 'sheet') {
        book(Number(target.value))
        return
      }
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
  // A pointer press on a button can leave focus on the document in WebKit.
  // Escape still belongs to the active puzzle, variation or menu first.
  document.addEventListener('keydown', keys, { signal, capture: true })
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
    // The local service can be present without an installed executable.
    // In that case play the same browser engine as the published site.
    if (value !== true && !supported()) {
      fallback(true)
      return
    }
    native = value === true
    available = true
    if (!primary()) return
    draw()
    updateOptions()
    void engine()
  })
  return () => {
    active = false
    cancel()
    web.dispose()
    endDrag()
    probe.abort()
    lifecycle.abort()
    match = main
    table.use(main)
    setLibraryBoard(options.board, main)
    table.dispose(options.departing)
    view.remove()
  }
}

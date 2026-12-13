import { Chess, type Move } from 'chess.js'
import { Match, names, side } from './game.ts'
import positions from './gazette.json'

const key = 'willow.brook.chess.gazette.1'
const edition = (date: Date) =>
  Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
let remembered: number | undefined

// Six woodcut silhouettes for the printed diagram. The problem itself uses
// the ordinary, fully playable 3D set underneath the newspaper.
const marks = {
  p: 'M5 17Q9 14 9 11A4 4 0 1 1 15 11Q15 14 19 17V20H5Z',
  r: 'M4 3H8V7H10V3H14V7H16V3H20V10H17V15L20 18V20H4V18L7 15V10H4Z M7 10H17',
  n: 'M4 20V18Q11 16 11 10L6 13L3 10L9 4V1L13 4Q20 5 19 17L21 20Z M9 7L10 7',
  b: 'M4 20V17Q8 17 9 14Q3 11 12 2L15 5L11 10L16 7Q20 12 15 14Q16 17 20 17V20Z M9 14H15',
  q: 'M4 18L3 6L8 11L12 3L16 11L21 6L20 18V20H4Z M5 16H19',
  k: 'M11 2H13V4H16V6H13V9Q25 4 19 15L20 20H4L5 15Q0 4 11 9V6H8V4H11Z M5 16H19',
}
function miniature(board: Match) {
  const cells = board.game.board().flat()
  if (board.flipped) cells.reverse()
  const figures = cells
    .map((piece, i) => {
      const x = i % 8,
        y = i >> 3
      const square = (x + y) % 2 ? '<rect width="24" height="24" fill="#a69b77"/>' : ''
      const white = piece?.color === 'w'
      const shape = piece
        ? `<path d="${marks[piece.type]}" stroke-linejoin="round"
      fill="${white ? '#fff8dc' : '#252b20'}" stroke="${white ? '#242920' : '#faf2d0'}" stroke-width="${white ? '1.55' : '.7'}"/>`
        : ''
      return `<g transform="translate(${x * 24} ${y * 24})">${square}${shape}</g>`
    })
    .join('')
  return `<svg aria-hidden="true" viewBox="0 0 192 192">
    <rect width="192" height="192" fill="#f6e8c1"/>${figures}
  </svg>`
}

export function frontPage(today: ReturnType<typeof gazette>) {
  const intro = today.solved ? 'You solved this edition.' : 'Find the move that leaves no escape.'
  return `<div class="wbc-dateline">${today.date}</div>
    <h4>Today’s puzzle</h4>
    <p>${today.goal}. ${intro}</p>
    <div class="wbc-sign">${miniature(today.board)}</div>
    <button data-ch="solve">${today.solved ? 'Solve it again' : 'Set up the board'}</button>
    <p class="wbc-note">Your game will be here when you return.</p>`
}
export function gazette(now = new Date()) {
  const day = edition(now)
  const issue = ((day % positions.length) + positions.length) % positions.length
  const [fen, answer] = positions[issue].split('|')
  const moves = answer.split(' ')
  const board = new Match()
  board.player = 'both'
  const reset = () => {
    board.game = new Chess(fen)
    board.history.length = 0
    board.flipped = board.game.turn() === 'b'
  }
  reset()
  const color = side(board.game.turn())
  const double = moves.length === 3
  const goal = color + (double ? ' to mate in two' : ' to mate in one')
  const date = new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now)
  const solvedOn = () => {
    try {
      const stamp = localStorage.getItem(key)
      if (stamp && /^\d{1,8}$/.test(stamp)) return Number(stamp)
    } catch {
      /* session only */
    }
    return remembered
  }
  let solved = remembered === day || solvedOn() === day
  return {
    board,
    date,
    goal,
    reset,
    get solved() {
      return solved
    },
    hint() {
      if (board.ended) return
      const game = new Chess(board.game.fen())
      const m = game.move(moves[board.history.length])
      return { square: m.from, text: 'Try the ' + names[m.piece] + ' on ' + m.from + '.' }
    },
    play(turn: Move) {
      if (board.ended) return
      const move = board.play(turn.lan)
      if (board.game.isCheckmate()) {
        const first = solvedOn() === undefined
        solved = true
        remembered = day
        try {
          localStorage.setItem(key, String(day))
        } catch {
          /* session only */
        }
        return { move, first }
      }
      if (double && board.history.length === 1 && move.lan === moves[0]) {
        return { move, reply: moves[1] }
      }
      board.undo()
      return { retry: true }
    },
  }
}

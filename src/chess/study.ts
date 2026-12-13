import { Chess, type Move } from 'chess.js'
import { Match } from './game.ts'
import type { Line } from './marvelous.ts'

export function copy(source: Match, after = source.history.length) {
  const m = new Match()
  m.pace = source.pace
  m.player = 'both'
  m.flipped = source.flipped
  for (const turn of source.history.slice(0, after)) m.play(turn.lan)
  return m
}

// A variation is specific to one analysis board. Moving earlier and playing
// a different response creates a branch. The scorebook remains unchanged.
export function review(source: Match, after: number, study: boolean) {
  const board = copy(source, after)
  let continuation = source.history.map((m) => m.lan)
  return {
    board,
    study,
    get forward() {
      return !board.ended && continuation.length > board.history.length
    },
    step() {
      const next = continuation[board.history.length]
      if (next && !board.ended) return board.play(next)
    },
    // Pin the selected continuation so Forward can follow this exact line
    // even if Marvelous finds a better reply after the next position.
    follow(variation: Variation) {
      continuation = [...board.history.map((m) => m.lan), ...variation.turns]
    },
    branch(move: Move) {
      if (continuation[board.history.length - 1] !== move.lan)
        continuation = board.history.map((m) => m.lan)
    },
  }
}

export type Variation = {
  move: Move
  san: string[]
  turns: string[]
  evaluation: string
  detail: string
}

export function alternatives(board: Match, lines: Line[]) {
  const result: Variation[] = []
  for (const line of lines) {
    if (!line?.moves?.length) continue
    try {
      const game = new Chess(board.game.fen())
      const direction = game.turn() === 'w' ? 1 : -1
      const white = line.score * direction
      const lead = white === 0 ? '' : white > 0 ? '+' : '−'
      const side = white > 0 ? 'White' : 'Black'
      const pawns = (Math.abs(white) / 100).toFixed(2)
      const evaluation = lead + (line.mate ? 'M' + Math.abs(white) : pawns)
      const estimate = line.mate
        ? side + ' mates in ' + Math.abs(white)
        : white === 0
          ? 'Even position'
          : side + ' ahead by ' + pawns + ' pawns'
      const detail = estimate + '. Search depth ' + line.depth + '.'
      const moves = line.moves.slice(0, 6).map((m) => game.move(m))
      if (moves.some((m, i) => m.lan !== line.moves[i])) continue
      result.push({
        move: moves[0],
        san: moves.map((m) => m.san),
        turns: moves.map((m) => m.lan),
        evaluation,
        detail,
      })
    } catch {
      // Never visualize an incomplete or illegal search variation.
    }
  }
  return result
}

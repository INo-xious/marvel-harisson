import * as T from 'three'
import { SQUARES, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { pitch } from './art'
import type { Match } from './game'

// The library and the playable close-up use the same captured rows and
// the same square centers. Only a live move has a start point and arc.
export const tableAngle = 0.217
export type Piece = {
  color: Color
  type: PieceSymbol
  spot?: Square
  pos: T.Vector3
  from?: T.Vector3
  arc?: number
}
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const position = (s: Square) =>
  V((s.charCodeAt(0) - 100.5) * pitch, 0.0015, (4.5 - Number(s[1])) * pitch)

export function arrange(match: Match, moved?: Move, dropped = false) {
  const menOnBoard: Piece[] = []
  for (const spot of SQUARES) {
    const piece = match.game.get(spot)
    if (!piece) continue
    const item: Piece = { ...piece, spot, pos: position(spot) }
    if (moved?.to === spot) {
      item.from = dropped ? position(moved.to) : position(moved.from)
      if (dropped) {
        item.from.y = 0.071
        item.arc = 0
      } else if (moved.piece === 'n') item.arc = 0.2
      else if (moved.captured) item.arc = 0.099
    } else if (
      (moved?.isKingsideCastle() || moved?.isQueensideCastle()) &&
      piece.type === 'r' &&
      moved.color === piece.color &&
      spot[1] === moved.to[1]
    ) {
      const right = moved.isKingsideCastle()
      if (spot[0] === (right ? 'f' : 'd')) {
        item.from = position(((right ? 'h' : 'a') + spot[1]) as Square)
        item.arc = 0.219
      }
    }
    menOnBoard.push(item)
  }
  // Captures accumulate on the actual tabletop, in two shallow rows.
  const count = { w: 0, b: 0 }
  for (const move of match.history) {
    if (!move.captured) continue
    const color = move.color === 'w' ? 'b' : 'w',
      i = count[color]++,
      sign = color === 'w' ? -1 : 1
    const row = i < 8 ? 0 : 1
    const item: Piece = {
      type: move.captured,
      color,
      pos: V(sign * (row ? 0.667 : 0.572), -0.068, sign * ((i % 8) - (row ? 3 : 3.5)) * 0.101),
    }
    if (move === moved) {
      item.from = position(move.isEnPassant() ? ((move.to[0] + move.from[1]) as Square) : move.to)
      item.arc = 0.248
    }
    menOnBoard.push(item)
  }
  return menOnBoard
}

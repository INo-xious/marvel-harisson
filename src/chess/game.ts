import { storedGame, saveGame } from './stored.ts'
import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js'

export type Player = Color | 'both'
export type Pace = 'quick' | 'steady' | 'deep'
export const players = ['w', 'b', 'both'] as const
export const paces = ['quick', 'steady', 'deep'] as const
export const names: Record<PieceSymbol, string> = {
  r: 'rook',
  n: 'knight',
  b: 'bishop',
  q: 'queen',
  k: 'king',
  p: 'pawn',
}
export const side = (color: Color) => (color === 'w' ? 'White' : 'Black')
const uci = /^[a-h][1-8][a-h][1-8][qrbn]?$/

export class Match {
  game = new Chess()
  history: Move[] = []
  player: Player = 'w'
  pace: Pace = 'steady'
  flipped = false

  get ended() {
    return this.game.isGameOver()
  }
  get engineTurn() {
    return this.player !== 'both' && this.player !== this.game.turn() && !this.ended
  }
  get undoCount() {
    const last = this.history.at(-1)
    if (!last) return 0
    if (this.player === 'both' || last.color === this.player) return 1
    return this.history.length > 1 ? 2 : 0
  }
  get result() {
    if (this.game.isCheckmate())
      return [this.game.turn() === 'w' ? 'Black wins' : 'White wins', 'Checkmate.']
    if (this.game.isStalemate()) return ['Draw', 'Stalemate.']
    if (this.game.isInsufficientMaterial()) return ['Draw', 'Insufficient material.']
    if (this.game.isThreefoldRepetition()) return ['Draw', 'Threefold repetition.']
    if (this.game.isDrawByFiftyMoves())
      return ['Draw', 'Fifty moves without a pawn move or capture.']
  }

  // All engine replies and saved turns must survive exactly the same legal
  // move check. No FEN or persisted state object can replace the board.
  play(lan: unknown) {
    if (typeof lan !== 'string' || !uci.test(lan) || this.ended) throw new Error('Invalid move')
    const played = this.game.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), promotion: lan[4] })
    if (played.lan !== lan) {
      this.game.undo()
      throw new Error('Unexpected promotion')
    }
    this.history.push(played)
    return played
  }
  undo() {
    const count = this.undoCount
    for (let i = 0; i < count; i++) {
      this.game.undo()
      this.history.pop()
    }
  }
  reset() {
    this.game.reset()
    this.history.length = 0
  }

  snapshot() {
    return {
      player: this.player,
      pace: this.pace,
      flipped: this.flipped,
      moves: this.history.map((m) => m.lan),
    }
  }
  save() {
    saveGame(JSON.stringify(this.snapshot()))
  }
  static read(raw: unknown) {
    try {
      const data = raw as ReturnType<Match['snapshot']>
      if (
        !data ||
        !players.includes(data.player) ||
        !paces.includes(data.pace) ||
        typeof data.flipped !== 'boolean' ||
        !Array.isArray(data.moves) ||
        data.moves.length > 1024
      )
        return
      const match = new Match()
      match.player = data.player
      match.pace = data.pace
      match.flipped = data.flipped
      for (const move of data.moves) match.play(move)
      return match
    } catch {
      return
    }
  }

  static restore() {
    const value = storedGame()
    try {
      if (value && value.length <= 12288) return Match.read(JSON.parse(value)) ?? new Match()
    } catch {
      /* Damaged storage starts a fresh board. */
    }
    return new Match()
  }
}

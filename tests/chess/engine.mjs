// Fixed-depth fixtures taken from Marvel Harisson’s Marvelous 1.0 executable.
// Fresh process, Threads 1, Hash 8, MultiPV set as indicated, position startpos
// moves <history>, go depth <depth>. Wall-clock limits never select the result.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { compile, netFile, unpack } from '../../src/chess/marvelous.ts'
import { Match } from '../../src/chess/game.ts'
import { alternatives, review } from '../../src/chess/study.ts'

const reference = [
  ['e2e4', 2, 1, 'e7e5', 52, 0],
  ['e2e4', 6, 1, 'e7e6', 927, -24],
  ['e2e4', 9, 3, 'd7d5', 8300, -25],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1', 7, 1, 'g8e7', 1423, -8],
  ['e2e4 a7a6 e4e5 d7d5 e5d6', 7, 1, 'd8d6', 1204, 26],
  ['a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8n', 7, 1, 'g2h1q', 713, 442],
  ['f2f3 e7e5 g2g4', 7, 3, 'd8h4', 1559, 1],
  ['g1f3 b8c6', 14, 1, 'd2d4', 24280, 32],
]
const net = readFileSync('public/chess/' + netFile)
const stamp = () => Math.round(performance.now())
for (const engine of ['marvelous-simd.wasm', 'marvelous.wasm']) {
  const data = readFileSync('public/chess/' + engine)
  const core = await compile(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
  const steps = []
  const started = stamp()
  await unpack(new Blob([net]).stream(), core.weights, (p) => steps.push(p))
  const decode = stamp() - started
  assert.equal(steps.at(-1), 100)
  assert.equal(
    createHash('sha256').update(core.weights).digest('hex'),
    '60c677693dcec0b8e93246a58fe11edf7fafdf126bd50709967ebbcd9af29f36',
  )
  assert.equal(core.weights.buffer.byteLength, 64 * 1024 * 1024)
  const now = stamp()
  const play = core.ready()
  const boot = stamp() - now
  for (const [history, depth, variations, best, nodes, score] of reference) {
    const moves = history.split(' ')
    const match = new Match()
    for (const move of moves) match.play(move)
    const answer = play({ moves, depth, variations, budget: 1200 })
    assert.equal(answer.best, best, history)
    assert.equal(answer.nodes, nodes, history)
    assert.equal(answer.lines[0].score, score, history)
    assert.equal(answer.lines[0].depth, depth, history)
    assert.equal(answer.lines.length, variations, history)
    assert.equal(answer.ideas.at(-1), best, history)
    assert(
      answer.ideas.every((idea) =>
        match.game.moves({ verbose: true }).some((move) => move.lan === idea),
      ),
    )
    const lines = alternatives(match, answer.lines)
    assert.equal(lines.length, variations, history)
    assert.equal(lines[0].move.lan, best)
    const study = review(match, moves.length, true)
    study.follow(lines.at(-1))
    const replayed = []
    while (study.forward) replayed.push(study.step().san)
    assert.deepEqual(replayed, lines.at(-1).san)
    assert.deepEqual(match.snapshot().moves, moves)
  }
  for (const moves of [
    ['e2e5'],
    ['d2d4', 'd2d3'],
    ['e2e4', 'go infinite'],
    ['f2f3', 'e7e5', 'g2g4', 'd8h4'],
  ])
    assert.throws(() => play({ moves, depth: 4, budget: 150, variations: 1 }))
  assert.throws(() => play({ moves: [], depth: 17, budget: 1200, variations: 3 }))
  console.log(
    'PASS',
    engine,
    reference.length,
    'native searches, network SHA, replay, bounds. Decode',
    decode,
    'ms, boot',
    boot,
    'ms.',
  )
}
const book = new Match()
for (const step of ['e2e4', 'e7e5', 'g1f3', 'b8c6']) book.play(step)
const line = review(book, 2, false)
line.step()
line.board.undo()
line.branch(line.board.play('b1c3'))
assert(!line.forward)
line.board.undo()
assert.equal(line.step().lan, 'b1c3')
assert.equal(book.history.at(-1).lan, 'b8c6')
assert.equal(book.history.length, 4)
console.log('PASS replay and trial branches preserve the original game')

const list = JSON.parse(readFileSync('src/chess/gazette.json', 'utf8'))
assert.equal(new Set(list).size, 366)
let two = 0
for (const item of list) {
  const [fen, line] = item.split('|')
  const problem = new Chess(fen)
  const solution = line.split(' ')
  assert.ok([1, 3].includes(solution.length))
  assert(!problem.isGameOver())
  problem.move(solution[0])
  if (solution.length === 3) {
    two++
    for (const choice of problem.moves()) {
      problem.move(choice)
      assert(
        problem.moves().some((m) => m.endsWith('#')),
        item + ' ' + choice,
      )
      problem.undo()
    }
    problem.move(solution[1])
    problem.move(solution[2])
  }
  assert(problem.isCheckmate())
}
console.log(
  'PASS',
  list.length,
  'distinct chess problems, including all defenses in',
  two,
  'two-move puzzles.',
)

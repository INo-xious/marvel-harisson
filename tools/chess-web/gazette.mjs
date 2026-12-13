// Rebuild the newspaper positions with a C++20 compiler and Marvelous
// (after build.mjs so that the verified source copy is available).
import { writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { Chess } from 'chess.js'
const root = resolve('.cache/chess-lab/build')
const binary = resolve(root, 'gazette')
const build = spawnSync(
  process.env.CXX || 'c++',
  [
    '-std=c++20',
    '-O3',
    '-I.',
    resolve('tools/chess-web/gazette.cpp'),
    'bitboard.cpp',
    'position.cpp',
    'movegen.cpp',
    '-o',
    binary,
  ],
  { cwd: root, stdio: 'inherit' },
)
if (build.status !== 0) throw Error('Build the verified engine first.')
const issues = spawnSync(binary, [], { encoding: 'utf8' })
if (issues.status !== 0) throw Error('Could not generate puzzles')
const list = JSON.parse(issues.stdout)
if (list.length !== 366 || new Set(list).size !== 366) throw Error('Unexpected puzzle count')
for (const item of list) {
  const [fen, line] = item.split('|')
  const game = new Chess(fen)
  for (const move of line.split(' ')) game.move(move)
  if (!game.isCheckmate()) throw Error(item)
}
writeFileSync('src/chess/gazette.json', issues.stdout)
console.log('Verified 366 distinct daily checkmates')

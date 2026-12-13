// Repose the compact mesh authored in blender/houses/library.py. Only
// positions change. The glTF palette and the painter stay on the table.
// One indexed draw also covers promotion, undo and the two rows of captures.
import * as T from 'three'
import { Match } from './game'
import { arrange, tableAngle } from './layout'
import { pitch, tableHeight } from './art'

type Shape = { x: number; z: number; vertices: number[]; indices: number[] }
const c = Math.cos(tableAngle),
  s = Math.sin(tableAngle)
const originals = new WeakMap<T.Mesh, T.BufferGeometry>()

// The 32 little carvings in the rest pose have separate vertex islands.
// Work in metres. Quantization and the turn of the table are baked into
// the export and the object itself supplies the remaining uniform scale.
function split(g: T.BufferGeometry, scale: number) {
  const p = g.getAttribute('position'),
    index = g.index
  if (!p || !index || !g.hasAttribute('normal') || !g.hasAttribute('color')) return
  const frame: Shape = { x: 0, z: 0, vertices: [], indices: [] }
  const homes = new Map<number, Shape>(),
    kinds = new Map<string, Shape>()
  const parent: Shape[] = [],
    local = new Uint32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    let shape = frame
    if (scale * p.getY(i) > tableHeight + 0.0005) {
      const x = scale * (c * p.getX(i) - s * p.getZ(i))
      const z = scale * (s * p.getX(i) + c * p.getZ(i))
      const col = Math.round(3.5 + x / pitch),
        row = Math.round(3.5 + z / pitch)
      if (col < 0 || col > 7 || ![0, 1, 6, 7].includes(row)) return
      const home = row * 8 + col
      if (!homes.has(home)) {
        const shape = { x: (col - 3.5) * pitch, z: (row - 3.5) * pitch, vertices: [], indices: [] }
        homes.set(home, shape)
        const figure = (row < 4 ? 'b' : 'w') + (row === 1 || row === 6 ? 'p' : 'rnbqkbnr'[col])
        kinds.set(figure, shape)
      }
      shape = homes.get(home)!
    }
    local[i] = shape.vertices.length
    parent[i] = shape
    shape.vertices.push(i)
  }
  if (homes.size !== 32 || kinds.size !== 12) return
  for (let j = 0; j < index.count; j += 3) {
    const a = index.getX(j),
      b = index.getX(j + 1),
      d = index.getX(j + 2)
    if (parent[a] !== parent[b] || parent[a] !== parent[d]) return
    parent[a].indices.push(local[a], local[b], local[d])
  }
  return { frame, kinds }
}

function compose(g: T.BufferGeometry, scale: number, match: Match) {
  const parts = split(g, scale)
  if (!parts) return
  const pos = g.getAttribute('position'),
    col = g.getAttribute('color'),
    n = g.getAttribute('normal')
  const points: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function place(piece: Shape, x = 0, dy = 0, z = 0) {
    const offset = points.length / 3
    const dx = (c * (x - piece.x) + s * (z - piece.z)) / scale
    const dz = (c * (z - piece.z) - s * (x - piece.x)) / scale
    for (const i of piece.vertices) {
      points.push(pos.getX(i) + dx, pos.getY(i) + dy / scale, pos.getZ(i) + dz)
      normals.push(Math.round(127 * n.getX(i)), Math.round(127 * n.getY(i)), Math.round(127 * n.getZ(i)))
      colors.push(
        Math.round(65535 * col.getX(i)),
        Math.round(65535 * col.getY(i)),
        Math.round(65535 * col.getZ(i)),
        65535,
      )
    }
    for (const i of piece.indices) indices.push(offset + i)
  }
  place(parts.frame)
  for (const { color, type, pos: at } of arrange(match)) {
    place(parts.kinds.get(color + type)!, at.x, at.y - 0.0015, at.z)
  }
  const result = new T.BufferGeometry()
  result.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  result.setAttribute('normal', new T.Int8BufferAttribute(normals, 3, true))
  result.setAttribute('color', new T.Uint16BufferAttribute(colors, 4, true))
  result.setIndex(indices)
  result.computeBoundingSphere()
  return result
}

export function setLibraryBoard(board: T.Object3D | undefined, match = Match.restore()) {
  if (!(board instanceof T.Mesh) || board.name !== 'ChessBoard') return
  const original = originals.get(board) ?? board.geometry
  const placed = match.history.length ? compose(original, board.scale.x, match) : original
  if (!placed) return
  originals.set(board, original)
  if (board.geometry !== placed) {
    board.geometry.dispose()
    board.geometry = placed
  }
  board.rotation.y = match.flipped ? Math.PI : 0
}

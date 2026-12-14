import * as T from 'three'
import { mix, smooth } from '../geo'
import { Brush, P } from './mesh'

// A folded paper automaton for the reading desk. Its three coloured strips
// echo the mill's small gripper. All the cut lengths below are millimetres.
const { PI, sin, cos, atan2, hypot, acos } = Math
const teal = '#136660',
  edge = '#122e37',
  gilt = '#f8bd4f',
  orange = '#cc5c29',
  gold = '#ffda66'
const beam = 139,
  bridge = 158,
  wrist = 85
const rise = 29,
  run = 51
const pivot = [113, 40] as const
function pin(b: Brush, x: number, y: number, r: number, z = 0) {
  for (const [f, c, h] of [
    [1, edge, 1],
    [0.86, gilt, 1.5],
    [0.68, teal, 2],
    [0.38, orange, 2.5],
    [0.22, gold, 3]
  ] as const)
    b.pole(c, x, y, z + h, r * f, 0.7, 10, [PI / 2, 0, 0.162])
}
function trim(b: Brush, x: number, y: number, z: number, w: number, h: number, c: string) {
  const a = Math.min(4.1, w * 0.13, h * 0.25)
  const v = (u: number, v: number) => P(x + u, y + v, z)
  const outline = [
    v(-w * 0.5 + a, -h * 0.5),
    v(w * 0.5 - a, -h * 0.5),
    v(w * 0.5, -h * 0.5 + a),
    v(w * 0.5, h * 0.5 - a),
    v(w * 0.5 - a, h * 0.5),
    v(-w * 0.5 + a, h * 0.5),
    v(-w * 0.5, h * 0.5 - a),
    v(-w * 0.5, -h * 0.5 + a)
  ]
  for (let i = 0; i < 8; i++) b.face(v(0, 0), outline[i], outline[(i + 1) % 8], null, c)
}
function beamCut(b: Brush, span: number, h: number, short = false) {
  trim(b, span / 2, 0, 0, span, h, edge)
  trim(b, span / 2, 0, 0.6, span - 4, h - 4, short ? teal : orange)
  if (short) {
    b.box(gilt, span * 0.5, 0, 1.24, 17, 17, 0.6, [0, 0, 0.785])
    b.box(edge, span * 0.5, 0, 1.71, 9, 9, 0.53, [0, 0, 0.785])
  } else {
    trim(b, span / 2, 0, 1.2, span - 44, 13, gilt)
    for (let i = -3; i <= 3; i++) b.box(i === 0 ? edge : orange, span / 2 + i * 9, 0, 1.7, 3.7, 8, 0.5)
    for (const x of [29, span - 29]) b.pole('#ffebae', x, 0, 1.74, 3.8, 0.74, 8, [PI / 2, 0, 0])
  }
}
function jewel(b: Brush) {
  const rim = [
    P(0, 23, 0),
    P(-7, 7, 0),
    P(-22, 0, 0),
    P(-7, -7, 0),
    P(0, -23, 0),
    P(7, -7, 0),
    P(22, 0, 0),
    P(7, 7, 0)
  ]
  const shade = [gold, '#fff4a2', gilt, orange, '#e28f23', gilt, '#fff4b2', '#ffd332']
  const center = P(0, 0, 5.4)
  for (let i = 0; i < 8; i++) b.face(rim[i], rim[(i + 1) % 8], center, null, shade[i])
  b.pole(edge, 0, 0, 5.31, 4.3, 0.56, 8, [PI / 2, 0, 0])
  b.pole(gold, 0, 0, 5.84, 2.57, 0.52, 8, [PI / 2, 0, 0])
}
// Keep the package thin enough to lie flat between the leaves. At full
// extension both brass pads grip the outer edges of the same folded carton.
function carton(b: Brush) {
  b.box(edge, 0, -7, 0, 43, 40, 5)
  b.box('#d78036', 0, -7, 2.5, 39, 36, 2)
  b.box('#ffd571', 0, 8, 4, 39, 7, 2)
  b.box('#984729', -13, -7, 4, 8, 36, 1.6)
  b.box('#fff3b9', 0, 3, 5.2, 7, 16, 1)
  b.box('#fff1cf', 4, -13, 5.1, 22, 11, 1)
  for (let i = -2; i <= 2; i++) b.box(edge, 4 + i * 3.5, -13, 6, i % 2 ? 1.5 : 2.2, 7, .8)
}
export function arm(parent: T.Object3D, mat: T.Material, shade: T.Vector3[], parcel = false) {
  const fold = new T.Group()
  fold.name = 'Paper arm'
  parent.add(fold)
  fold.scale.setScalar(0.001)
  fold.position.set(0.018, 0.101, 0.114)
  const stand = new T.Group()
  stand.name = 'The cut-out'
  fold.add(stand)
  const b = new Brush()
  function piece(name: string, p = stand) {
    const mesh = b.end(mat, p, name, false)!
    return mesh
  }
  // A rectangular paper brace. The far crease shares the same angle as the
  // front of the model. Its top always stays parallel to the printed page.
  b.box('#cd803e', 113, rise / 2, 0, 61, rise, 0.9)
  b.box('#bf6737', 113, 3, 0.6, 61, 6, 0.3)
  const back = piece('Far crease', fold)
  back.position.z = -run
  b.box('#f6ca75', 113, 0, -run / 2, 61, 0.9, run)
  const top = piece('Brace', fold)
  b.box(edge, 113, 5, 0, 114, 10, 1.4)
  trim(b, 113, 17, 0, 98, 24, edge)
  trim(b, 113, 20, 0.47, 92, 21, teal)
  trim(b, 113, 26, 1.14, 79, 6, gilt)
  b.box(orange, 113, 10, 1.35, 112, 5, 1)
  for (const x of [78, 148]) b.pole(gold, x, 17, 1.31, 2.9, 1, 8, [PI / 2, 0, 0])
  piece('Foot')
  beamCut(b, beam, 34)
  const upper = piece('Shoulder strip')
  beamCut(b, bridge, 31)
  const middle = piece('Bridge strip')
  beamCut(b, wrist, 33, true)
  const last = piece('Wrist strip')
  const pins = [21, 19, 19, 14].map((r, i) => {
    pin(b, 0, 0, r)
    return piece(['Shoulder pin', 'Elbow pin', 'Wrist pin', 'Hand pin'][i])
  })
  trim(b, 0, -12, 0, 50, 16, edge)
  trim(b, 0, -11, 0.5, 46, 11, teal)
  trim(b, 0, -12, 0.98, 10, 6, gilt)
  for (const s of [-1, 1]) {
    b.bar(edge, P(17 * s, -11, 0), P(32 * s, -34, 0), 7, 1.24)
    b.bar(orange, P(17 * s, -11, 0.96), P(32 * s, -34, 0.96), 3.3, 0.5)
    b.bar(edge, P(32 * s, -33, 0), P(22 * s, -52, 0), 7, 1.26)
    b.bar(gilt, P(32 * s, -33, 1), P(22 * s, -52, 1), 3.5, 0.5)
    pin(b, 32 * s, -33, 6)
  }
  const hand = piece('Snips')
  if (parcel) carton(b)
  else jewel(b)
  const cargo = piece(parcel ? 'Paper parcel' : 'Cut star')
  const place = (f: number, frame = -1) => {
    const open = smooth(0.389, 0.754, f)
    const angle =
      1.107 * open + 0.079 * sin(PI * smooth(0.659, 0.863, f)) - 0.018 * sin(PI * smooth(0.84, 0.974, f))
    stand.rotation.x = back.rotation.x = angle - PI / 2
    top.position.set(0, rise * sin(angle), -rise * cos(angle))

    // Move the rivets, keeping all three strips rigid and the hand upright.
    const turn = smooth(0.372, 0.78, f),
      reach = smooth(0.69, 0.86, f)
    const placement = frame<0 ? 0 : smooth(1,2,frame)
    const lift = frame<0 ? 1 : smooth(0,1,frame)-.76*placement
    const x = mix(217, 252, turn) - 6.5 * reach - 39*placement
    const y = 130 + 43 * reach * lift - 20 * sin(PI * turn) + 2.7 * sin(PI * smooth(0.799, 0.975, f))
    const [ax, ay] = pivot,
      dx = x - ax,
      dy = y - ay,
      r = hypot(dx, dy),
      gap = beam - wrist
    const theta = atan2(dy, dx) + acos((gap * gap + r * r - bridge * bridge) / (2 * gap * r))
    const bx = ax + beam * cos(theta),
      by = ay + beam * sin(theta)
    const cx = x + wrist * cos(theta),
      cy = y + wrist * sin(theta)
    upper.position.set(ax, ay, 2)
    upper.rotation.z = theta
    middle.position.set(bx, by, 4)
    middle.rotation.z = atan2(cy - by, cx - bx)
    last.position.set(cx, cy, 6)
    last.rotation.z = theta + PI
    hand.position.set(x, y, 7)
    cargo.position.set(x, y - 52, 7)
    pins[0].position.set(ax, ay, 8)
    pins[1].position.set(bx, by, 8)
    pins[2].position.set(cx, cy, 8)
    pins[3].position.set(x, y, 8)
    // The little reading lamp is behind and to the right of the book.
    // Project the moving pins along its light onto the drawing.
    stand.updateMatrix()
    for (const [i, p] of shade.entries()) {
      const at = i === 4 ? cargo : pins[i]
      p.copy(at.position).applyMatrix4(stand.matrix)
      const lift = p.y + 4
      p.set(fold.position.x * 1000 + p.x - 0.268 * lift, 114 + p.z + 0.313 * lift, lift)
    }
  }
  place(0)
  return place
}

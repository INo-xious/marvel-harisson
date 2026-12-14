import * as T from 'three'
import { P, Brush } from './mesh'
import { smooth } from '../geo'

// On the right-hand page the footprint is 360 × 483 mm, including the
// caption. Fold every cut from the same plane, 99 mm above the cover.
const ink = '#183b41',
  pine = '#1c6b5b',
  leaf = '#82ae69',
  glass = '#62b9b2',
  red = '#b93f20',
  wood = '#794027',
  gold = '#f6af33',
  ivory = '#fff0bd'
function mount(parent: T.Group, name: string) {
  const group = new T.Group()
  group.name = name
  group.scale.setScalar(0.001)
  group.position.set(0.18, 0.1, -0.031)
  parent.add(group)
  return group
}

export function village(parent: T.Group, mat: T.Material) {
  const group = mount(parent, 'Library on the brook')
  const b = new Brush()
  b.box(wood, 0, 0, 0, 293, 5, 232)
  b.box(gold, 0, 3, 0, 290, 4, 228)
  b.box(leaf, 0, 6, 0, 282, 4, 222)
  // Bank, jetty, the garden path and a bridge between the two fields.
  b.box('#297583', 0, 8, 65, 282, 2, 70)
  b.box('#59c4c8', 0, 9, 65, 282, 2, 56)
  for (let i = -4; i < 5; i++) b.box(ivory, 32 * i, 10.5, 50 + Math.cos(i * 9) * 18, 15 + (i % 2) * 6, 1.1, 2.5)
  b.box('#daa758', -32, 9, 10, 38, 2, 43)
  for (let i = 0; i < 8; i++)
    b.box(i % 2 ? wood : '#a7663f', -32, 24 + Math.sin(i * 0.45) * 6, 21 + i * 12, 47, 3, 11)
  for (const x of [-54, -10])
    for (const z of [22, 64, 106]) {
      b.box(wood, x, 24, z, 4, 31, 5)
      b.box(gold, x, 41, z, 6, 5, 6)
    }
  // The glasshouse gable and the smaller round-topped reading room.
  b.box(glass, 38, 45, -43, 111, 76, 91)
  b.box(ivory, -39, 43, -39, 74, 70, 88)
  for (const x of [-19, 8, 37, 66, 95]) b.box(pine, x, 45, 4, 5, 77, 6)
  for (const y of [12, 60, 83]) b.box(ink, 38, y, 5, 118, 5, 6)
  b.face(P(-18, 84, 3), P(94, 84, 3), P(38, 141, 3), null, glass)
  for (const side of [-1, 1]) {
    const p = P(38, 144, 1),
      q = P(38 + side * 65, 79, 1)
    b.box(pine, 38 + side * 32, 111, -43, 97, 5, 108, [0, 0, -side * 0.785])
    b.bar(ink, p, q, 6)
    b.bar('#fcd16a', P(p.x, p.y, 12), P(q.x, q.y, 12), 3.5)
    for (let z = -88; z < 0; z += 23) b.bar(glass, P(p.x, p.y + 1, z), P(q.x, q.y + 1, z), 3.5)
    b.box(gold, 38 + side * 25, 43, 8, 12, 12, 3, [0, 0, 0.786])
  }
  b.pole(gold, 38, 149, -5, 3.3, 27)
  b.rock(gold, 38, 165, -5, 6, 10, 6)
  b.ring(wood, 38, 99, 12, 19)
  for (let i = 0; i < 8; i++)
    b.bar(gold, P(38, 99, 12), P(38 + 18 * Math.cos(0.785 * i), 99 + 18 * Math.sin(0.785 * i), 12), 2)
  b.pole(ink, 38, 99, 14, 6, 5, 9, [Math.PI / 2, 0, 0])
  for (let i = 0; i <= 10; i++) {
    const a = (i - 5) * 0.27
    b.box(i % 2 ? '#315c4a' : pine, -40 + 43 * Math.sin(a), 66 + 36 * Math.cos(a), -38, 15, 8, 105, [0, 0, -a])
    b.rock(i % 2 ? leaf : pine, -40 + 44 * Math.sin(a), 69 + 41 * Math.cos(a), -4, 11, 7, 14)
  }
  b.pole(ivory, -40, 67, -39, 38, 89, 12, [Math.PI / 2, 0, 0])
  b.box(red, -32, 31, 8, 26, 46, 6)
  b.pole(red, -32, 54, 8, 13, 6, 12, [Math.PI / 2, 0, 0])
  b.box(gold, -32, 50, 12, 9, 9, 1, [0, 0, 0.785])
  b.rock(gold, -23, 30, 13, 2.5)
  b.box(wood, -62, 46, 7, 18, 31, 4)
  b.box(gold, -62, 46, 10, 13, 25, 4)
  b.box(ink, -62, 46, 13, 2, 25, 2)
  for (const [x, z, h] of [
    [-113, -67, 134],
    [-102, 5, 76],
    [113, -59, 116],
    [115, -4, 69],
  ]) {
    b.pole(wood, x, h * 0.31, z, 4, h * 0.6, 7)
    for (let n = 0; n < 3; n++) {
      const y = 14 + h * n * 0.21
      b.limb(n % 2 ? leaf : pine, [P(x, y, z), P(x, y + h * 0.51, z)], [h * (0.26 - n * 0.035), 1], 8)
    }
  }
  b.end(mat, group, 'Round door and glazed roof', false)
  b.limb('#9c4226', [P(-24, 1, 0), P(-14, 0, 0), P(17, 0, 0), P(25, 3, 0)], [1, 6, 6, 1], 7)
  b.pole(ink, 0, 18, 0, 1.4, 36)
  b.face(P(2, 6, 0), P(23, 6, 0), P(2, 36, 0), null, ivory)
  b.face(P(-18, 6, 0), P(-2, 6, 0), P(-2, 30, 0), null, gold)
  const boat = b.end(mat, group, 'Paper sailboat', false)!
  return (f: number, frame: number) => {
    group.scale.y = 0.001 * Math.max(0.001, smooth(0.38, 0.87, f))
    const t = smooth(0.58, 1.29, f) * (frame < 0 ? 1 : 0.16 + 0.42 * frame)
    boat.position.set(107 - 80 * t, 15, 66 - 8 * Math.sin(Math.PI * t))
    boat.rotation.z = 0.08 * Math.sin(t * 7)
  }
}

// A brass loupe follows the registration marks on a gridded page.
export function ledger(parent: T.Group, mat: T.Material) {
  const group = mount(parent, 'Disclosure sheet')
  const b = new Brush()
  b.box(pine, -25, 3, -3, 222, 6, 268)
  b.box(gold, -27, 7, -2, 218, 3, 260)
  b.box(ivory, -27, 9, 0, 213, 3, 254)
  b.box(red, -84, 11, -96, 54, 2, 32)
  b.box(ink, 1, 11, -104, 90, 2, 5)
  b.box(ink, -11, 11, -91, 66, 2, 4)
  b.box('#c4dbb0', -25, 11, -9, 178, 1, 114)
  for (let i = 0; i < 4; i++) b.box(ink, -25, 12, -66 + i * 38, 178, 1.6, 2)
  for (const x of [-114, -53, 64]) b.box(ink, x, 12, -9, 2, 1.6, 116)
  for (let i = 0; i < 3; i++) {
    b.box(pine, -82, 13, -46 + i * 38, 24, 2, 6)
    for (let j = 0; j < 3; j++) b.box(j === 0 ? red : ink, -24 + j * 24, 13, -46 + i * 38, 15, 2, 7)
    b.box(wood, -44 + i * 5, 12, 68 + i * 15, 140 + i * 10, 1.4, 3)
  }
  for (let i = 0; i < 5; i++) b.ring(gold, -135, 6, 95 - i * 47, 10)
  b.end(mat, group, 'Ruled paper', false)
  b.ring(wood, 0, 0, 0, 43, [Math.PI / 2, 0, 0])
  b.ring(gold, 0, 3, 0, 40, [Math.PI / 2, 0, 0])
  b.bar(ink, P(29, 0, 30), P(99, 0, 103), 16, 16, 10)
  b.bar(gold, P(39, 0, 40), P(48, 0, 51), 19, 19, 10)
  b.rock(gold, 99, 0, 102, 9)
  const lens = b.end(mat, group, 'Brass loupe', false)!
  return (f: number, frame: number) => {
    group.scale.y = 0.001 * Math.max(0.001, smooth(0.38, 0.75, f))
    const t = smooth(0.66, 1.22, f)
    lens.position.set(-75 + 76 * t, 20 + 21 * Math.sin(Math.PI * t), -47 + 38 * t * (frame < 0 ? 2 : frame))
    lens.rotation.y = 0.28 * (1 - t)
  }
}

// These sample candles match the sequence in the printed market sketch.
export function market(parent: T.Group, mat: T.Material) {
  const group = mount(parent, 'Market terminal')
  const b = new Brush()
  b.box(wood, 0, 5, 11, 263, 11, 162)
  b.box(gold, 0, 13, 11, 260, 5, 156)
  b.box(ink, 0, 20, 11, 255, 11, 151)
  b.box(ivory, 0, 28, 62, 211, 6, 45)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 12; j++) b.box(j === 11 ? red : pine, j * 17 - 94, 32, 51 + i * 18, 14, 4, 14)
  b.box(wood, 0, 94, -11, 239, 158, 40)
  b.box(gold, 0, 93, 8, 233, 152, 12)
  b.box(ink, 0, 100, 15, 220, 121, 8)
  for (let j = 0; j < 4; j++) b.box('#4b9587', 0, 61 + 27 * j, 20, 202, 1.3, 1)
  b.rock(red, 96, 32, 15, 6)
  for (let i = 0; i < 7; i++) b.box(ink, -96 + i * 7, 32, 15, 3.5, 6, 3)
  b.end(mat, group, 'Enamel console', false)
  for (const [i, [a, z, rise]] of [
    [7, 29, 1],
    [22, 47, 1],
    [14, 31, 0],
    [24, 56, 1],
    [37, 49, 0],
    [30, 40, 0],
    [38, 66, 1],
    [63, 73, 0],
    [57, 87, 1],
  ].entries()) {
    const x = 21 * (i - 4),
      y = (a + z) * 0.5
    b.box(ivory, x, y, 0, 2.4, z - a + 14, 2)
    b.box(rise ? '#8ce9be' : '#fa7946', x, y, 2, 13, z - a, 4)
  }
  const bars = b.end(mat, group, 'Order history', false)!
  bars.position.set(0, 51, 23)
  return (f: number, frame: number) => {
    group.scale.y = 0.001 * Math.max(0.001, smooth(0.41, 0.91, f))
    bars.scale.y = Math.max(0.001, smooth(0.72, 1.24, f) * (frame < 0 ? 1 : smooth(0, 1, frame)))
  }
}

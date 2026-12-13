import * as T from 'three'
import { TAU } from '../geo'
import { Brush, P, rgb } from './mesh'
import type { PressLight } from './press-light'
import { pageHeight as h, pageWidth as w, spine, radius, fittings } from './press-paper'

const { sin, cos, PI } = Math
const across: [number, number, number] = [PI / 2, 0, 0]

function pen(b: Brush, brass: Brush) {
  // A lacquered barrel, brass ferrules and a split nib. Build on the
  // writing axis so the point, feed and vent follow the barrel.
  const foot = P(0.474, 0.273, -0.05),
    d = P(0.283, -1, 0).normalize(),
    l = P(-d.y, d.x, 0)
  const at = (s: number, x = 0, z = 0) =>
    foot
      .clone()
      .addScaledVector(d, s)
      .addScaledVector(l, x)
      .add(P(0, 0, z))
  const round = (c: string, i: number, j: number, r: number) => b.bar(c, at(i), at(j), r, r, 14)
  round('#1c4245', 0, 0.441, 0.024)
  round('#2d5256', 0.063, 0.43, 0.0243)
  round('#1a333c', 0.432, 0.516, 0.019)
  b.limb('#112933', [at(0.507), at(0.547), at(0.593)], [0.016, 0.011, 0.003], 12)
  b.rock('#16343b', ...at(0).toArray(), 0.024, 0.024, 0.024, undefined, 1)
  for (const i of [0.016, 0.054, 0.427, 0.439, 0.498, 0.514]) {
    const r = i < 0.45 ? 0.025 : 0.021
    brass.bar('#d29339', at(i), at(i + (i === 0.427 ? 0.009 : 0.005)), r, r, 18)
  }
  for (let j = 0; j < 7; j++) {
    const i = 0.451 + j * 0.0056
    b.bar('#301e1b', at(i), at(i + 0.0022), 0.01945, 0.01945, 14)
  }
  for (const s of [-1, 1]) {
    const a = at(0.516, 0.018 * s, 0.007),
      b = at(0.542, 0.021 * s, 0.011),
      c = at(0.619, s * 0.0006, 0.015)
    brass.face(a, b, at(0.552, s * 0.0006, 0.025), at(0.515, 0, 0.019), '#b36e22', '#fad476')
    brass.face(b, c, at(0.553, 0.00052 * s, 0.025), null, '#f5b84c', '#ffedab')
    brass.bar('#ad752e', at(0.542, s * 0.016, 0.014), at(0.589, s * 0.003, 0.02), 0.00072, 0.00072, 6)
  }
  b.pole('#291e20', ...at(0.552, 0, 0.025).toArray(), 0.0038, 0.0012, 12, across)
  const cap = P(0.766, 0.129, -0.046),
    end = P(0.738, -0.059, -0.046)
  b.bar('#14323b', cap, end, 0.028, 0.028, 16)
  b.rock('#20434a', ...cap.toArray(), 0.028, 0.028, 0.028, undefined, 1)
  for (const i of [0.114, 0.835, 0.926]) {
    brass.bar('#cb953f', cap.clone().lerp(end, i), cap.clone().lerp(end, i + 0.035), 0.029, 0.029, 18)
  }
  const clip = cap
    .clone()
    .lerp(end, 0.1)
    .add(P(-0.006, 0, 0.026))
  const catchAt = end
    .clone()
    .lerp(cap, 0.307)
    .add(P(-0.006, 0, 0.032))
  brass.bar('#e5a843', clip, catchAt, 0.009, 0.004)
  brass.rock('#e5a843', ...catchAt.toArray(), 0.006, 0.008, 0.005, undefined, 1)
}
function ink(b: Brush, brass: Brush) {
  const x = 0.758,
    y = 0.357
  // Squared bottle with a removable stopper. Catch sky along one
  // lip and keep the reflection broken on the shoulder of the glass.
  const heights = [-0.073, -0.066, -0.049, 0.048, 0.069, 0.097, 0.115, 0.129]
  const widths = [0.124, 0.145, 0.15, 0.15, 0.143, 0.083, 0.076, 0.076]
  b.limb(
    '#14363d',
    heights.map((z) => P(x, y, z)),
    widths,
    8,
    0,
    0,
    0.132,
  )
  b.pole('#24505a', x, y, 0.127, 0.08, 0.021, 16, across)
  brass.pole('#c7964f', x, y, 0.142, 0.084, 0.015, 22, across)
  b.pole('#213042', x, y, 0.15, 0.071, 0.003, 24, across)
  b.pole('#0d1823', x, y, 0.153, 0.058, 0.004, 22, across)
  b.ring('#1a2e42', x, y, 0.152, 0.062, undefined, 26)
  for (let i = 0; i < 7; i++) {
    const p = (a: number) => P(x + 0.054 * cos(a), y + 0.054 * sin(a), 0.156)
    b.bar('#86b5b2', p((i + 4) * 0.13), p((i + 5) * 0.13), 0.0019, 0.0019, 6)
  }
  const stopper = P(0.982, 0.09, -0.022)
  b.pole('#926440', ...stopper.toArray(), 0.05, 0.102, 12, across)
  b.pole('#bf925a', 0.982, 0.09, 0.039, 0.063, 0.038, 12, across)
  brass.ring('#c28736', 0.982, 0.09, 0.034, 0.06)
  for (let i = 0; i < 9; i++) {
    const t = (i * TAU) / 9
    b.rock(
      rgb('#265061', 0.58 + 0.38 * cos(t)),
      0.877 + 0.041 * sin(t * 5) + 0.03 * cos(t * 3),
      -0.178 + 0.078 * cos(t),
      -0.073,
      0.007 + 0.003 * cos(t * 3),
      0.009,
      0.0013,
    )
  }
}

export function desk(light: PressLight, scene: T.Scene) {
  const b = new Brush(),
    brass = new Brush()
  for (let i = -6; i <= 6; i++) b.box(i % 2 ? '#633623' : '#6c3923', 0, i * 0.36, -0.088, 7, 0.359, 0.028)
  b.box('#38261c', 0, 0, -0.113, 8, 7, 0.044)
  b.box('#582f23', spine, 0, -0.063, 2 * w + 0.142, h + 0.081, 0.022)
  for (const i of [-1, 1]) {
    const x = spine + i * 0.382
    b.box('#243c35', x, 0, -0.065, w + 0.056, h + 0.098, 0.017)
    b.box('#427065', x, 0, -0.055, w + 0.044, h + 0.086, 0.007)
    b.box('#7c372b', spine + i * 0.022, 0, -0.058, 0.041, h + 0.096, 0.009)
    b.box('#c68e49', spine + i * 0.042, 0, -0.052, 0.0045, h + 0.081, 0.003)
    for (let j = 0; j < 10; j++) {
      const color = j % 3 === 0 ? '#ac8464' : j % 3 === 1 ? '#dcc08d' : '#ffe1ae'
      b.box(
        color,
        spine + i * (-spine + 0.0011 * sin(j * 3.7)),
        0.0017 * cos(j * 5),
        -0.0517 + 0.0006 * j,
        w + 0.004,
        h + 0.005,
        0.000605,
        [0, 0, 0.0029 * sin(j * 11)],
      )
    }
  }
  for (const y of fittings) {
    const wire = Array.from({ length: 27 }, (_, j) => {
      const angle = PI * (j / 18 - 0.214)
      return P(spine + cos(angle) * radius, y, sin(angle) * radius)
    })
    brass.limb(
      '#bd7c35',
      wire,
      wire.map(() => 0.0033),
      9,
      0,
      0,
      0,
    )
    for (const side of [-1, 1]) {
      const x = spine + side * radius
      b.bar('#6b322a', P(x, y, -0.024), P(x, y, -0.04), 0.003, 0.003, 8)
    }
  }
  // A ribbon caught under the right block. Its tail lies on the wood.
  const tail = (x: number, s: number) =>
    P(x + 0.018 * s, -0.364 - 0.161 * s, -0.05 - 0.023 * Math.min(1, 1.52 * s))
  for (const [a, d, color] of [
    [0.198, 0.238, '#a83226'],
    [0.203, 0.207, '#e59f54'],
  ] as const) {
    for (const t of [0, 0.5]) {
      const u = t ? 0.864 : 0.5
      const lift = color === '#a83226' ? 0 : 0.0007
      const strip = (x: number, z: number) => tail(x, z).add(P(0, 0, lift))
      b.face(strip(a, t), strip(d, t), strip(d, t ? 1 : 0.5), strip(a, u), color)
    }
  }
  pen(b, brass)
  ink(b, brass)
  b.end(light.paint('DESK'), scene, 'The writing desk')
  brass.end(light.paint('BRASS'), scene, 'Pen and binding')
}

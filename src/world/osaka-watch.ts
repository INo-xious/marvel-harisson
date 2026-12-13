import * as T from 'three'
import { Brush, P } from './mesh'
import { TAU, type Vec } from '../geo'

// The watch belongs to the letter, not to the accelerated valley clock.
// Coordinates are hundredths of the brass case radius. Positive Y is up.
const { sin, cos, PI } = Math
const gilt = '#e39c40',
  light = '#ffe09b',
  rim = '#79401d',
  edge = '#532417'
const dark = '#142d32',
  face = '#145056',
  cream = '#f9ebc1'
const flat: Vec = [PI / 2, 0, 0]

function casework(b: Brush) {
  const at = (a: number, r: number, z: number) => P(sin(a) * r, cos(a) * r, z)
  const rings: [number, number, string][] = [
    [88, 0, edge],
    [99, 4, rim],
    [100, 9, '#a55b29'],
    [99, 14, edge],
    [100, 18, gilt],
    [98, 22, light],
    [94, 23, gilt],
    [93, 22, rim],
    [91, 22, '#d39741'],
    [87, 21, light],
    [85, 17, rim],
    [83, 13, dark],
  ]
  for (let i = 0; i < 72; i++) {
    const a = (i * TAU) / 72,
      d = ((i + 1) * TAU) / 72
    for (let j = 1; j < rings.length; j++) {
      const [r, z, c] = rings[j - 1],
        [r1, z1] = rings[j]
      b.face(at(a, r, z), at(d, r, z), at(d, r1, z1), at(a, r1, z1), c)
    }
  }
  b.pole(dark, 0, 0, 12, 84, 3, 64, flat)
  b.pole(face, 0, 0, 13.4, 79, 1.1, 64, flat)
  b.pole(dark, 0, 0, 14.3, 74, 1.1, 64, flat)
  b.pole('#143d41', 0, 0, 14.9, 51, 1, 56, flat)
  for (let i = 0; i < 60; i++) {
    const a = (i * TAU) / 60
    const hour = i % 5 === 0,
      quarter = i % 15 === 0
    b.bar(hour ? light : '#edbc66', at(a, 78, 15), at(a, hour ? 69 : 74, 15), hour ? 3.35 : 1.38, 1.57)
    if (hour) {
      const v = at(a, 61, 16)
      if (i === 0) {
        b.bar(cream, P(-13, 67, 16), P(-3, 54, 16), 2.63, 1.8)
        b.bar(cream, P(-13, 54, 16), P(-3, 67, 16), 2.63, 1.8)
        for (const x of [3, 10]) b.box(cream, x, 60.5, 16, 3, 13.5, 1.8)
      } else if (quarter) {
        const x = at(a, 53, 16),
          y = at(a, 67, 16)
        b.face(x, at(a - 0.073, 61, 16), y, v.clone().setZ(20), gilt)
        b.face(y, at(a + 0.073, 61, 16), x, v.clone().setZ(20), light)
      } else b.pole(cream, v.x, v.y, 16, 2.33, 2.86, 9, flat)
    }
  }
  // Concentric arcs like the engraved lines on an enamel face.
  for (let i = 0; i < 64; i++) {
    b.bar('#c2934a', at((i * TAU) / 64, 50, 16), at(((i + 1) * TAU) / 64, 50, 16), 1.22, 1.26)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      r = i % 2 === 0 ? 44 : 26
    const x = at(a, r, 16),
      centre = at(a, 0, 16)
    b.face(x, at(a - 0.61, 9, 16), centre, null, '#348088')
    b.face(centre, at(a + 0.61, 9, 16), x, null, face)
  }
  b.pole(gilt, 0, 0, 24, 8, 14, 14, flat)
  b.pole('#ad4024', 0, 0, 31.5, 5, 2, 12, flat)
  b.pole(light, 0, 0, 33, 2.4, 1.3, 10, flat)
  // Hinged loop and knurled crown.
  b.pole(rim, 0, 102, 9, 10, 14, 12)
  b.pole(gilt, 0, 110, 9, 14, 9, 12)
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16
    b.pole(light, cos(a) * 14, 110, 9 + sin(a) * 14, 1.32, 8, 5)
  }
  b.pole(rim, 0, 115, 9, 10, 2.3, 12)
  b.ring(gilt, 0, 124, 8, 22)
}

// Two interlocking orientations on a cubic curve ending at the bow.
function fob(b: Brush) {
  const curve = new T.CubicBezierCurve3(P(72, 122, 9), P(213, 173, 8), P(197, -129, 6), P(438, 22, 4))
  const axis = P(0, 0, 1),
    q = new T.Quaternion()
  const n = Math.round(curve.getLength() / 16.15)
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      centre = curve.getPointAt(t)
    const along = curve.getTangentAt(t)
    const normal = P().crossVectors(axis, along)
    const turn = (i % 2 === 0 ? 0.14 : 1.26) + 0.17 * sin(i * 0.78)
    q.setFromAxisAngle(along, turn)
    normal.applyQuaternion(q)
    // Raise alternate the long sides so every other link lies just above the paper.
    centre.z += Math.abs(normal.z) * 3.46
    const path: T.Vector3[] = []
    for (let j = 0; j <= 12; j++) {
      const a = (j * TAU) / 12
      path.push(
        centre
          .clone()
          .addScaledVector(along, cos(a) * 10.9)
          .addScaledVector(normal, sin(a) * 6.62),
      )
    }
    b.limb(
      i % 2 ? gilt : light,
      path,
      path.map(() => 2.49),
      6,
      0,
      0,
      0,
    )
  }
  const tip = curve.v3
  b.ring(rim, tip.x + 7, tip.y + 4, tip.z, 18.6)
  b.ring(gilt, tip.x + 7, tip.y + 4, tip.z + 2.6, 18.2)
  b.rock(light, tip.x + 17, tip.y + 21, 5, 4.7, 4.6, 3.4, undefined, 0)
}

export function watch(parent: T.Group, material: T.ShaderMaterial, x: number, y: number, r: number) {
  const b = new Brush()
  const group = new T.Group()
  group.name = 'Time in Osaka'
  group.scale.setScalar(r * 0.01)
  group.position.set(x, y, 16)
  parent.add(group)
  const dial = new T.Group()
  dial.rotation.z = -0.509
  group.add(dial)
  casework(b)
  b.end(material, dial, 'Enamel and brass', false)
  fob(b)
  b.end(material, group, 'Fine chain', false)
  const hand = (name: string, z: number, len: number, w: number, col: string) => {
    const a = P(0, -14, 0),
      tip = P(0, len, 0),
      m = P(0, 9, 2)
    for (const s of [-1, 1]) {
      b.face(a, P(w * s, 9, 0), tip, m, s > 0 ? col : light)
    }
    b.pole(col, 0, -11, 0, 1.19 * w, 1.85, 8, flat)
    const mesh = b.end(material, group, name, false)!
    mesh.position.z = z
    return mesh
  }
  const hour = hand('Hour', 20, 43, 6.85, gilt)
  const minute = hand('Minute', 23, 62, 4.17, cream)
  b.box('#f26839', 0, 25, 0, 2, 94, 1.9)
  b.pole('#f26839', 0, -16, 0, 4, 2.3, 10, flat)
  const second = b.end(material, group, 'Seconds', false)!
  second.position.z = 27
  const set = (now: number, still: boolean) => {
    const seconds = (now / 1000) % 60
    const mins = (now / 60000 + 540) % 720
    const value = still ? Math.floor(mins) : mins
    hour.rotation.z = (-value * TAU) / 720 + dial.rotation.z
    minute.rotation.z = (-(value % 60) * TAU) / 60 + dial.rotation.z
    second.rotation.z =
      (-(Math.floor(seconds) + Math.min(1, (seconds % 1) * 6) ** 0.48) * TAU) / 60 + dial.rotation.z
    second.visible = !still
  }
  set(Date.now(), false)
  return set
}

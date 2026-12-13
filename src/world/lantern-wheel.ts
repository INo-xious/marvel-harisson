import * as T from 'three'
import { TAU, random } from '../geo'
import { Brush, P, rgb, type Paint } from './mesh'
import type { Painter } from './shade'
import type { Tree } from './grove'
import { eave } from './guide-light'

const { sin, cos, PI } = Math
const soot = '#391f19',
  copper = '#ae6230',
  gold = '#f7c174',
  patina = '#347064',
  pine = '#244b45',
  iron = '#222e2e'
const scale = 0.78
const polar = (a: number, r: number, y: number) => P(r * sin(a), y, r * cos(a))

// Limestone, joint shadows and a narrow vine growing back up the mortar.
export function pedestal(
  b: Brush,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw: number,
  c: string,
  tier: number,
) {
  const { range: u, pick } = random(5114 + tier + (x > 1 ? 17 : 0))
  const at = (a: number, v: number, d: number) =>
    P(x + a * cos(yaw) + d * sin(yaw), y + v, z + d * cos(yaw) - a * sin(yaw))
  const width = w * 0.5
  const corners: T.Vector3[] = []
  for (let i = 0; i < 4; i++) {
    for (const f of [u(-0.884, -0.705), u(-0.39, 0.39), u(0.673, 0.914)]) {
      const r = u(0.969, 1.02)
      const X = [f, r, -f, -r][i] * width,
        Z = [r, -f, -r, f][i] * width
      corners.push(at(X, u(-0.006, 0.006), Z))
    }
  }
  const bands = [
    [-0.003, 0.859],
    [h * 0.14, 1],
    [h * 0.864, 0.987],
    [h + 0.002, 0.884],
  ]
  const color = rgb(c).lerp(rgb('#86867f'), tier < 5 ? 0.57 : 0.22)
  const q = (i: number, k: number) => {
    const p = corners[i % 12],
      [H, r] = bands[k]
    return P(x + (p.x - x) * r, p.y + H, z + (p.z - z) * r)
  }
  for (let i = 0; i < 12; i++) {
    const base = rgb(color, u(0.89, 1.11))
    for (let k = 0; k < 3; k++) {
      b.face(
        q(i, k),
        q(i + 1, k),
        q(i + 1, k + 1),
        q(i, k + 1),
        rgb(base, [0.39, 0.93, 1.04][k]),
        rgb(base, [0.78, 0.86, 1.18][k]),
      )
    }
    b.face(q(i, 3), q(i + 1, 3), at(0, h, 0), null, rgb(base, 1.1))
    b.face(q(i + 1, 0), q(i, 0), at(0, 0, 0), null, rgb(base, 0.5))
  }
  if (tier !== 5) return
  const side = x > 1 ? 1 : -1
  // The root catches on a chipped corner of the coping.
  const sprig = (t: number) =>
    at(
      side * (width * 0.6 + 0.027 * cos(t * 8.6)),
      0.07 - 0.529 * t,
      width - 0.044 + 0.055 * sin(PI * t * 1.9),
    )
  const points = [at(side * 0.14, 0.094, width * 0.61)]
  for (let i = 0; i <= 14; i++) points.push(sprig(i / 14))
  b.limb(
    '#4a5831',
    points,
    points.map((p, i) => 0.0071 - i * 0.00034),
    5,
    0,
    0,
    0,
  )
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.25) / 14,
      p = sprig(t),
      s = i % 2 ? 1 : -1,
      k = u(0.042, 0.069) * (1 - t * 0.32)
    const head = p.clone().add(P(k * s * 0.64, -0.031, k * 0.38))
    const tip = head.clone().add(P(k * s * 0.66, -0.047, k * 0.44))
    const c = pick(['#617443', '#8e9b52', '#8d9342', '#687b49'])
    for (const d of [-1, 1]) {
      const a = p.clone().add(P(0.012 * s + d * k * 0.65, k * d * s * 0.55, k * 0.35))
      const v = head.clone().add(P(d * 0.63 * k, d * s * k * 0.7, k * 0.28))
      const hue = rgb(c, d > 0 ? 0.84 : 1.21)
      b.face(p, a, v, head, hue)
      b.face(head, v, tip, null, hue)
    }
  }
  for (let i = 0; i < 14; i++) {
    const p = at(side * u(0.117, width * 0.86), 0.089, u(0.064, width * 0.91))
    b.rock(
      pick(['#57633a', '#7b8443', '#9d9e54']),
      p.x,
      p.y,
      p.z,
      u(0.015, 0.063),
      u(0.011, 0.035),
      u(0.015, 0.048),
    )
  }
}

// A travelling screen fitted between the shade and the four upright stays.
// The silhouettes run along a pair of thin rails, turned by the warm air.
function wheel(fish: boolean) {
  const b = new Brush()
  const radius = 0.217
  const hoop = (y: number, h: number) => {
    for (let j = 0; j < 36; j++) {
      const a = (j * TAU) / 36,
        c = ((j + 1) * TAU) / 36
      const v = (angle: number, H: number, r = 0.222) => polar(angle, r, H)
      b.face(v(a, y), v(c, y), v(c, y + h), v(a, y + h), copper, gold)
      b.face(v(a, y + h), v(c, y + h), v(c, y + h, 0.209), v(a, y + h, 0.209), soot)
      b.face(v(a, y), v(c, y), v(c, y, 0.209), v(a, y, 0.209), soot)
    }
  }
  hoop(-0.153, 0.014)
  hoop(0.201, 0.015)
  b.pole(copper, 0, 0.224, 0, 0.034, 0.046, 9)
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9
    b.face(
      polar(a, 0.023, 0.202),
      polar(a, 0.22, 0.202),
      polar(a + 0.34, 0.22, 0.215),
      polar(a + 0.44, 0.024, 0.215),
      copper,
      soot,
    )
  }
  const at = (a: number, x: number, y: number, z = 0) => polar(a + x / radius, radius + z, y)
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3
    const v = (x: number, y: number, z = 0) => at(a, x, y, z)
    // Facet each half to the radius of the drum, with a raised centre seam.
    const press = (origin: [number, number], edge: [number, number][], face: Paint = soot) => {
      const middle = v(...origin, 0.008)
      for (let j = 0; j < edge.length; j++) {
        const start = v(...edge[j]),
          end = v(...edge[(j + 1) % edge.length])
        b.face(middle, start, end, null, face)
      }
    }
    if (fish) {
      press(
        [0.02, 0.014],
        [
          [0.135, 0.041],
          [0.113, 0.066],
          [0.047, 0.077],
          [-0.028, 0.046],
          [-0.089, -0.006],
          [-0.08, -0.024],
          [-0.016, -0.035],
          [0.05, -0.028],
          [0.118, 0.01],
        ],
      )
      press(
        [-0.095, -0.016],
        [
          [-0.072, 0.002],
          [-0.114, 0.024],
          [-0.149, 0.024],
          [-0.127, -0.016],
          [-0.135, -0.081],
          [-0.1, -0.058],
          [-0.071, -0.024],
        ],
      )
      press(
        [0.013, 0.061],
        [
          [0.06, 0.069],
          [0.014, 0.102],
          [-0.022, 0.096],
          [-0.011, 0.045],
        ],
        copper,
      )
      press(
        [0.018, -0.027],
        [
          [0.043, -0.014],
          [-0.017, -0.024],
          [-0.033, -0.071],
          [0.018, -0.054],
        ],
        copper,
      )
      const eye = v(0.083, 0.038, 0.01)
      b.rock(gold, eye.x, eye.y, eye.z, 0.011)
    } else {
      for (const s of [-1, 1]) {
        press(
          [s * 0.054, 0.059],
          [
            [0.007 * s, 0.031],
            [0.067 * s, 0.113],
            [0.128 * s, 0.131],
            [0.102 * s, 0.048],
            [0.073 * s, 0.006],
            [0.006 * s, -0.001],
          ],
        )
        press(
          [s * 0.042, -0.027],
          [
            [s * 0.004, 0.008],
            [s * 0.069, 0.004],
            [s * 0.088, -0.034],
            [s * 0.062, -0.073],
            [s * 0.01, -0.034],
          ],
        )
        press(
          [s * 0.071, -0.076],
          [
            [s * 0.055, -0.064],
            [s * 0.075, -0.041],
            [s * 0.109, -0.104],
            [s * 0.088, -0.098],
          ],
        )
        const eye = v(s * 0.064, 0.063, 0.01)
        b.rock(gold, eye.x, eye.y, eye.z, 0.013)
        b.bar(copper, v(0, 0.025), v(s * 0.025, 0.083), 0.005)
      }
      b.bar(soot, v(0, -0.055), v(0, 0.051), 0.019)
    }
    b.bar(soot, v(0, -0.146), v(0, 0.207), 0.005)
    const star = (x: number, y: number, r: number) => {
      for (let j = 0; j < 8; j++) {
        const tip = (k: number) =>
          v(
            x + cos((k * PI) / 4) * r * (k % 2 ? 0.29 : 0.77),
            y + sin((k * PI) / 4) * r * (k % 2 ? 0.29 : 1.09),
          )
        b.face(v(x, y, 0.007), tip(j), tip(j + 1), null, soot)
      }
    }
    const x = (radius * PI) / 3
    b.bar(soot, v(x, -0.146), v(x, 0.205), 0.004)
    star(x, -0.057, 0.049)
    star(x, 0.079, 0.024)
  }
  return b
}

export class LampWheels {
  perch?: T.Vector3
  wheels: T.Group[] = []
  private spindles: { from: T.Vector3; to: T.Vector3; at: number; extra: number; velocity: number }[] = []
  private sight = new T.Raycaster()
  private aim = new T.Vector2()
  private point = P()
  add(p: Painter, cage: Brush, shade: Brush, parent: T.Group, x: number, y: number, z: number) {
    const index = this.wheels.length
    const k = scale
    const body = new T.Group()
    body.position.set(x, y, z)
    body.scale.setScalar(k)
    const origin = P(x, y, z)
    const post = (a: number, r: number, h: number) => polar(a, r * k, h * k).add(origin)
    const rail = (c: Paint, y0: number, r0: number, y1: number, r1 = r0, n = 12) => {
      cage.limb(c, [post(0, 0, y0), post(0, 0, y1)], [r0 * k, r1 * k], n, 0, 0, 0)
    }
    rail(pine, -0.39, 0.171, -0.289, 0.149)
    rail(copper, -0.343, 0.187, -0.311, 0.168)
    rail(iron, -0.298, 0.146, -0.213, 0.301)
    rail(copper, -0.229, 0.295, -0.196, 0.283)
    rail(gold, -0.205, 0.291, -0.186, 0.292)
    rail(pine, -0.191, 0.278, -0.162, 0.264)
    // Keep the paper just inside the revolving silhouettes.
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        b = ((i + 1) * TAU) / 24
      shade.face(
        post(a, 0.185, -0.176),
        post(b, 0.185, -0.176),
        post(b, 0.185, 0.193),
        post(a, 0.185, 0.193),
        '#ffbd50',
        undefined,
        undefined,
        [i / 24, 0, (i + 1) / 24, 1],
      )
    }
    rail(copper, 0.223, 0.271, 0.233, 0.29)
    rail(iron, 0.223, 0.308, 0.255, 0.369)
    rail(gold, 0.249, 0.377, 0.267, 0.364)
    rail(patina, 0.266, 0.37, 0.329, 0.213)
    rail(pine, 0.328, 0.212, 0.42, 0.138)
    rail(copper, 0.413, 0.151, 0.432, 0.147)
    rail(iron, 0.43, 0.123, 0.494, 0.105)
    rail(patina, 0.488, 0.154, 0.558, 0.041)
    rail(copper, 0.546, 0.052, 0.58, 0.052)
    cage.ring(gold, x, y + 0.649 * k, z, 0.083 * k, [0, index ? -0.76 : 0.25, 0], 12)
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + (index === 1 ? 0 : PI / 3)
      const pos = (r: number, h: number) => post(a, r, h)
      cage.bar(iron, pos(0.26, -0.203), pos(0.26, 0.234), 0.013 * k, 0.013 * k, 6)
      for (const h of [-0.155, 0.171]) {
        cage.bar(copper, pos(0.26, h - 0.035), pos(0.26, h + 0.035), 0.023 * k, 0.023 * k, 6)
        const pin = pos(0.276, h)
        cage.rock(gold, pin.x, pin.y, pin.z, 0.016 * k)
      }
      cage.bar(gold, pos(0.367, 0.271), pos(0.211, 0.335), 0.012 * k)
      cage.bar(copper, pos(0.211, 0.335), pos(0.135, 0.42), 0.013 * k)
      cage.bar(gold, pos(0.122, 0.43), pos(0.117, 0.494), 0.016 * k)
      cage.bar(copper, pos(0.241, -0.251), pos(0.171, -0.29), 0.013 * k)
    }
    if (!index) this.perch = eave(cage, origin)
    const rotor = new T.Group()
    body.add(rotor)
    wheel(index === 1).end(p.ink('PIERCED'), rotor, index ? 'River fish' : 'Silk moths', false)
    this.wheels.push(rotor)
    this.spindles.push({ from: P(x, y - 0.078, z), to: P(x, y + 0.293, z), at: 0, extra: 0, velocity: 0 })
    body.name = 'Turning light ' + (index + 1)
    parent.add(body)
  }
  // Use the whole lantern, including the finial. In the opening composition
  // a far lamp still has room for a thumb, even on a short phone.
  pick(
    camera: T.PerspectiveCamera,
    forest: boolean,
    trees: Tree[],
    x?: number,
    y?: number,
    nearGuide = false,
  ) {
    const pointed = x !== undefined && y !== undefined
    if (pointed)
      this.sight.setFromCamera(this.aim.set((x * 2) / innerWidth - 1, 1 - (y * 2) / innerHeight), camera)
    const eye = camera.position
    let nearest = forest ? 11 : 4.15,
      found: string | undefined
    for (let i = 0; i < this.wheels.length; i++) {
      const centre = this.wheels[i].parent!.position
      const d = centre.distanceTo(eye)
      if (d > nearest) continue
      const q = this.point.copy(centre).project(camera)
      if (Math.abs(q.z) > 1) continue
      if (pointed) {
        const small = Math.hypot((q.x + 1) * innerWidth * 0.5 - x, (1 - q.y) * innerHeight * 0.5 - y) < 23
        const { from, to } = this.spindles[i]
        // If two touch targets overlap, keep only the brass and the
        // glass for this one. A fingertip beside it can reach the guide.
        const shared = nearGuide && i === 0
        const r = shared ? 0.284 : 0.31
        if ((shared || !small) && this.sight.ray.distanceSqToSegment(from, to) > r * r) continue
      } else if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue
      // From behind the willow on foot, don't reach through the trunk.
      const dx = centre.x - eye.x,
        dz = centre.z - eye.z
      if (
        trees.some((t) => {
          const a = t.x - eye.x,
            b = t.z - eye.z,
            u = (a * dx + b * dz) / (dx * dx + dz * dz)
          return u > 0 && u < 1 && (a - u * dx) ** 2 + (b - u * dz) ** 2 < t.r * t.r
        })
      )
        continue
      nearest = d
      found = 'chime-' + (5 + i)
    }
    return found
  }
  // An impulse adds speed to a moving wheel without resetting its angle.
  wind(i: number, t: number) {
    const q = this.spindles[i]
    if (!q) return
    const remain = Math.exp(-Math.max(0, t - q.at) / 0.79)
    q.extra = (q.extra + q.velocity * 0.79 * (1 - remain)) % TAU
    q.velocity = Math.min(5.35, q.velocity * remain + 2.65)
    q.at = t
  }
  step(t: number, still: boolean) {
    this.wheels.forEach((m, i) => {
      const q = this.spindles[i]
      const twist = q.extra + q.velocity * 0.79 * (1 - Math.exp(-Math.max(0, t - q.at) / 0.79))
      const angle = 0.398 * t + 0.071 * sin(t * 1.52 + i) + 0.019 * sin(t * 2.68) + twist
      m.rotation.y = still ? (i ? -0.61 : 0.25) : i ? -0.124 - angle : angle - 0.26
    })
  }
}

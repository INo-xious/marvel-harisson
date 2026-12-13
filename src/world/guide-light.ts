import * as T from 'three'
import { clamp, smooth } from '../geo'
import { Brush, P } from './mesh'
const { sin, cos, PI } = Math

// A fluted brass leaf caught in the folded margin of the lamp.
// The six feet meet the flat band on either side of the midrib.
const bearing = 1.475
const brass = '#df9848',
  gold = '#ffcb82',
  umber = '#7e432a'
export const guideSize = 0.000735
export function eave(cage: Brush, hub: T.Vector3) {
  const distance = 0.461
  const at = (x: number, y: number, z: number) =>
    P(
      hub.x + x * cos(bearing) + (distance + z) * sin(bearing),
      hub.y + 0.338 + y,
      hub.z - x * sin(bearing) + (distance + z) * cos(bearing),
    )
  const nodes = [
    [-0.111, -0.026, 0.004],
    [-0.074, -0.014, 0.013],
    [-0.039, 0, 0.033],
    [-0.025, 0, 0.041],
    [0.01, 0, 0.038],
    [0.036, 0, 0.031],
    [0.065, -0.009, 0.02],
    [0.091, -0.017, 0.001],
  ]
  for (const s of [-1, 1]) {
    const point = (i: number, j: number) => {
      const [z, y, w] = nodes[i],
        lip = j === 2
      return at(s * w * [0, 0.56, 1][j], y - (lip ? 0.23 * w : 0), z)
    }
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < nodes.length - 1; i++) {
        const a = point(i, j),
          b = point(i + 1, j),
          c = point(i + 1, j + 1),
          d = point(i, j + 1)
        cage.face(a, b, c, d, s * (1 - 2 * j) > 0 ? brass : gold)
        if (j === 1) cage.bar(umber, c, d, 0.0014, 0.0014, 5)
      }
    }
    for (let i = 1; i < 5; i++) {
      const [z, y] = nodes[i]
      cage.bar(umber, at(0, y - 0.003, z), point(i + 1, 2), 0.0011, 0.00061, 4)
    }
  }
  cage.limb(
    brass,
    nodes.map(([z, y]) => at(0, y, z)),
    [0.007, 0.007, 0.004, 0.003, 0.002, 0.002, 0.001, 0.0006],
    6,
    0,
    0,
    0,
  )
  // The tip of a scrolled bracket lifts it clear of the lamps beyond.
  const curve = [
    [-0.225, -0.149],
    [-0.176, -0.134],
    [-0.151, -0.112],
    [-0.138, -0.07],
    [-0.119, -0.039],
    [-0.094, -0.021],
    [-0.064, -0.013],
    [-0.012, -0.005],
  ]
  cage.limb(
    umber,
    curve.map(([z, y]) => at(0, y, z)),
    [0.014, 0.014, 0.012, 0.01, 0.008, 0.006, 0.005, 0.003],
    7,
    0,
    0,
    0,
  )
  cage.limb(
    gold,
    curve.slice(0, 7).map(([z, y], i) => at(0.012 - i * 0.00143, y, z)),
    [0.004, 0.004, 0.003, 0.003, 0.002, 0.002, 0.001],
    5,
    0,
    0,
    0,
  )
  const curl = [at(0, -0.108, -0.154)]
  for (let i = 0; i <= 13; i++) {
    const a = i * 0.383 - 1.32,
      r = 0.046 - 0.0023 * i
    curl.push(at(0, -0.067 + sin(a) * r, -0.198 + cos(a) * r))
  }
  cage.limb(
    brass,
    curl,
    curl.map((_, i) => 0.008 - 0.0003 * i),
    6,
    0,
    0,
    0,
  )
  const end = curl[curl.length - 1]
  cage.rock(gold, end.x, end.y, end.z, 0.009)
  return at(0, 31.878 * guideSize, 0)
}

const following = -1 / 1.05
// The guide comes down in one arc. A second tap can send it back at
// any point. Releasing it by the clock leaves the lantern turned on.
export class ToTheLight {
  private seat?: T.Vector3
  private since = 0
  private from = 0
  private approaching = false
  private rate = 0
  private rest = false
  // When the visitor sets off, the guide has a little under two seconds
  // to get ahead. Let the legs push off before the lens reaches the lamp.
  lead(t: number, still: boolean) {
    if (!this.seat || this.rate === following) return
    this.invite(t, still)
    this.rate = following
  }
  private progress(t: number) {
    const dt = t - this.since
    if (this.rest) return +this.approaching
    if (this.approaching && dt > 8.24) return clamp(1 - (dt - 8.24) / 2.64)
    return clamp(this.from + this.rate * dt)
  }
  invite(t: number, still: boolean, seat?: T.Vector3) {
    if (!seat && !this.seat) return
    const part = this.seat ? this.progress(t) : 0
    if (seat) this.seat = seat
    this.approaching = !!seat
    this.rest = still
    this.from = part
    this.rate = seat ? 1 / 3.48 : -1 / 2.38
    this.since = t + (seat && part === 0 ? 0.19 : 0)
  }
  landed = 0
  reach = 0
  near = 0
  private pitch = new T.Euler(0, 0, 0, 'YXZ')
  private q = new T.Quaternion()
  pose(m: T.Group, t: number, eye: T.Vector3, still: boolean) {
    const seat = this.seat
    this.landed = this.near = this.reach = 0
    if (!seat) return
    // Also release on a walk past the lantern. Keeping this on the
    // animation clock prevents sudden changes at the edge of its range.
    if (eye.z < 14.85 || Math.abs(eye.x - seat.x) > 4.8) this.lead(t, still)
    if (still !== this.rest) {
      this.rest = still
      this.from = +this.approaching
      this.since = t
    }
    const p = this.progress(t)
    if (p <= 0) {
      if (!this.approaching || t > this.since + 8) this.seat = undefined
      return
    }
    const u = smooth(0.022, 0.98, p)
    if (!u) return
    this.near = smooth(0.18, 0.8, u)
    this.reach = smooth(0.6, 0.936, u)
    const idle = still ? 0 : t
    const a = 1 - u,
      b = a * a * a,
      c = 3 * a * a * u,
      d = 3 * a * u * u
    const point = m.position
    const far = smooth(16.52, 19.9, eye.z)
    const curl = sin(PI * u)
    // On a tall screen the first bend swings the lamp out to the left.
    // Carry the guide farther east before it returns to the path.
    const east =
      (1.12 + 0.48 * smooth(0.36, 0.71, u)) *
      smooth(1.42, 2.46, innerHeight / innerWidth) *
      (1 - smooth(18.24, 20.64, eye.z))
    point.set(
      seat.x +
        b * (point.x - seat.x) +
        c * (0.833 + 0.313 * far + 0.082 * sin(idle * 1.81) + east) +
        d * 0.298,
      seat.y + b * (point.y - seat.y) + c * (-0.24 + 0.095 * cos(1.77 * idle)) + d * 0.346,
      seat.z + b * (point.z - seat.z) + c * (-0.931 + far * 2.1) + d * (-0.121 + 0.19 * far),
    )
    // Bank into the curl, flare, then level the body before the feet touch.
    const land = smooth(0.67, 0.986, u)
    this.landed = land
    this.pitch.set(
      0.39 * curl * (1 - land),
      bearing + 0.55 * curl * (1 - land),
      -0.481 * curl * (1 - land),
      'YXZ',
    )
    m.quaternion.slerp(this.q.setFromEuler(this.pitch), smooth(0.027, 0.725, u))
  }
}

import * as T from 'three'
import { mix, smooth } from '../geo'
import { Brush, P, rgb } from './mesh'
import type { Painter } from './shade'

const { cos, sin, PI } = Math
const lean = Math.atan2(20, 32)

// The two edges in lettering/wordmark.svg. The middle strip is the rib.
// Keep the left and right curves asymmetric as the blade curls.
function blade() {
  const root = P(-10, -16, 0),
    tip = P(10, 16, 0)
  const l = new T.CubicBezierCurve3(root, P(-12, -6, 0), P(-9, 6, 0), tip)
  const r = new T.CubicBezierCurve3(root, P(5, -17, 0), P(24, -3, 0), tip)
  const at = (v: number, u: number, lift = 0) => {
    const q = l.getPoint(v).lerp(r.getPoint(v), u)
    const crease = sin(v * PI)
    return P(
      q.x * cos(lean) - q.y * sin(lean),
      q.y * cos(lean) + q.x * sin(lean),
      crease * (2.11 - 4.3 * Math.abs(u - 0.5) + 0.9 * v * v) + lift,
    )
  }
  const b = new Brush()
  const cols = [0, 0.1, 0.33, 0.482, 0.518, 0.68, 0.9, 1]
  const tint = ['#df7a22', '#ffa043', '#c96721', '#ffe59b', '#f89535', '#ffac48', '#ffce61']
  for (let j = 1; j <= 18; j++) {
    const a = (j - 1) / 18,
      d = j / 18
    for (let i = 0; i < tint.length; i++) {
      const x = cols[i],
        y = cols[i + 1]
      const paint = rgb(tint[i], 1.04 + 0.24 * a)
      if (j === 1) b.face(at(a, x), at(d, y), at(d, x), null, paint)
      else b.face(at(a, x), at(a, y), at(d, y), j === 18 ? null : at(d, x), paint)
    }
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++) {
      const v = 0.136 + j * 0.166 + (s > 0 ? 0.063 : 0)
      const vein = (n: number, k: number) => at(v + n * 0.17 + 0.031 * n * n + k, 0.5 + n * s * 0.47, 0.052)
      for (let n = 0; n < 6; n++)
        b.face(
          vein(n / 6, 0),
          vein((n + 1) / 6, 0),
          vein((n + 1) / 6, 0.014),
          vein(n / 6, 0.014),
          rgb('#ffdc78', 1.23),
        )
    }
  const contour = []
  for (let i = 0; i <= 18; i++) contour.push(at(i / 18, 0))
  for (let i = 17; i >= 0; i--) contour.push(at(i / 18, 1))
  return { b, contour }
}

export class FirstLeaf {
  readonly mesh: T.Mesh
  private contour: T.Vector3[]
  private frame = new T.Matrix4()
  private edge = P()
  readonly handoff = 0.032
  readonly end = 0.72
  pos = 0
  private ox = 0
  private oy = 0
  private length = 0
  private offsetX = 0
  private offsetY = 0
  constructor(p: Painter) {
    const { b, contour } = blade()
    this.contour = contour
    this.mesh = b.end(p.ink('SILK'), p.scene, 'Gold over the i', false)!
    this.mesh.visible = false
  }
  // Let this piece of the scene pass in front of the dark margin behind
  // the menu. The outline follows the projection of the real folded blade.
  opening(camera: T.PerspectiveCamera, title = false) {
    const mat = this.frame.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    mat.multiply(this.mesh.matrixWorld)
    const left = title ? this.offsetX : 0,
      top = title ? this.offsetY : 0
    let path = `path(evenodd,'M-80 -80 H${innerWidth + 80} V${innerHeight + 80} H-80 Z M`
    for (const v of this.contour) {
      const q = this.edge.copy(v).applyMatrix4(mat)
      path +=
        ((1 + q.x) * 0.5 * innerWidth - left).toFixed(2) +
        ' ' +
        ((1 - q.y) * 0.5 * innerHeight - top).toFixed(2) +
        ' '
    }
    return path + "Z')"
  }
  pickUp(r: DOMRect) {
    this.offsetX = r.left
    this.offsetY = r.top
    this.ox = (r.left + (r.width * 204) / 534) / innerWidth
    this.oy = (r.top + (r.height * 40) / 311) / innerHeight
    this.length = r.width / 534
  }
  step(camera: T.PerspectiveCamera, still: boolean) {
    const p = this.pos
    const m = this.mesh
    m.visible = !still && p > 0 && p < this.end && this.length > 0
    if (!m.visible) return
    const a = camera.aspect,
      h = innerHeight
    const short = 1 - smooth(332, 390, h)
    const t = Math.max(0, (p - this.handoff) / (this.end - this.handoff)),
      into = smooth(0.052 + 0.089 * short, 0.3, t),
      down = smooth(0.27, 0.66, t)
    // Slip vertically through the notch in the lettering before turning.
    // A loose leaf is caught in still air at the top of its fall.
    const rise = smooth(0, 0.154, t)
    const headroom = Math.max(0.092, (59 + 4 * smooth(500, 640, h)) / h)
    const lift = Math.max(0.005, Math.min(0.12, this.oy - headroom, 0.041 + (57 * this.length) / h))
    const fall = Math.max(t - 0.32, 0)
    const near = smooth(0.63 - 0.023 * short, 0.94 - 0.018 * short, t)
    const half = Math.tan((camera.fov * PI) / 360)
    const depth = 2.04 + 0.14 * sin(PI * t) - 1.48 * t * t
    const x = mix(this.ox + Math.min(0.098, 0.15 / a) * into, 0.193, down) - 0.363 * near * near
    const y = mix(this.oy - lift * rise, Math.max(0.147, 65 / h), smooth(0.37, 0.6, t)) + 2.14 * fall ** 1.84
    m.position.set((x * 2 - 1) * a * half * depth, (1 - y * 2) * half * depth, -depth)
    m.position.applyQuaternion(camera.quaternion).add(camera.position)
    const scale =
      2 * half * 2.04 * mix(this.length / h, Math.min(0.00129, 0.00189 * a), smooth(0.095, 0.51, t))
    m.scale.setScalar(scale)
    const turn = sin(PI * t * 3.36)
    m.rotation.set(
      0.68 * turn + 0.32 * t,
      2 * PI * (t - 0.1 * sin(2 * PI * t)) + 0.505 * turn,
      -lean - 0.66 * sin(t * PI * 4.6) - 0.71 * down,
      'ZXY',
    )
    m.quaternion.premultiply(camera.quaternion)
  }
}

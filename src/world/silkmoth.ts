import { portraitFrame } from './framing'
import { ToTheLight, guideSize } from './guide-light'
import * as T from 'three'
import { mix, smooth, TAU } from '../geo'
import { Brush, P, rgb, type Paint } from './mesh'
import type { Painter } from './shade'

const { PI, sin, cos, abs } = Math
const dark = '#572e20',
  oak = '#b65a1b',
  straw = '#e68d28',
  ivory = '#fff2ae'
const cream = rgb('#fff9db', 1.54),
  citron = rgb('#f5df47', 1.17)
const up = P(0, 1, 0)

// Millimetres, head toward -Z. The two halves turn about the thorax.
// A shallow dish along each vein gives the silk a changing sheen.
function plates(fore: boolean) {
  const b = new Brush()
  const outline = fore
    ? [
        [0, -11],
        [8, -28],
        [40, -54],
        [86, -89],
        [137, -115],
        [180, -124],
        [213, -121],
        [218, -110],
        [213, -95],
        [215, -82],
        [207, -65],
        [206, -51],
        [193, -34],
        [190, -20],
        [164, -4],
        [152, 11],
        [119, 22],
        [79, 24],
        [45, 20],
        [19, 19],
        [0, 12],
      ]
    : [
        [0, -8],
        [49, -7],
        [95, -5],
        [135, -6],
        [158, 3],
        [167, 16],
        [162, 34],
        [164, 43],
        [154, 56],
        [153, 67],
        [144, 80],
        [140, 99],
        [119, 114],
        [99, 123],
        [73, 136],
        [50, 130],
        [35, 119],
        [23, 104],
        [9, 76],
        [0, 19],
      ]
  const point = (x: number, z: number, h = 0) => {
    const y =
      (fore ? 8 : 0) +
      0.035 * x +
      0.00037 * x * x -
      0.00043 * z * z +
      3 * sin(0.028 * x) -
      1.6 * cos(0.078 * z)
    return P(x, y + h, z)
  }
  const surface = (j: number, u: number, d = 0) => point(outline[j][0] * u, outline[j][1] * u, d)
  for (let j = 1; j < outline.length; j++) {
    const leading = fore && j < 7
    const change = 0.96 + 0.08 * sin(1.76 * j)
    const band = (a: number, c: number, paint: Paint, end: Paint) => {
      const p = surface(j - 1, a),
        q = surface(j, a),
        r = surface(j, c),
        s = surface(j - 1, c)
      b.face(p, q, r, s, paint, end, P().subVectors(s, p).cross(P().subVectors(r, p)).normalize())
    }
    const v = 0.74 + 0.035 * cos(j * 2.55)
    band(0, 0.27, '#bc491d', rgb(straw, change))
    band(0.27, v, rgb(ivory, 0.91), rgb(fore ? cream : citron, change))
    band(v, v + 0.033, '#db711b', '#ffb838')
    band(v + 0.033, 0.891, ivory, fore ? '#ffe673' : '#ffcd5e')
    band(0.891, 0.947, '#ef993b', leading ? oak : '#fff4a1')
    band(0.947, 1, leading ? dark : oak, j % 2 ? '#cb5931' : '#dc7d26')
    if (j > 2 && j < outline.length - 1 && j % 2 === 0) {
      const v = surface(j, 0.32, 1.56),
        f = surface(j, 0.94, 0.97)
      b.limb(leading ? oak : '#df983b', [v, surface(j, 0.63, 1.92), f], [1.31, 0.97, 0.44], 4, 0, 0)
      b.limb(
        leading ? dark : oak,
        [surface(j, 0.31, -1.58), surface(j, 0.63, -2.82), surface(j, 0.94, -1.24)],
        [1.36, 1, 0.48],
        4,
        0,
        0,
      )
    }
  }
  // An amber ring, a dark half-moon and a single silver scale on each wing.
  const spot = (x: number, z: number, r: number, h: number, paint: Paint) => {
    for (const s of [-1, 1]) patch(x, z, r, h * s, paint)
  }
  const patch = (x: number, z: number, r: number, h: number, paint: Paint) => {
    const q = point(x, z, h)
    for (let i = 0; i < 18; i++) {
      const rim = (a: number) => point(x + r * cos(a), z + r * 0.884 * sin(a), h)
      b.face(q, rim((i / 18) * TAU), rim(((i + 1) / 18) * TAU), null, paint, paint, up)
    }
  }
  const X = fore ? 107 : 77,
    Z = fore ? -48 : 62,
    R = fore ? 19 : 21
  spot(X, Z, R + 4, 3, '#faf3a9')
  spot(X, Z, R, 4, oak)
  spot(X, Z, R - 3, 5, '#642c29')
  spot(X - 3, Z - 1, R - 6, 6, '#fcbb34')
  spot(X - 4, Z - 2, R - 9, 7, cream)
  spot(X + 5, Z + 8, 3.3, 8, cream)
  return b
}

function body() {
  const b = new Brush()
  b.limb(
    '#ba5b20',
    [P(0, 2, -53), P(0, 2, -24), P(0, 1, 1), P(0, -2, 47), P(0, -21, 93)],
    [10, 18, 15, 11, 2.6],
    8,
  )
  b.rock(cream, 0, 7, -18, 19, 15, 28, undefined, 1)
  b.rock(straw, 0, 2, -46, 14, 13, 15, undefined, 1)
  for (let i = 0; i < 6; i++) {
    const a = i / 6
    b.rock(i % 2 ? citron : ivory, 0, 2 - 11 * a * a, 12 + 12 * i, 14 - 7 * a, 10 - 3 * a, 12)
  }
  for (const side of [-1, 1]) {
    b.rock(dark, side * 10, 4, -49, 6.2, 6.5, 7)
    b.rock(cream, side * 12, 8, -52, 2.4)
    const tip = (f: number) => P(side * (5 + f * 38 + f * f * 12), 10 + 18 * sin(f * 2.1), -53 - f * 39)
    b.limb(oak, [tip(0), tip(0.36), tip(0.75), tip(1)], [2, 2.1, 1.53, 0.81], 4)
    for (let j = 1; j < 11; j++) {
      const f = j / 11
      const from = tip(f)
      b.bar(ivory, from, from.clone().add(P(0.22 * side, 2, -13 * sin(f * PI))), 1.18, 1.18, 3)
    }
  }
  return b
}

function legs(b: Brush, reach: number) {
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const ankle = 34 * j - 25,
        sole = ankle + [-7, -4, 2][j],
        y = -20 - 11 * reach
      b.limb(
        dark,
        [
          P(side * 8, 0, -21 + 14 * j),
          P(side * (17 + 6 * reach), -12 - 3 * reach, mix(9 * j - 14, 20 * j - 22, reach)),
          P(side * (13 + reach), y, ankle),
          P(side * (17 + reach), y, sole),
        ],
        [2.3, 1.95, 0.9, 0.9],
        6,
        0,
        0,
        0,
      )
    }
  }
  return b
}

// Both poses use the same tube sections. Only the last part of this
// buffer changes when the feet drop just before a landing.
function thorax(silk: T.Material, m: T.Group) {
  const shape = body()
  const offset = shape.pos.length
  const mesh = legs(shape, 0).end(silk, m, 'Silk moth · thorax and combs', false)!
  const open = legs(new Brush(), 1)
  const attrs = mesh.geometry.attributes
  const changes = (
    [
      ['position', open.pos],
      ['normal', open.nor],
    ] as const
  ).map(([key, to]) => {
    const attr = attrs[key] as T.BufferAttribute
    const from = attr.array.slice(offset)
    return (part: number) => {
      for (let i = 0; i < from.length; i++) attr.array[offset + i] = mix(from[i], to[i], part)
      attr.clearUpdateRanges()
      attr.addUpdateRange(offset, from.length)
      attr.needsUpdate = true
    }
  })
  let held = 0
  return (part: number) => {
    if (part === held) return
    for (const change of changes) change(part)
    held = part
  }
}

// The trailing silk twists away from the hindwing. A centre rib, two
// satin margins and a rim share the same cross sections, so the ends can
// trail a change of wing direction without opening any gaps.
function streamer(wing: T.Object3D, material: T.Material) {
  const g = new T.BufferGeometry()
  const v = new T.BufferAttribute(new Float32Array(17 * 5 * 3), 3)
  v.setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', v)
  const colors: number[] = [],
    index: number[] = []
  for (let i = 0; i <= 16; i++)
    for (let j = 0; j < 5; j++) {
      const k = i * 5 + j
      const tint = rgb(j === 2 ? ivory : j % 2 ? citron : oak)
      tint.lerp(rgb(j === 2 ? cream : straw), smooth(9, 16, i))
      colors.push(tint.r, tint.g, tint.b)
      if (i < 16 && j < 4) index.push(k, k + 5, k + 1, k + 1, k + 5, k + 6)
    }
  g.setIndex(index)
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(v.count * 2), 2))
  const tail = new T.Mesh(g, material)
  tail.name = 'Twisted streamer'
  wing.add(tail)
  g.boundingSphere = new T.Sphere(P(116, -6, 169), 110)
  return (phase: number, drift: number, idle: number) => {
    for (let i = 0; i <= 16; i++) {
      const f = i / 16,
        w =
          (17 - 13 * f + 8 * Math.sin(f * PI) ** 6 + 7 * Math.sin(f * f * PI) ** 4) * (1 - smooth(0.83, 1, f))
      const x = 116 + f * 32 + 14 * f * mix(sin(4.6 * f + drift), 0.3 * sin(4.6 * f + 0.48 * drift), idle)
      const y =
        2 -
        f * 12 -
        24 * f * mix(sin(phase - f * 1.58), 0.12 * sin(drift * 0.48 - f * 1.58), idle) -
        4 * f * f
      const z = 101 + 126 * f
      const twist = f * (1.12 - 0.71 * cos(drift)) * sin(f * 2.1 - 0.47)
      for (let j = 0; j < 5; j++) {
        const h = w * [-1, -0.86, 0, 0.86, 1][j]
        v.setXYZ(5 * i + j, x + h * cos(twist), y + h * sin(twist) + (j === 2 ? 3 : 0), z - 0.24 * h)
      }
    }
    v.needsUpdate = true
    g.computeVertexNormals()
  }
}

export function silkmoth(p: Painter, halo: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>) {
  const m = new T.Group()
  const light = new ToTheLight()
  m.name = 'The guide'
  m.scale.setScalar(guideSize)
  p.scene.add(m)
  const silk = p.ink('SILK GUIDE')
  const reach = thorax(silk, m)
  const fore = plates(true).end(silk, m, 'Dipped forewing', false)!
  const aft = plates(false).end(silk, m, 'Tailed hindwing', false)!
  const other = fore.clone(),
    hind = aft.clone()
  other.scale.x = hind.scale.x = -1
  m.add(other, hind)
  const wings = [
    [fore, aft],
    [other, hind],
  ]
  const trailing = [streamer(aft, silk), streamer(hind, silk)]
  halo.name = 'Light through silk'
  halo.scale.setScalar(1070)
  m.add(halo)
  let previous = -1,
    lastRest = -1
  function step(t: number, eye: T.Vector3, inside: boolean, still: boolean) {
    m.visible = !inside && eye.z > 7.6 && abs(eye.x) < 14
    p.uniforms.nearTheWick.value = 0
    if (!m.visible) return
    const now = t
    if (still) t = 0
    // The first loop comes close to the viewer. Across the next three bends
    // the moth goes ahead of the walk, and finally above the bridge lamps.
    const ratio = innerWidth / innerHeight
    const portrait = portraitFrame(ratio)
    const home = smooth(17.71, portrait ? 20.91 : 21.4, eye.z)
    const approach = home * (1 - smooth(1.92, 5.09, abs(((t + 8.28) % 19) - 9.5)))
    const bend = 1 - smooth(10.14, 14.27, eye.z)
    const lift = 1 - smooth(9.5, 12.59, eye.z)
    const hand = (1 - smooth(325, 405, innerWidth)) * (1 - 0.72 * smooth(1.73, 2.19, 1 / ratio))
    const square = 1 - smooth(0.85, 1.34, ratio)
    const sweep = sin(1.28 * t + 0.19)
    const x = portrait
      ? 1.578 + hand * 0.142 + 0.076 * sweep
      : 1.47 - square * 0.32 + (0.221 - 0.097 * square) * sweep
    const y = 2.26 + 0.112 * sin(1.57 * t) + 0.046 * sin(3.71 * t)
    const z = (portrait ? 18.36 : 18.8) + 0.216 * sin(1.04 * t)
    const far = portrait
      ? 2.024 + hand * 0.122 + 0.21 * sin(0.854 * t) + 0.065 * cos(0.39 * t)
      : 2.62 - square * 1.06 + (0.33 - 0.1 * square) * sin(0.854 * t) + 0.16 * cos(0.39 * t)
    const across = Math.min(15.37, eye.z - 3.6) + 0.31 * sin(0.942 * t)
    // As the camera turns away from the willow, bank along the right
    // edge of the path. A slow visitor may still be reading the choices.
    const distance = Math.max(0, (portrait ? 20.95 : 21.43) - eye.z)
    const arc = distance * (1 - smooth(1, 3.68, distance))
    const bank = portrait ? mix(0.277, 0.119, approach) : 0.18 * square
    const tuck = portrait ? 0.83 * smooth(0, 1.39, distance) * (1 - smooth(1.65, 3.8, distance)) : 0
    const lane = mix(2.024 + hand * 0.122, 1.578 + hand * 0.142, approach)
    // On tall cover screens leave the lower third to the three verbs.
    const room = 1 - smooth(1.4, 3.8, distance)
    const high = smooth(2.19, 2.319, 1 / ratio) * room
    const farther = smooth(2.22, 2.49, 1 / ratio) * room
    m.position.set(
      mix(mix(far, x, approach), lane, tuck) + bank * arc - bend * 1.02 - lift * 1.91 - 0.074 * farther,
      mix(2.131 + 0.237 * sin(1.29 * t) + 0.07 * cos(3.74 * t), y, approach) + lift * 5.71 + 0.372 * high,
      mix(across, z, approach) - lift * 2.73 - 0.39 * farther,
    )
    const phase = t * 17 + 1.72 * sin(t * 2.15) - 0.09
    const float = 0.24 + 0.76 * smooth(-0.99, -0.29, cos(1.82 * t))
    const angle = 0.18 + 0.92 * float * sin(phase)
    const glide = 0.26 * cos(0.71 * t) - 0.13 * sin(2.61 * t) + 0.34 * sin(PI * bend)
    m.rotation.set(
      0.67 + 0.32 * approach + 0.15 * cos(2.08 * t) + 0.087 * float * sin(phase + 0.59),
      -0.3 * cos(1.28 * t) + 0.13 * sin(0.87 * t) + 0.51 * bend,
      glide,
      'YXZ',
    )
    light.pose(m, now, eye, still)
    reach(light.reach)
    const close = light.near * (1 - 0.29 * smooth(2, 5.6, eye.distanceTo(m.position)))
    p.uniforms.nearTheWick.value = close
    const settled = light.landed
    const fold = 1.094 + 0.267 * sin(t * 2.08) + 0.057 * cos(t * 3.72)
    for (const [i, [front, back]] of wings.entries()) {
      const side = i === 0 ? 1 : -1
      front.rotation.set(
        0.084 * cos(phase) * (1 - settled),
        side * (0.093 + 0.063 * sin(phase - 0.67) * (1 - settled)),
        side * mix(angle, fold, settled),
        'XZY',
      )
      back.rotation.set(
        0.087 * cos(phase - 0.56) * (1 - settled),
        side * 0.092 * sin(phase - 0.78) * (1 - settled),
        side * mix(0.102 + 0.74 * float * sin(phase - 0.46), 0.88 * fold, settled),
        'XZY',
      )
      if (t !== previous || lastRest !== settled) trailing[i](phase - 0.69, 1.7 * t + side * 0.31, settled)
    }
    previous = t
    lastRest = settled
    const fade = smooth(7.6, 9.34, eye.z) * (1 - smooth(9, 14, abs(eye.x)))
    m.scale.setScalar(guideSize * fade)
    halo.material.uniforms.opacity.value = mix(
      0.186 + 0.08 * cos(3.71 * t) + 0.068 * abs(sin(phase)),
      0.028 + 0.006 * sin(1.96 * t),
      close,
    )
  }
  function near(camera: T.PerspectiveCamera, x: number, y: number, lamp?: T.Vector3) {
    if (!m.visible) return false
    const point = m.position.clone().project(camera)
    if (Math.abs(point.z) > 1) return false
    const u = (point.x + 1) * 0.5 * innerWidth
    const v = (1 - point.y) * 0.5 * innerHeight
    const focal = 0.5 * innerHeight * camera.projectionMatrix.elements[5]
    const radius = Math.max(24, (0.239 * focal) / camera.position.distanceTo(m.position))
    const distance = Math.hypot(u - x, v - y)
    if (distance <= radius) return true
    if (!lamp || !light.landed || distance > 37) return false
    // On short screens the two centres can be less than a fingertip
    // apart. Leave an extra crescent of room outside the wings.
    const q = point.copy(lamp).project(camera)
    const dx = u - (1 + q.x) * innerWidth * 0.5,
      dy = v - (1 - q.y) * innerHeight * 0.5
    const d = Math.hypot(dx, dy)
    const offset = d > 0 ? Math.max(0, 24 / d - 0.4) : 0
    return Math.hypot(x - u - dx * offset, y - v - dy * offset) <= 24
  }
  // When the guide rests against the lamp, the larger touch circles
  // overlap. Give a press on an actual wing to the guide.
  const sight = new T.Raycaster(),
    aim = new T.Vector2()
  const surfaces = [...m.children].filter((o) => o !== halo)
  function onWing(camera: T.PerspectiveCamera, x: number, y: number) {
    if (!m.visible) return false
    sight.setFromCamera(aim.set((x * 2) / innerWidth - 1, 1 - (y * 2) / innerHeight), camera)
    return !!sight.intersectObjects(surfaces, true).length
  }
  return { m, step, near, onWing, light }
}

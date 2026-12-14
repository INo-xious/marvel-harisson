import * as T from 'three'
import { Brush, P } from '../world/mesh'
import { TAU, clamp, random, smooth } from '../geo'
import {portraitFrame} from '../world/framing'
import type { SceneView } from './views'

export function near(out: T.Vector3, camera: T.PerspectiveCamera, x: number, y: number, d: number) {
  const unit = Math.tan((camera.fov * Math.PI) / 360) * d
  return out
    .set((x * 2 - 1) * camera.aspect * unit, (1 - y * 2) * unit, -d)
    .applyQuaternion(camera.quaternion)
    .add(camera.position)
}

// Thin, tapered swept tubes with stable topology. Updating position attributes
// keeps a curved line and its ferrules in the same camera and reflection pass.
export class Filament {
  readonly mesh: T.Mesh
  readonly position: T.BufferAttribute
  private readonly a = P()
  private readonly b = P()
  private readonly n = P()
  private readonly q = P()
  constructor(
    group: T.Group,
    material: T.Material,
    label: string,
    readonly length: number,
    readonly sides = 5,
  ) {
    const shape = new T.BufferGeometry()
    this.position = new T.BufferAttribute(new Float32Array(length * sides * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
    shape.setAttribute('position', this.position)
    const colors: number[] = [],
      indices: number[] = []
    for (let i = 0; i < length; i++)
      for (let j = 0; j < sides; j++) {
        const l = 0.72 + 0.28 * Math.cos((TAU * j) / sides)
        colors.push(l, l, l)
        if (!i) continue
        const v = i * sides + j,
          w = i * sides + ((j + 1) % sides)
        indices.push(v - sides, w - sides, w, v - sides, w, v)
      }
    shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    shape.setIndex(indices)
    this.mesh = new T.Mesh(shape, material)
    this.mesh.name = label
    this.mesh.frustumCulled = false
    group.add(this.mesh)
  }
  update(points: T.Vector3[], r: number, end = r) {
    const { length, sides, a, b, n, q } = this
    for (let i = 0; i < length; i++) {
      const f = i / (length - 1),
        rad = r + (end - r) * f
      n.subVectors(points[Math.min(i + 1, length - 1)], points[Math.max(0, i - 1)]).normalize()
      if (n.lengthSq() === 0) n.set(0, 1, 0)
      b.set(0, 1, 0)
      if (Math.abs(n.y) > 0.96) b.set(1, 0, 0)
      a.crossVectors(n, b).normalize()
      b.crossVectors(n, a).normalize()
      for (let j = 0; j < sides; j++) {
        const t = (TAU * j) / sides
        q.copy(points[i])
          .addScaledVector(a, Math.cos(t) * rad)
          .addScaledVector(b, Math.sin(t) * rad)
        this.position.setXYZ(i * sides + j, q.x, q.y, q.z)
      }
    }
    this.position.needsUpdate = true
  }
}

export class Rod {
  readonly buoy: T.Group
  readonly tip = P()
  readonly base = P()
  readonly cane: Filament
  readonly line: Filament
  readonly pieces: T.Group[] = []
  readonly linePoints = Array.from({ length: 19 }, () => P())
  readonly nodes = Array.from({ length: 15 }, () => P())
  readonly crank = new T.Group()
  readonly drum = new T.Group()
  readonly aim = new T.Group()
  private readonly bend = P()
  private readonly axis = P()
  private readonly tilt = new T.Quaternion()
  private readonly up = P(0, 1, 0)
  private readonly handPoint = P()
  private readonly tipPoint = P()
  private readonly highTip = P()
  constructor(private readonly view: Pick<SceneView,'group'|'own'|'camera'>, ink:T.Material) {
    const { group } = view
    const paint = (color: string) =>
      view.own(new T.MeshBasicMaterial({ color, vertexColors: true, side: T.DoubleSide }))
    this.cane = new Filament(group, paint('#c28b4d'), 'Split cane', this.nodes.length, 8)
    this.line = new Filament(group, paint('#ecd8aa'), 'Fishing line', this.linePoints.length)
    const b = new Brush()
    for (let i = 0; i < this.nodes.length; i++) {
      const joint = new T.Group()
      if (i % 3 === 0) {
        const rad = 0.018 - i * 0.00072
        b.pole('#433023', 0, 0, 0, rad, 0.03, 10)
        b.pole('#efb85e', 0, 0.011, 0, rad + 0.001, 0.006, 10)
        b.pole('#e7b875', 0, -0.009, 0, rad + 0.001, 0.005, 10)
        b.ring('#473728', -rad * 1.5, 0, 0, rad * 0.8, [Math.PI * 0.5, 0, 0], 9)
        b.end(ink, joint, 'Line guide', false)
      }
      group.add(joint)
      this.pieces.push(joint)
    }
    b.pole('#523125', 0, 0.02, 0, 0.028, 0.3, 10)
    for (let i = 0; i < 8; i++) b.pole('#b78343', 0, i * 0.03 - 0.098, 0, 0.029, 0.014, 10)
    b.box('#403127', -0.041, 0, 0, 0.09, 0.024, 0.03)
    b.pole('#cb8f47', -0.082, 0, 0, 0.056, 0.033, 16, [Math.PI * 0.5, 0, 0])
    b.pole('#3c3534', -0.082, 0, 0.019, 0.045, 0.015, 16, [Math.PI * 0.5, 0, 0])
    b.ring('#d7aa5c', -0.082, 0, 0.033, 0.044)
    b.end(ink, this.drum, 'Bamboo grip and reel', false)
    b.box('#ffc768', -0.012, 0.012, 0, 0.043, 0.011, 0.012, [0, 0, -0.74])
    b.pole('#422e25', -0.025, 0.024, 0.018, 0.012, 0.044, 8, [Math.PI * 0.5, 0, 0])
    b.end(ink, this.crank, 'Winding handle', false)
    this.crank.position.set(-0.082, 0, 0.039)
    this.drum.add(this.crank)
    group.add(this.drum)
    this.buoy = new T.Group()
    b.pole('#803720', 0, 0.043, 0, 0.009, 0.23, 8)
    b.rock('#fff3ba', 0, 0, 0, 0.059, 0.063, 0.059, undefined, 2)
    b.rock('#e84726', 0, 0.042, 0, 0.056, 0.046, 0.056, undefined, 1)
    b.pole('#853414', 0, 0.022, 0, 0.059, 0.015, 14)
    b.pole('#ffcb66', 0, 0.148, 0, 0.013, 0.029, 10)
    b.end(view.own(new T.MeshBasicMaterial({ vertexColors: true })), this.buoy, 'Balsa float', false)
    group.add(this.buoy, this.aim)
    for (let j = 0; j < 4; j++) {
      const g = new T.TorusGeometry(0.224, 0.009, 4, 15, 1.06)
      g.rotateZ((j * Math.PI) / 2 + 0.27)
      g.rotateX(-Math.PI / 2)
      const mesh = new T.Mesh(g, view.own(new T.MeshBasicMaterial({ color: '#ffe2a6' })))
      this.aim.add(mesh)
    }
  }
  hold(casting:boolean,cast:number,power:number,surge:number,rising:number,reel:number,lowered=0) {
    const { handPoint, tipPoint, highTip } = this
    const viewCam = this.view.camera, narrow = portraitFrame(viewCam.aspect)
    const hand = near(handPoint, viewCam, narrow ? 1.017 : 0.949, 1.26 + .56 * lowered, 0.55)
    const flick = casting
      ? -0.26 * Math.sin(Math.PI * smooth(0, 0.46, cast)) + 0.13 * Math.sin(Math.PI * smooth(0.34, 1, cast))
      : 0
    const tip = near(tipPoint, viewCam, narrow ? 0.846 : 0.775, 0.323 + power * 0.16 + surge + flick + .81 * lowered, 2.23)
    if (rising) tip.lerp(near(highTip, viewCam, 0.6, 0.061, 1.21), rising)
    this.pose(hand, tip, power, reel)
    return tip
  }
  target(spot:T.Vector3,free:boolean,elapsed:number) {
    this.aim.visible = free
    this.aim.position.copy(spot)
    this.aim.position.y = 0.034
    this.aim.rotation.y = elapsed * 0.28
    this.aim.scale.setScalar(1 + 0.077 * Math.sin(elapsed * 2.25))
  }
  pose(base: T.Vector3, tip: T.Vector3, power: number, reel: number) {
    this.base.copy(base)
    this.tip.copy(tip)
    const { nodes } = this
    for (const [i, node] of nodes.entries()) {
      const t = i / (nodes.length - 1)
      node.lerpVectors(base, tip, t)
      node.y += Math.sin(Math.PI * t) * (0.077 + power * 0.28)
    }
    this.cane.update(nodes, 0.018, 0.0052)
    for (const [i, part] of this.pieces.entries()) {
      if (i % 3) continue
      part.position.copy(nodes[i])
      this.bend.subVectors(nodes[Math.min(i + 1, nodes.length - 1)], nodes[Math.max(0, i - 1)]).normalize()
      part.quaternion.setFromUnitVectors(this.up, this.bend)
    }
    this.drum.position.copy(nodes[1])
    this.drum.quaternion.copy(this.view.camera.quaternion)
    const direction = this.bend.subVectors(nodes[2], nodes[0]).normalize()
    const rotation = this.tilt.setFromUnitVectors(
      this.axis.copy(this.up).applyQuaternion(this.drum.quaternion),
      direction,
    )
    this.drum.quaternion.premultiply(rotation)
    this.crank.rotation.z = reel
  }
  thread(to: T.Vector3, slack: number) {
    for (const [i, p] of this.linePoints.entries()) {
      const t = i / (this.linePoints.length - 1)
      p.lerpVectors(this.tip, to, t)
      p.y -= 4 * t * (1 - t) * slack
    }
    this.line.update(this.linePoints, 0.0024, 0.0035)
  }
}

export class Ripples {
  private readonly spray: T.InstancedMesh
  private readonly obj = new T.Object3D()
  private readonly begin = P()
  private readonly velocities: T.Vector3[] = []
  private readonly circles: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[] = []
  private age = 10
  private amplitude = 1
  constructor(view: SceneView) {
    const rng = random(71)
    for (let i = 0; i < 24; i++) {
      const a = rng.next() * TAU,
        rad = rng.range(0.38, 1.05)
      this.velocities.push(P(Math.cos(a) * rad, rng.range(1.23, 2.54), Math.sin(a) * rad))
    }
    this.spray = view.own(
      new T.InstancedMesh(
        new T.IcosahedronGeometry(1),
        view.own(new T.MeshBasicMaterial({ color: '#b6f5ee', transparent: true, opacity: 0.78 })),
        this.velocities.length,
      ),
    )
    this.spray.name = 'Droplets'
    this.spray.renderOrder = 4
    this.spray.frustumCulled = false
    this.spray.visible = false
    view.group.add(this.spray)
    for (let i = 0; i < 4; i++) {
      const g = new T.RingGeometry(0.969, 1, 72)
      const position = g.getAttribute('position')
      for (let j = 0; j < position.count; j++) {
        const a = (TAU * (j % 73)) / 72
        const d = 1 + 0.018 * Math.sin(a * 5 + i) + 0.009 * Math.cos(12 * a - i) + 0.015 * Math.sin(a * 3 - 1)
        position.setXYZ(j, position.getX(j) * d, position.getY(j) * d, 0)
      }
      g.rotateX(-Math.PI * 0.5)
      const m = new T.Mesh(
        g,
        view.own(new T.MeshBasicMaterial({ color: '#e2ffe6', transparent: true, depthWrite: false })),
      )
      m.visible = false
      m.renderOrder = 3
      this.circles.push(m)
      view.group.add(m)
    }
  }
  splash(at: T.Vector3, height = 1) {
    this.begin.copy(at)
    this.begin.y = 0.019
    this.age = 0
    this.amplitude = height
  }
  tick(dt: number, at: T.Vector3, waiting: boolean, time: number) {
    const { begin, amplitude, velocities, obj } = this
    this.age += dt
    const age = this.age
    this.spray.visible = age < 0.69 * amplitude
    if (this.spray.visible) {
      for (const [i, v] of velocities.entries()) {
        obj.position.copy(begin).addScaledVector(v, age * amplitude)
        obj.position.y -= 4.9 * age * age
        const radius = obj.position.y < 0 ? 0 : 0.014 + 0.005 * (i % 3)
        obj.scale.set(radius, radius * 1.45, radius)
        obj.updateMatrix()
        this.spray.setMatrixAt(i, obj.matrix)
      }
      this.spray.instanceMatrix.needsUpdate = true
    }
    for (const [i, m] of this.circles.entries()) {
      const life = i === 3 ? (time * 0.69) % 1 : clamp((age - i * 0.14) / 1.08)
      m.visible = i === 3 ? waiting : life > 0 && life < 1
      if (!m.visible) continue
      m.position.copy(i === 3 ? at : begin)
      m.position.y = 0.028
      m.scale.setScalar(i === 3 ? 0.066 + 0.24 * life : 0.085 + 0.58 * Math.sqrt(life) * amplitude)
      m.material.opacity = (1 - smooth(0.05, 1, life)) * (i === 3 ? 0.62 : 0.74)
    }
  }
}

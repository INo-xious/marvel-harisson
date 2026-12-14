import * as T from 'three'
import { Brush, P } from '../world/mesh'
import { random, smooth, TAU } from '../geo'
import type { PlayViews, SceneView } from './views'
import type { Progress } from './model'

const { sin, cos, PI } = Math
const names = ['Droplet', 'Flower', 'Butterfly']

function spring() {
  const shape = new T.CircleGeometry(0.484, 40)
  shape.rotateX(-PI / 2)
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
    varying vec2 p;
    void main(){
      p=uv-.5;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    varying vec2 p;
    uniform float time;
    void main(){
      float a=sin(p.x*23.+cos(p.y*19.+time)+time*2.);
      float b=cos(p.y*34.+sin(p.x*11.+time*3.)-time);
      float ring=sin(length(p)*62.-time*6.);
      vec3 col=mix(vec3(.012,.13,.14),vec3(.07,.52,.49),.68+.14*a+.16*b);
      col+=.22*max(0.,ring)*smoothstep(.08,.5,length(p));
      col+=vec3(.7,.88,.74)*smoothstep(1.65,2.,a+b);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    side: T.DoubleSide,
  })
  const mesh = new T.Mesh(shape, mat)
  mesh.name = 'Water in the offering bowl'
  return mesh
}

// A small pulse of displaced water rises with the first seal. The seeds
// fix the arcs across visits, and the entire spray costs one draw while up.
function springDrops() {
  const rng = random(4411)
  const spray = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 25)
  const transform = new T.Matrix4()
  const drops = Array.from({ length: 25 }, (_, i) => {
    const a = i * 2.4
    spray.setColorAt(i, new T.Color(['#99ebef', '#c1f5d9', '#4ac8c6', '#fdeaba'][i % 4]))
    return {
      dx: cos(a),
      dz: sin(a),
      v: rng.range(1.43, 2.36),
      launch: rng.range(0.415, 0.78),
      r: rng.range(0.009, 0.021),
    }
  })
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
  spray.visible = false
  spray.frustumCulled = false
  spray.name = 'First rain'
  function rise(age: number) {
    if (age < 0.415 || age > 1.31) {
      spray.visible = false
      return
    }
    for (const [i, drop] of drops.entries()) {
      const t = age - drop.launch
      const y = t * (drop.v - 4.91 * t)
      const w = 0.13 + t * 0.62
      const radius = smooth(0, 0.06, y) * drop.r
      const stretch = 1 + 0.27 * Math.abs(drop.v - 9.82 * t)
      transform.makeScale(radius, radius * stretch, radius)
      transform.setPosition(w * drop.dx, 1.248 + y, -0.486 + w * drop.dz)
      spray.setMatrixAt(i, transform)
    }
    spray.visible = true
    spray.instanceMatrix.needsUpdate = true
  }
  return { spray, rise }
}

function bloom(host: PlayViews) {
  const root = new T.Group()
  const b = new Brush()
  b.limb('#577742', [P(0, 0, 0), P(0.022, 0.095, 0.01), P(0.004, 0.239, 0.04)], [0.009, 0.007, 0.005], 7)
  b.rock('#769749', 0.058, 0.115, 0, 0.08, 0.024, 0.038, [0, 0, 0.34], 1)
  b.rock('#3a845b', -0.047, 0.071, 0.024, 0.09, 0.028, 0.034, [0, 0, -0.51], 1)
  for (let i = 0; i < 11; i++) {
    const a = (TAU * i) / 11
    b.rock(
      i % 3 === 2 ? '#ffdcbc' : '#fff6df',
      0.084 * cos(a),
      0.238 + 0.077 * sin(a),
      0.025,
      0.071,
      0.037,
      0.017,
      [0.08, 0.042, a],
      1,
    )
  }
  b.rock('#ffbf54', 0, 0.238, 0.041, 0.051, 0.051, 0.036, undefined, 1)
  b.end(host.art.ink('PEARL'), root, 'First bloom', false)
  return root
}

function skipper(host: PlayViews) {
  const root = new T.Group()
  const b = new Brush(),
    shade = host.art.ink('PEARL')
  b.rock('#302732', 0, 0, 0, 0.012, 0.052, 0.011, undefined, 1)
  for (const s of [-1, 1]) {
    b.bar('#2d4557', P(0.006 * s, 0.041, 0.008), P(0.031 * s, 0.079, 0.017), 0.002, 0.002, 4)
    b.rock('#efe29b', 0.031 * s, 0.079, 0.017, 0.004, 0.004, 0.004)
  }
  b.end(shade, root, 'Butterfly', false)
  const wings = [1, -1].map((s) => {
    const wing = new T.Group()
    const a = P(0, -0.025, 0),
      c = P(0.118 * s, 0.098, 0),
      d = P(0.092 * s, -0.022, 0)
    b.face(a, P(0.041 * s, 0.061, 0), c, d, '#24515a')
    b.face(
      a,
      P(0.046 * s, 0.054, 0.003),
      P(0.103 * s, 0.082, 0.003),
      P(0.087 * s, -0.018, 0.003),
      '#47c5c9',
      '#b0ffe3',
    )
    b.face(a, P(0.053 * s, -0.012, 0), P(0.079 * s, -0.076, 0), P(0.039 * s, -0.103, 0), '#295366', '#67cfd2')
    for (let n = 0; n < 4; n++)
      b.rock('#fbf4af', s * (0.102 - 0.009 * n), 0.05 - 0.021 * n, 0.005, 0.006, 0.007, 0.004)
    b.rock('#efa433', 0.056 * s, -0.062, 0.003, 0.012, 0.014, 0.005)
    b.bar('#2d4557', a, P(0.111 * s, 0.047, 0), 0.004)
    b.end(shade, wing, 'Swallowtail', false)
    root.add(wing)
    return wing
  })
  return { root, wings }
}

// This group remains with the building. Walking away, reopening a journal or
// arriving after a reload all reveal the same water, bloom and sleeping eyes.
export class Keeper {
  readonly parent: T.Object3D
  readonly face: T.Object3D
  readonly eyes: T.Object3D
  readonly glow: T.Object3D
  readonly stones: T.Object3D[]
  readonly crowns: T.Mesh[]
  readonly pool = spring()
  readonly spray = springDrops()
  readonly flower: T.Group
  readonly visitor: ReturnType<typeof skipper>
  private state?: Progress
  private time = 0
  private blink = 0
  private age = [5, 5, 5]
  private knock = 0
  private missed = -1
  private eyeScale = 1
  active?: SceneView
  constructor(host: PlayViews, house: T.Object3D) {
    this.parent = house
    this.face = house.getObjectByName('Guardian')!
    this.eyes = house.getObjectByName('GuardianEyesGlow')!
    this.eyeScale = this.eyes.scale.y
    this.glow = house.getObjectByName('ShrineGlow')!
    this.stones = names.map((k) => house.getObjectByName(k)!)
    this.crowns = this.stones.map((stone) => {
      const mesh = new T.Mesh(
        new T.TorusGeometry(0.307, 0.009, 6, 30),
        new T.MeshBasicMaterial({ color: '#ffcb6e' }),
      )
      mesh.position.copy(stone.position)
      mesh.position.z += 0.09
      mesh.visible = false
      house.add(mesh)
      return mesh
    })
    this.flower = bloom(host)
    this.visitor = skipper(host)
    house.add(this.pool, this.flower, this.visitor.root, this.spray.spray)
    this.eyes.visible =
      this.glow.visible =
      this.pool.visible =
      this.flower.visible =
      this.visitor.root.visible =
        false
  }
  apply(next: Progress) {
    if (this.state && this.active) {
      for (let i = this.state.signs; i < next.signs; i++) this.age[i] = 0
    }
    this.state = next
    this.update(0)
  }
  wrong(index: number) {
    this.knock = 0.34
    this.missed = index
  }
  update(dt: number, reduced = false) {
    const s = this.state
    if (!s || !this.parent.visible || this.active?.ctx.paused()) return
    const still = reduced || this.active?.ctx.reduced()
    if (still) {
      this.age.fill(5)
      this.knock = 0
    } else {
      this.time += dt
      for (let i = 0; i < 3; i++) this.age[i] += dt
      this.knock = Math.max(0, this.knock - dt)
    }
    const t = this.time,
      age = this.age[2]
    const awake = s.shrine && age > 0.6
    for (const [i, stone] of this.stones.entries()) {
      const ok = s.signs > i
      const turning = ok ? smooth(0, 0.61, this.age[i]) : 1
      const rattling = this.missed === i ? 0.091 * sin(44 * this.knock) * this.knock * 3 : 0
      stone.rotation.z = TAU * (turning - 1) + rattling
      stone.position.z = 0.118 + 0.09 * Math.sin(PI * turning)
      this.crowns[i].visible = ok && !awake && turning > 0.69
    }
    this.glow.visible = awake
    this.eyes.visible = awake
    const head = s.shrine ? 0.155 * Math.sin(PI * smooth(0.42, 1.52, age)) : 0
    this.face.rotation.x = head
    this.face.position.y = 2.36 - 0.07 * head
    this.eyes.position.copy(this.face.position)
    this.eyes.quaternion.copy(this.face.quaternion)
    this.blink = still ? 1 : 1 - 0.94 * Math.pow(Math.max(0, cos(1.715 * t)), 205)
    this.eyes.scale.y = this.eyeScale * Math.max(0.001, smooth(0.6, 1.05, age) * this.blink)
    const rise = s.signs ? smooth(0.15, 0.98, this.age[0]) : 0
    this.spray.rise(this.age[0])
    this.pool.visible = rise > 0.06
    this.pool.position.set(0, 1.198 + 0.084 * rise, -0.486)
    this.pool.scale.setScalar(Math.sqrt(rise))
    this.pool.material.uniforms.time.value = t
    this.flower.visible = s.signs >= 2
    this.flower.position.set(0, 1.28, -0.201)
    this.flower.scale.setScalar(0.001 + smooth(0.24, 1.15, this.age[1]))
    this.flower.rotation.z = sin(t * 1.62) * 0.084
    this.visitor.root.visible = awake
    if (awake) {
      const f = smooth(0.58, 2.29, age)
      const x = 0.94 + 0.33 * sin(t * 1.66),
        y = 2.21 + 0.24 * cos(t * 2.43)
      this.visitor.root.position.set(
        x * f - 0.56 * sin(f * TAU),
        1.47 + (y - 1.47) * f,
        0.2 + 0.31 * sin(PI * f),
      )
      this.visitor.root.rotation.z = -0.39 * cos(t * 2.43)
      for (const [i, wing] of this.visitor.wings.entries())
        wing.rotation.y = (i ? -1 : 1) * (0.68 + 0.58 * sin(22 * t))
    }
  }
}

export function sealView(view: SceneView, guardian: Keeper) {
  guardian.active = view
  guardian.apply(view.ctx.records.state)
  view.onExit(() => (guardian.active = undefined))
  return {
    view, visitor: guardian.visitor,
    pressed: (i: number) => guardian.wrong(i),
    update: (s: Progress) => guardian.apply(s),
    bind: (b: HTMLButtonElement, i: number) => view.contact(b, guardian.stones[i], 0.313),
  }
}

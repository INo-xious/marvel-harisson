import * as T from 'three'
import { P, Brush, rgb } from './mesh'
import { random, smooth, mix, TAU } from '../geo'
import { Swimmer } from '../play/swimmers'
import type { Finish } from './finish'
import type { Painter } from './shade'
import type { Species } from '../play/model'

const { sin, cos, PI } = Math

// A cut through the stream. Y=0 passes through the fish. The broken light
// on the scales and the silt is projected from the same moving ceiling.
const light = /*glsl*/ `
uniform float at,moon;

uniform vec3 shallow,deep,beam;
float ray(vec2 a){
  float s=a.x+a.y*.45+.05*cos(a.x*4.-a.y*.3+at*.25);
  float f=.5+.32*cos(s*6.1+.6*sin(s*14.3-at*.28)+at*.24)+.18*sin(s*13.+at*.49);
  return .07+.75*f*f+.27*pow(.5+.5*sin(s*59.3+sin(s*14.)+at*.48),22.)*f;
}
float dapple(vec2 q){
  float a=at*.69;
  q+=.043*vec2(cos(10.*q.y+4.7*q.x+a),sin(12.*q.x-3.4*q.y+a*.7));
  vec2 k=vec2(.45*sin(17.*q.x+a)+.5*sin(28.*q.y+q.x*9.-a*.77),
              .45*sin(20.*q.y-a*.66)+.5*sin(23.*q.x-q.y*6.4+a));
  float w=abs(.56+min(k.x,k.y)+.21*sin(11.*q.x+9.*q.y));
  return .37*(1.-smoothstep(.012,.23,w))+.61*(1.-smoothstep(.012,.077,w));
}
vec3 mist(vec3 world){
  vec3 view=normalize(world-cameraPosition);
  vec2 h=view.xy*3.2;
  float sky=smoothstep(-.135,.49,view.y);
  float shaft=ray(h);
  vec3 water=mix(deep,shallow,sky);
  water+=beam*(.071+.38*sky)*(.194+.71*shaft)*exp(-abs(h.x+.34)*.6);
  return water;
}
`
const stoneVertex = /*glsl*/ `
uniform float at;
attribute vec3 color;
varying vec3 paint,p,n;
void main(){
  vec3 here=position;
  #ifdef STREAMER
    float wave=sin(1.08*at-position.x*3.3+position.z*1.47-position.y*3.);
    float f=pow(clamp((position.y+.67)*1.4,0.,1.),2.);
    here.x+=f*(wave*.041+.019*sin(at*2.1-position.y*8.));
    here.z+=f*.031*cos(at*.82+position.x+position.z*5.);
  #endif
  #ifdef SKIN
    float w=here.x*3.1+here.z*1.39;
    float wave=sin(8.41*here.x-5.77*here.z+sin(w*.76+at*.3)+at*1.47);
    float crossWave=cos(10.1*here.z+at*.97-.4*here.x+sin(w-at*.13));
    here.y+=(.0057*wave+.008*cos(w-.76*at)+.0067*crossWave)*smoothstep(-3.1,1.6,here.z);
  #endif
  vec4 v=modelMatrix*vec4(here,1.);
  p=v.xyz;
  paint=color;
  n=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*v;
}
`
const stoneFragment =
  light +
  /*glsl*/ `
varying vec3 paint,p,n;
void main(){
  vec3 N=normalize(n);
  float z=length(p-cameraPosition);
  vec2 floorUV=p.xz+vec2(.46,-.3)*p.y;
  float day=1.-.6*moon;
  float shaft=ray(p.xy);
  vec3 fog=mist(p);
  vec3 col;
  #ifdef SKIN
    vec2 st=floorUV*vec2(.52,.76);
    float shimmer=dapple(st);
    vec2 gleam=vec2(sin(st.y*15.+at*.81+1.72*sin(8.*st.x+st.y*9.-at*.56)),
                    cos(st.x*13.6+st.y*7.9+at+1.59*sin(st.y*11.+at)));
    vec2 opening=st+gleam*vec2(.093,.086)+.053*sin(gleam*3.+.81*at);
    float sun=exp(-1.57*length(opening-vec2(-.21,-.78)));
    float sky=exp(-1.96*length(opening-vec2(.05,1.15)));
    vec3 wash=mix(vec3(.73,1.,.87),vec3(.76,.81,1.),moon);
    col=fog*.57+shallow*(.39+.08*gleam.x+.079*gleam.y);
    col+=beam*(shimmer*.57+.22+.074*gleam.x+1.86*sun)*(.13+.75*shaft);
    col+=wash*sky*(.26+.57*shimmer)*(.18+.35*shaft);
    col=mix(col,fog,smoothstep(3.4,7.,z));
  #else
    float top=clamp(N.y*.61+.5,.06,1.);
    float caustic=dapple(floorUV*.72);
    float ambient=.3+.51*top;
    float sun=max(0.,dot(N,normalize(vec3(-.52,.85,.29))));
    float face=.38+.62*smoothstep(-.66,.09,p.y);
    col=paint*mix(vec3(.46,.88,.83),vec3(.26,.53,.91),moon)*day*ambient;
    col+=(paint*vec3(1.46,1.23,.76)+beam*.2)*day*(.18+shaft)*(sun*.87+caustic*top*.79);
    col*=mix(.62,1.,face);
    #ifdef STREAMER
     col+=paint*beam*face*clamp(.3+shaft,.14,1.4);
    #endif
    float shadow=1.-smoothstep(.16,.49,length((floorUV-vec2(-.26,.15))*vec2(.75,1.34)));
    col*=1.-shadow*.47;
    float veil=clamp((z-2.88)*.372,0.,.985);
    col=mix(col,fog,pow(veil,.94));
    col*=.27+.73*smoothstep(1.27,2.96,z);
  #endif
  gl_FragColor=vec4(col,1.);
}
`
const flank =
  light +
  /*glsl*/ `
varying vec3 paint,p,n;
void main(){
  vec3 N=normalize(n),eye=normalize(cameraPosition-p);
  vec3 sun=normalize(vec3(-.49,.86,.29));
  float top=dot(N,sun);
  float edge=pow(1.-clamp(abs(dot(eye,N)),0.,1.),3.);
  float shine=pow(max(0.,dot(N,normalize(eye+sun))),33.);
  vec2 uv=p.xz+vec2(.46,-.3)*p.y;
  float ripple=dapple(uv*.86);
  float blue=clamp(.5-.5*N.y,0.,1.);
  vec3 white=mix(vec3(1.15,1.04,.78),vec3(.57,.94,1.37),moon);
  vec3 base=paint*(mix(vec3(.75,.82,.79),vec3(.4,.62,.72),blue)+white*(.16+.68*max(0.,top)));
  base+=white*(ripple*(.22+.54*paint)*(.11+.66*max(0.,top))+shine*.43);
  base+=edge*vec3(.25,.29,.22)*(.28+max(0.,top));
  base=mix(base,base*vec3(.56,.534,.57)+edge*vec3(.05,.21,.41),moon);
  gl_FragColor=vec4(base+.015*deep,1.);
}
`

type Basin = { rocks: Brush; grass: Brush; roof: Brush }
function cutBank(id: Species): Basin {
  const rocks = new Brush(),
    grass = new Brush(),
    roof = new Brush()
  const { range: r, pick } = random(437 + 63 * id)
  const shore = () => pick(['#684e40', '#647069', '#354e4b', '#6e635b', '#6c6049', '#88806f'])
  const silt = (x: number, z: number) =>
    -0.608 + 0.21 * Math.max(0, Math.abs(x) - 0.7) + 0.067 * cos(x * 4 + z * 2) + 0.05 * sin(x * 7 - z * 4)
  for (let j = 0; j < 20; j++)
    for (let i = 0; i < 31; i++) {
      const x = (i - 15.5) * 0.286,
        z = 3.44 - j * 0.41
      const at = (x: number, z: number) => P(x, silt(x, z), z)
      rocks.face(at(x, z), at(x + 0.286, z), at(x + 0.286, z - 0.41), at(x, z - 0.41), '#8d7954', '#776047')
    }
  // Only the underside of the moving surface is visible from this lens.
  const cover = new T.PlaneGeometry(12, 10, 107, 91)
  for (let j = 0; j < cover.attributes.position.count; j++) {
    const v = P().fromBufferAttribute(cover.attributes.position, j)
    roof.add(P(v.x, 0.595, v.y - 1.58), P(0, -1), rgb('#fff'))
  }
  roof.idx = Array.from(cover.getIndex()!.array)
  cover.dispose()
  for (let j = 0; j < 440; j++) {
    const x = r(-3.4, 3.4),
      z = r(-3.28, 1.49)
    const bank = 0.22 + 0.8 * smooth(0.56, 1.8, Math.abs(x)) + 0.56 * smooth(-0.67, -2.6, z)
    const size = (0.024 + 0.44 * r(0, 1) ** 3) * bank
    rocks.rock(
      shore(),
      x,
      silt(x, z) - 0.013,
      z,
      size * 1.25,
      size * r(0.32, 1.18),
      size,
      [r(-0.42, 0.42), r(-2, 2), r(-0.38, 0.38)],
      pick([0, 0, 1]),
    )
  }
  // An old root and scattered rounded stones shelter the faster, colder spot.
  const side = id === 1 ? 1 : -1
  for (let i = 0; i < 6; i++) {
    const x = side * r(1.07, 1.9),
      z = r(-2.29, -0.71)
    const foot = P(x, -0.61, z),
      elbow = P(x - 0.29 * side, -0.209, z - 0.36)
    const knee = P(x + 0.03 * side, 0.25, z - 0.61)
    rocks.limb(
      '#65503c',
      [foot, elbow, knee, P(x - 0.49 * side, 0.73, z - 0.79)],
      [0.061, 0.14, 0.205, 0.24],
      10,
    )
    rocks.limb(
      '#785744',
      [knee, elbow, P(x - 0.59 * side, -0.32, z + 0.09), P(x - 1.05 * side, -0.55, z + 0.17)],
      [0.09, 0.1, 0.053, 0.016],
      7,
    )
  }
  for (let i = 0; i < 95; i++) {
    const x = r(-2.43, 2.43),
      z = r(-3.32, 1.16)
    if (Math.abs(x) < 0.84 && z > -0.71) continue
    const y = silt(x, z)
    const f = (id === 1 ? 0.51 : 1) * r(0.19, 1.05)
    for (let j = 0; j < r(3, 9); j++) {
      const tilt = r(-0.26, 0.43),
        h = r(0.29, 1.2) * f
      const start = P(x + r(-0.054, 0.054), y - 0.049, z + r(-0.063, 0.063))
      const theta = r(-1.24, 1.34),
        phase = r(0, TAU)
      const base = pick(['#416851', '#476c56', '#385945', '#256157', '#5c7538'])
      const tip = rgb(pick(['#aac648', '#81ae41', '#44935d', '#9ba564']), r(0.67, 1.16))
      const at = (u: number, d: number) => {
        const width = d * (0.007 + 0.028 * sin(PI * u)) * (1 - u ** 4)
        return start
          .clone()
          .add(
            P(
              width * cos(theta + u * 0.75) + u * tilt + 0.046 * u * sin(phase + u * 5.32),
              u * h,
              width * sin(theta + u * 0.75) + 0.047 * cos(phase + u * 4.3),
            ),
          )
      }
      for (let k = 0; k < 7; k++) {
        const a = k / 7,
          b = (k + 1) / 7
        grass.face(
          at(a, -1),
          at(a, 1),
          at(b, 1),
          at(b, -1),
          rgb(base).lerp(tip, a * a),
          rgb(base).lerp(tip, b * b),
        )
      }
    }
  }
  // Round lily pads, with a V-shaped opening where the stem meets the blade.
  const pads = id === 2 ? 21 : id === 0 ? 10 : 6
  for (let i = 0; i < pads; i++) {
    const s = i % 2 ? 1 : -1,
      x = s * r(0.57, 1.93),
      z = r(-2.4, 0.65),
      a = r(0.13, 0.345),
      q = r(0, TAU)
    const c = P(x, 0.496 + r(-0.031, 0.049), z)
    const root = Array.from({ length: 12 }, (_, j) => {
      const v = j / 11
      return P(
        x + 0.14 * cos(q) + 0.087 * sin(5.7 * v + q),
        -0.71,
        z + 0.19 * sin(q) + 0.08 * cos(6.7 * v + q),
      ).lerp(c, v)
    })
    rocks.limb(
      '#5c7431',
      root,
      root.map((_, j) => 0.014 - j * 0.00056),
      6,
    )
    for (let j = 0; j < 16; j++) {
      const at = (k: number, t: number) =>
        P(
          x + cos(q + (5.92 * k) / 16) * a * t,
          c.y + t * (0.032 + 0.011 * cos(q + k * 8)),
          z + sin(q + (5.92 * k) / 16) * a * t,
        )
      const tip = at(j, 1)
      rocks.face(c, tip, at(j + 1, 1), null, '#5c8444', '#9db955')
      if (!(j % 2)) rocks.bar('#b6ba74', c.clone().add(P(0, -0.006)), tip, 0.004)
    }
  }
  // Close to the lens a few plants in the gravel frame the sandy run.
  // Keep every tip clear of the largest fish, even in the portrait view.
  for (const s of [-1, 1])
    for (let j = 0; j < 5; j++) {
      const x = s * r(0.22, 0.61),
        z = r(0.69, 1.46)
      const y = silt(x, z)
      for (let i = 0; i < 8; i++) {
        const a = x + r(-0.09, 0.09),
          d = z + r(-0.12, 0.12)
        const h = r(0.018, 0.076)
        rocks.rock(
          shore(),
          a,
          silt(a, d) + 0.006,
          d,
          h * 1.6,
          h * 0.81,
          h,
          [r(-0.6, 0.55), r(-2, 2), r(-0.3, 0.3)],
          1,
        )
      }
      const h = r(0.132, 0.26)
      for (let i = 0; i < 10; i++) {
        const phase = r(-0.68, 0.68),
          dir = s * r(-0.61, 0.95),
          f = h * r(0.51, 1.03)
        const leaf = (v: number, t: number) =>
          P(
            x + v * f * (dir + 0.39 * v) + 0.018 * sin(v * 7) * v + t * 0.021 * sin(v * PI),
            y - 0.046 + v * f,
            z + phase * f * v + t * 0.019 * sin(v * PI),
          )
        const green = rgb(pick(['#98b74f', '#719455', '#479970', '#72b06c']), r(0.6, 1.07))
        for (let j = 0; j < 5; j++) {
          const a = j / 5,
            b = (j + 1) / 5
          grass.face(
            leaf(a, -1),
            leaf(a, 1),
            leaf(b, 1),
            leaf(b, -1),
            rgb('#225546').lerp(green, a),
            rgb('#225546').lerp(green, b),
          )
        }
      }
    }
  return { rocks, grass, roof }
}

function air(uniforms: Record<string, T.IUniform>, id: Species) {
  const geometry = new T.BufferGeometry()
  const bubble: number[] = [],
    { range: r } = random(348 + id)
  // A few wandering grains in the light and air escaping the water plants.
  for (let j = 0; j < 268; j++) bubble.push(r(-2.28, 2.28), r(0, 1), r(-2.92, 0.87))
  for (let j = 0; j < 42; j++) bubble.push((j % 2 ? 1 : -1) * r(0.73, 0.94), r(0, 1), r(-0.87, 0.58))
  geometry.setAttribute('position', new T.Float32BufferAttribute(bubble, 3))
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /*glsl*/ `
      uniform float at,px;
      varying float opacity,lit;
      void main(){
        vec3 q=position;
        float seed=fract(position.x*319.753+311.7*q.z);
        lit=step(.73,abs(q.x))*step(abs(q.x),.95)*step(-.88,q.z);
        q.y=-.58+1.16*fract(position.y+at*mix(.018+.057*seed,.14+.125*seed,lit));
        q.x+=.082*sin(5.*q.y+q.z+at*.79)+.04*cos(at*1.17+q.y*13.);
        opacity=(.55-abs(q.y))*(.44+.32*seed+.22*cos(2.3*at+q.x*46.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
        gl_PointSize=clamp(px*(.003+seed*.005+lit*seed*.027)/gl_Position.w,1.,20.);
      }
    `,
    fragmentShader: /*glsl*/ `
      varying float opacity,lit;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float d=length(q);
        float ring=1.-smoothstep(.02,.12,abs(d-.36));
        float spot=1.-smoothstep(.06,.17,length(q+vec2(.15,.14)));
        float white=mix(1.-smoothstep(.02,.51,d),.77*ring+2.26*spot,lit);
        gl_FragColor=vec4(.86,.98,1.,max(0.,opacity)*white);
      }
    `,
  })
  const grains = new T.Points(geometry, material)
  grains.name = 'Air among the stems'
  grains.frustumCulled = false
  return grains
}

export class RiverStudy {
  readonly scene = new T.Scene()
  readonly eye = new T.PerspectiveCamera(30, 1, 0.05, 19)
  private readonly mount = new T.Group()
  private readonly fish: Swimmer
  private readonly resources = new Set<{ dispose: () => void }>()
  private readonly at = { value: 0 }
  private readonly px = { value: 1 }
  private readonly size = new T.Vector2()
  private readonly axis = P()
  private active = true
  private time = 0
  private lastAspect = 0
  private spin = -0.125
  private roll = -0.038
  private pulse = 0
  yaw = this.spin
  tilt = this.roll
  hold = false
  paused = false
  constructor(
    art: Painter,
    private id: Species,
  ) {
    const { scene } = this
    const colors = [
      ['#70d1c7', '#134454', '#ffdfa7'],
      ['#54a6b4', '#0b2941', '#8dded3'],
      ['#9bce91', '#24454a', '#ffe19f'],
      ['#306197', '#051330', '#6592ef'],
    ][id].map((c) => rgb(c))
    const u = {
      at: this.at,
      px: this.px,
      moon: { value: Number(id === 3) },
      shallow: { value: colors[0] },
      deep: { value: colors[1] },
      beam: { value: colors[2] },
    }
    const own = <V extends { dispose: () => void }>(item: V) => {
      this.resources.add(item)
      return item
    }
    scene.background = colors[1]
    const haze = new T.Mesh(
      new T.SphereGeometry(11, 30, 18),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: u,
        vertexShader:
          'varying vec3 locus;void main(){locus=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: light + 'varying vec3 locus;void main(){gl_FragColor=vec4(mist(locus),1.);}',
      }),
    )
    scene.add(haze)
    scene.name = 'Just below the surface'
    scene.add(this.mount)
    const basin = cutBank(id)
    for (const [piece, name, variation] of [
      [basin.rocks, 'Moss and gravel', 'BED'],
      [basin.grass, 'Water crowfoot', 'STREAMER'],
      [basin.roof, 'Surface', 'SKIN'],
    ] as const) {
      const shader = new T.ShaderMaterial({
        defines: { [variation]: 1 },
        uniforms: u,
        vertexShader: stoneVertex,
        fragmentShader: stoneFragment,
        side: T.DoubleSide,
      })
      piece.end(shader, scene, name, false)
    }
    const swimmer = (this.fish = new Swimmer(id, { art, own, group: this.mount }))
    const ink = swimmer.mesh.material as T.ShaderMaterial
    Object.assign(ink.uniforms, u)
    ink.defines = { SPECIMEN: 1 }
    ink.fragmentShader = flank
    ink.transparent = false
    swimmer.mesh.renderOrder = 0
    this.mount.name = 'Study of a ' + swimmer.mesh.name
    scene.add(air(u, id))
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        own(o.geometry)
        own(o.material)
      }
    })
  }
  look(yaw: number, tilt: number) {
    // Use the nearer side of a full turn when using Home or tapping.
    if (yaw === 0 && tilt === 0) this.spin = Math.atan2(sin(this.spin), cos(this.spin))
    this.yaw = yaw
    this.tilt = tilt
    this.active = true
    this.pulse = 0.28
  }
  draw(renderer: T.WebGLRenderer, finish: Finish, delta: number, still: boolean) {
    const aspect = innerWidth / innerHeight
    renderer.getDrawingBufferSize(this.size)
    if ((still || this.paused) && !this.active && this.lastAspect === aspect && this.px.value === this.size.y)
      return
    this.active = false
    this.lastAspect = aspect
    this.px.value = this.size.y
    const dt = still || this.paused ? 0 : delta
    this.time += dt
    const t = this.time
    this.at.value = t
    const enter = still ? 1 : smooth(0.02, 0.96, t)
    const ease = still ? 1 : 1 - Math.exp(-dt * (this.hold ? 24 : 12))
    this.spin = mix(this.spin, this.yaw, ease)
    this.roll = mix(this.roll, this.tilt, ease)
    this.pulse = Math.max(0, this.pulse - dt)
    const drift = still ? 0 : 1
    const { eye, id, fish } = this
    const center = id === 3 ? 0.096 : id === 0 ? 0.032 : 0.018
    const scale = id === 3 ? 0.953 : 1
    const depth = 2.94
    const height = Math.max(innerHeight < 440 ? 1.19 : 1.04, 1.392 / aspect)
    eye.aspect = aspect
    eye.fov = (360 / PI) * Math.atan((height * 0.5) / depth)
    eye.position.set(
      0.06 * sin(this.spin) + 0.035 * sin(0.61 * t),
      0.045 * cos(0.57 * t) + 0.09 * this.roll + 0.17 * (1 - enter),
      depth + 0.49 * (1 - enter),
    )
    eye.lookAt(0, innerHeight < 440 ? -0.061 : -0.018, 0)
    eye.updateProjectionMatrix()
    eye.updateMatrixWorld()
    this.mount.rotation.set(
      this.roll - 0.054 * sin(1.62 * t),
      this.spin + 0.064 * sin(1.19 * t) - 0.32 * (1 - enter),
      0.032 * sin(1.26 * t),
      'YXZ',
    )
    this.mount.scale.setScalar(scale)
    const offset = this.axis.set(center, 0, 0).applyQuaternion(this.mount.quaternion)
    this.mount.position.set(
      offset.x + 0.027 * sin(t * 1.11) - 0.53 * (1 - enter),
      0.022 * sin(1.7 * t),
      offset.z + 0.021 * sin(t * 1.13),
    )
    const pace = [6.71, 8.14, 4.52, 3.94][id]
    fish.bend(t * pace + 0.2 * id, drift * (0.48 + 0.14 * cos(t * 2.17) + this.pulse + 1.13 * (1 - enter)), 1)
    const u = finish.u
    const room = u.room.value,
      night = u.night.value,
      iris = u.throughGlass.value
    try {
      // Reuse the valley's current AA, contact shading and light rolloff.
      // The suspended telescope and the dry-land sun must not affect this lens.
      u.room.value = 1
      u.night.value = Number(id === 3)
      u.throughGlass.value = 0
      renderer.info.reset()
      finish.draw(renderer, this.scene, eye)
    } finally {
      u.room.value = room
      u.night.value = night
      u.throughGlass.value = iris
    }
  }
  dispose() {
    this.resources.forEach((o) => o.dispose())
    this.resources.clear()
    this.scene.clear()
  }
}

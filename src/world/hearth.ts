import * as T from 'three'
import { random, smooth, toWorld, plans, places, TAU } from '../geo'
import { P, Brush, rgb } from './mesh'
import type { Painter } from './shade'

const { sin, cos, PI } = Math
// Coordinates in metres relative to the Fire socket among the crossed logs.
// Rings share a centreline but lean at different rates. The flame tips carry
// motion up from the coals. They remain three-dimensional from both room looks.
function firebox(host: T.Group, clock: T.IUniform, breath: T.IUniform) {
  const body = new Brush()
  const { range: r } = random(1417)
  const up = P(0, 1, 0)
  const n = 10,
    steps = 13
  for (let i = 0; i < 18; i++) {
    const core = i > 11,
      high = i < 6
    const x = ((i % 6) - 2.5) * 0.128 + r(-0.039, 0.039)
    const z = (high ? -0.162 : core ? 0.102 : -0.024) + r(-0.061, 0.061)
    const origin = -0.125 + r(-0.022, 0.023)
    const taper = 1 - Math.abs(x) * 0.66
    const length = (high ? r(0.644, 0.861) : core ? r(0.225, 0.39) : r(0.402, 0.682)) * taper
    const rad = high ? r(0.099, 0.176) : core ? r(0.064, 0.103) : r(0.081, 0.139)
    const shift = r(0, TAU),
      inward = -0.55 * x + r(-0.111, 0.116)
    const start = body.size
    for (let j = 0; j <= steps; j++) {
      const v = j / steps
      const radius = rad * (0.59 + 0.71 * sin(PI * v ** 0.79)) * (1 - v ** 1.19) + 0.0007
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + v * 2.3
        const pos = P(x + inward * v * v + cos(a) * radius, origin + length * v, z + sin(a) * radius * 0.73)
        body.add(
          pos,
          up,
          rgb(0).setRGB(shift, core ? 1 : 0, (high ? 0.79 : 0.4) + 0.12 * sin(shift)),
          v,
          k / n,
        )
        if (j > 0) {
          const a = start + (j - 1) * n + k,
            b = start + (j - 1) * n + ((k + 1) % n)
          body.idx.push(a, a + n, b + n, a, b + n, b)
        }
      }
    }
  }
  const mat = new T.ShaderMaterial({
    uniforms: { clock, breath },
    transparent: true,
    depthWrite: false,
    vertexShader: /*glsl*/ `
   attribute vec3 color;
   uniform float clock,breath;
   varying float height,seed,core;
   varying vec3 point;
   void main(){
    float s=color.x;
    float v=uv.x;
    float t=clock*(4.77+.27*s);
    float g=t+s-6.6*v;
    float wave=.54*sin(g)+.31*cos(1.24*g-4.23*v)+.15*cos(2.36*g+v);
    float swell=.116*cos(t+s)+.088*sin(t*.38+s*9.1)+.071*sin(g+1.);
    vec3 q=position;
    q.x+=v*(wave*.115+.048*sin(clock*3.4-5.6*v)+.065*breath);
    q.z+=v*(.049*sin(g+s)-.046*breath);
    q.y+=v*color.z*(swell+.19*breath);
    vec4 w=modelMatrix*vec4(q,1.);
    point=w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
    height=v;
    seed=s;
    core=color.y;
   }`,
    fragmentShader: /*glsl*/ `
   uniform float clock,breath;
   varying float height,seed,core;
   varying vec3 point;
   void main(){
    vec3 N=normalize(cross(dFdx(point),dFdy(point)));
    float front=abs(dot(N,normalize(cameraPosition-point)));
    float pulse=cos(clock*4.6+seed*.8-10.*height);
    float hot=clamp(.212+front*.282+core*.139+.113*breath+sin(seed*3.)*.078+.043*pulse
           +.47*sin(height*3.89)-.44*height,0.,1.);
    vec3 ember=vec3(1.13,.067,.004);
    vec3 gold=vec3(1.81,.51,.023);
    vec3 c=mix(ember,gold,smoothstep(.07,.66,hot));
    c=mix(c,vec3(2.05,1.37,.37),smoothstep(.59,.98,hot));
    float fade=(1.-smoothstep(.72,1.01,height))*smoothstep(.01,.18,height);
    gl_FragColor=vec4(c,fade*(.47+.46*front));
   }`,
  })
  const mesh = body.end(mat, host, 'Flames rising from the logs', false)!
  mesh.renderOrder = 6
  // Faceted coals shed individual sparks which slow, bend and burn out.
  const ash = new Brush()
  for (let i = 0; i < 56; i++) {
    const pos = P(r(-0.35, 0.35), r(-0.128, -0.085), r(-0.06, 0.196))
    const size = r(0.0021, 0.0084)
    ash.rock(
      rgb(0).setRGB(r(0, 1), r(0, 1), i < 39 ? 1 : 0),
      pos.x,
      pos.y,
      pos.z,
      size,
      size * r(1.21, 2.53),
      size,
      undefined,
      0,
      0,
    )
  }
  const spark = ash.end(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock, breath },
      blending: T.AdditiveBlending,
      vertexShader: /*glsl*/ `
   attribute vec3 color;
   uniform float clock,breath;
   varying float bright;
   void main(){
    float p=color.x;
    float v=fract(clock*(.53+.61*p)+color.y);
    vec3 pos=position;
    pos.y+=(1.-pow(1.-v,1.45))*(.48+.377*color.y+.18*breath);
    pos.x+=v*(.078*cos(5.*clock+17.*p)+.041*cos(14.*clock+v*2.)-.139*position.x+.12*breath);
    pos.z+=v*(.09*sin(clock*1.17+4.*p)+.1*color.y);
    bright=smoothstep(.012,.124,v)*(1.-smoothstep(.57,.989,v))*mix(.76,breath,color.z);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
   }`,
      fragmentShader: `varying float bright;void main(){gl_FragColor=vec4(1.98,.49,.056,bright);}`,
    }),
    host,
    'Sparks on the updraft',
    false,
  )!
  spark.renderOrder = 7
}

// Two cherrywood boards close around a common hinge. The leather is drawn
// between the moving edges of the boards, including the inner pleat.
function bellows(host: T.Group, p: Painter) {
  const tool = new T.Group()
  tool.name = 'Cherrywood bellows'
  tool.position.set(-0.364, -0.111, 0.351)
  host.add(tool)
  const ink = p.ink('INSIDE HOUSE')
  const mouth = new Brush()
  mouth.bar('#ac682d', P(0.011, 0.014, 0), P(0.153, 0.039, -0.136), 0.032, 0.032, 10)
  mouth.bar('#ce9651', P(0.121, 0.035, -0.109), P(0.149, 0.039, -0.133), 0.044, 0.044, 10)
  mouth.bar('#744121', P(0, 0, -0.069), P(0, 0, 0.069), 0.036, 0.036, 8)
  mouth.end(ink, tool, 'Brass nozzle', false)
  const profile = [
    [-0.01, 0.053],
    [-0.109, 0.092],
    [-0.233, 0.116],
    [-0.331, 0.128],
    [-0.401, 0.107],
    [-0.45, 0.066],
    [-0.47, 0.022],
  ]
  const seam = [
    ...profile,
    ...profile
      .slice()
      .reverse()
      .map(([x, w]) => [x, -w]),
  ].map(([x, z]) => P(x, 0, z))
  const boards = [-1, 1].map((side) => {
    const plank = new Brush()
    const at = (i: number, f: number) => seam[i].clone().add(P(0, side * f))
    for (let i = 0; i < seam.length; i++) {
      const j = (i + 1) % seam.length
      plank.face(at(i, 0.019), at(j, 0.019), at(j, 0), at(i, 0), '#d58f48', '#6b2f26')
      plank.face(P(-0.239, side * 0.019, 0), at(i, 0.019), at(j, 0.019), null, '#6b392e', '#9d4f22')
      plank.face(P(-0.239, 0, 0), at(i, 0), at(j, 0), null, '#452527')
      if (i > 0 && i < 6) plank.rock('#f3b74b', seam[i].x, 0.01 * side, seam[i].z, 0.009, 0.011, 0.007)
    }
    plank.box('#783422', -0.531, 0.006 * side, 0, 0.195, 0.04, 0.06)
    plank.box('#c89756', -0.574, 0.006 * side, 0, 0.031, 0.045, 0.064)
    plank.box('#452833', -0.631, 0.006 * side, 0, 0.059, 0.046, 0.083)
    plank.rock('#e2ae48', -0.312, side * 0.021, 0, 0.086, 0.008, 0.086, undefined, 1)
    plank.rock('#20515c', -0.312, side * 0.026, 0, 0.069, 0.008, 0.069, undefined, 1)
    const out = plank.end(ink, tool, side > 0 ? 'Upper handle' : 'Lower handle', false)!
    out.position.y = side * 0.018
    return out
  })
  const leather = new Brush(),
    N = seam.length
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < N; i++) {
      const edge = seam[i],
        k = j * N + i,
        l = j * N + ((i + 1) % N)
      leather.add(edge, P(0, 0, Math.sign(edge.z)), rgb(j % 2 ? '#c65232' : '#44191b'))
      if (j) leather.idx.push(k - N, l - N, l, k - N, l, k)
    }
  const fold = leather.end(ink, tool, 'Accordion leather', false)!
  const attr = fold.geometry.getAttribute('position') as T.BufferAttribute
  let last = -1
  const v = P(),
    a = P(),
    b = P()
  return (press: number) => {
    if (press === last) return
    last = press
    const [lower, upper] = boards
    lower.rotation.z = 0.079
    upper.rotation.z = -0.55 + press * 0.543
    for (let i = 0; i < N; i++) {
      const edge = seam[i]
      a.copy(edge).applyQuaternion(lower.quaternion).add(lower.position)
      b.copy(edge).applyQuaternion(upper.quaternion).add(upper.position)
      for (let j = 0; j < 5; j++) {
        v.lerpVectors(a, b, j / 4)
        if (j % 2) {
          v.z += Math.sign(edge.z) * (0.016 + 0.014 * press)
          v.x += Math.min(0.045, Math.abs(edge.x) * 0.2) * Math.sign(edge.x + 0.28) * 0.4
        }
        attr.setXYZ(j * N + i, v.x, v.y, v.z)
      }
    }
    attr.needsUpdate = true
    fold.geometry.computeVertexNormals()
    fold.geometry.computeBoundingSphere()
  }
}

export class Hearth {
  readonly root = new T.Group()
  readonly breath = { value: 0 }
  crackle = 0
  private lamp
  private boards
  private began = -8
  private steady = false
  private fixed = false
  constructor(p: Painter) {
    const { root } = this
    root.name = 'Hearth · cherrywood and brass'
    root.position.set(...toWorld('cottage', plans.cottage.inside!.anchors.Fire))
    root.rotation.y = places.cottage.house[3]
    p.scene.add(root)
    this.lamp = p.lamp(toWorld('cottage', [-1.72, 0.73, -4.24]), 0.94, true)
    this.boards = bellows(root, p)
    firebox(root, p.uniforms.clock, this.breath)
  }
  puff(t: number, still: boolean) {
    if (!still && t - this.began < 1.06) return false
    this.began = t
    this.fixed = still
    this.steady = still && !this.steady
    return true
  }
  update(t: number, inside: boolean, still: boolean) {
    this.root.visible = inside
    if (!inside) {
      this.lamp.power = this.crackle = 0
      this.began = -8
      this.steady = this.fixed = false
      return
    }
    if (this.fixed !== still) {
      this.began = -8
      this.fixed = still
      this.steady = false
    }
    const age = t - this.began
    this.crackle = still
      ? 0
      : smooth(0.29, 0.44, age) * (1 - smooth(0.44, 0.81, age)) * (0.81 + 0.23 * cos(32 * age))
    const press = still ? Number(this.steady) : smooth(0.02, 0.27, age) * (1 - smooth(0.33, 0.96, age))
    this.boards(press)
    const fuel = (this.breath.value = still
      ? press * 0.92
      : smooth(0.086, 0.38, age) * (1 - smooth(0.46, 1.54, age)))
    const f = 0.079 * sin(t * 8) + 0.046 * sin(t * 16.2) + 0.033 * cos(t * 11.24)
    this.lamp.power = 0.83 + f + 0.52 * fuel
    return fuel
  }
}

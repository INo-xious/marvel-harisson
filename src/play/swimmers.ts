import * as T from 'three'
import { Brush, P, rgb } from '../world/mesh'
import { TAU, random } from '../geo'
import type { SceneView } from './views'
import type { Species } from './model'

// Body axes run from caudal peduncle toward the lips. Keep the pivot near the
// leading edge of the gill cover so the mouth can stay at the end of the line.
const profiles = [
  {
    depth: 0.134,
    girth: 0.093,
    back: '#663d2d',
    side: '#d06b31',
    belly: '#ffe7a3',
    fins: '#ae4428',
    stripe: '#fbc264',
  },
  {
    depth: 0.144,
    girth: 0.101,
    back: '#235b51',
    side: '#6f9574',
    belly: '#ffe5be',
    fins: '#ad6348',
    stripe: '#ee9273',
  },
  {
    depth: 0.198,
    girth: 0.119,
    back: '#934a1d',
    side: '#ed8f28',
    belly: '#ffec96',
    fins: '#bd4d15',
    stripe: '#ffd451',
  },
  {
    depth: 0.141,
    girth: 0.097,
    back: '#748496',
    side: '#c8d7e3',
    belly: '#fffbea',
    fins: '#8398c4',
    stripe: '#fff2bc',
  },
] as const

const sampleX = [-0.31, -0.247, -0.17, -0.065, 0.055, 0.164, 0.25, 0.32, 0.389, 0.451, 0.48]
const rad = [0.29, 0.34, 0.62, 0.85, 1, 0.96, 0.83, 0.71, 0.56, 0.29, 0.09]
const breadth = [0.2, 0.3, 0.46, 0.76, 0.92, 1, 0.99, 0.84, 0.63, 0.4, 0.14]
function fishShape(id: Species) {
  const b = new Brush()
  const p = profiles[id],
    r = random(420 + id)
  const n = 14
  const center = (k: number) => 0.009 * Math.sin(k * 0.64) + (id === 2 ? 0.03 * Math.sin(k * 0.37) : 0)
  const ring = (i: number, a: number) =>
    P(sampleX[i], center(i) + rad[i] * p.depth * Math.cos(a), breadth[i] * p.girth * Math.sin(a))
  function tint(i: number, a: number) {
    const c = Math.cos(a)
    const young = i < 8
    const base = c > 0.33 ? p.back : c < -0.34 ? p.belly : p.side
    const to = c > 0.33 ? p.side : c < -0.34 ? p.side : p.stripe
    const u = c > 0.33 ? (1 - c) * 0.95 : c < -0.34 ? 1 + c : young ? 0.55 : 0.24
    return rgb(base).lerp(rgb(to), u).multiplyScalar(r.range(0.89, 1.15))
  }
  for (let i = 0; i < sampleX.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = (j * TAU) / n,
        c = ((j + 1) * TAU) / n
      b.face(
        ring(i, a),
        ring(i, c),
        ring(i + 1, c),
        ring(i + 1, a),
        tint(i, (a + c) * 0.5),
        tint(i + 1, (a + c) * 0.5),
      )
    }
  }
  const edge = P(0.482, center(10), 0)
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n,
      next = ((i + 1) * TAU) / n
    b.face(edge, ring(10, a), ring(10, next), null, i < 4 || i >= 10 ? p.side : p.belly)
    b.face(P(-0.341, 0, 0), ring(0, next), ring(0, a), null, tint(0, (a + next) * 0.5))
  }
  function surface(u: number, angle: number, sgn: number, extra = 0.002) {
    const i = Math.floor(u),
      t = u - i
    const k = (angle * n) / TAU,
      j = Math.floor(k)
    const at = (index: number) => ring(index, (j * TAU) / n).lerp(ring(index, ((j + 1) * TAU) / n), k - j)
    const f = at(i).lerp(at(i + 1), t)
    f.y += Math.cos(angle) * extra
    f.z = sgn * (f.z + Math.sin(angle) * extra)
    return f
  }
  // Fin rays fan out from the base instead of sliding over a stretched image.
  function fin(a: T.Vector3, ps: T.Vector3[], color: string, dark: string) {
    for (let i = 1; i < ps.length; i++) {
      const x = ps[i - 1],
        y = ps[i]
      const v = x.clone().lerp(y, 0.885)
      const wash = rgb(color, r.range(0.83, 1.09)),
        ray = rgb(color).lerp(rgb(dark), 0.71)
      // A narrow bony ray and a wider membrane share an edge. Splitting
      // halfway out lets the tip lag a stroke without detaching the root.
      const mid = (tip: T.Vector3) => a.clone().lerp(tip, 0.56)
      const X = mid(x),
        V = mid(v),
        Y = mid(y)
      b.face(a, X, V, null, wash)
      b.face(a, V, Y, null, ray)
      b.face(X, x, v, V, wash, rgb(color, 1.18))
      b.face(V, v, y, Y, ray, rgb(ray, 1.13))
    }
  }
  const tail =
    id === 0
      ? [
          [-0.54, 0.132],
          [-0.51, 0.08],
          [-0.457, 0.043],
          [-0.413, 0.009],
          [-0.456, -0.039],
          [-0.51, -0.082],
          [-0.55, -0.141],
        ]
      : id === 1
        ? [
            [-0.505, 0.128],
            [-0.515, 0.078],
            [-0.5, 0.035],
            [-0.49, 0],
            [-0.494, -0.047],
            [-0.52, -0.084],
            [-0.51, -0.126],
          ]
        : id === 2
          ? [
              [-0.515, 0.17],
              [-0.516, 0.1],
              [-0.479, 0.053],
              [-0.444, -0.01],
              [-0.478, -0.063],
              [-0.528, -0.122],
              [-0.532, -0.17],
            ]
          : [
              [-0.689, 0.144],
              [-0.604, 0.074],
              [-0.55, 0.028],
              [-0.482, -0.012],
              [-0.543, -0.06],
              [-0.636, -0.133],
              [-0.712, -0.128],
            ]
  fin(
    P(-0.228, 0, 0),
    [
      P(-0.315, 0.035, 0),
      ...tail.map(([x, y]) => P(x, y, 0.025 * Math.sin(x * 12 + y * 15))),
      P(-0.315, -0.037, 0),
    ],
    p.fins,
    p.back,
  )
  const dorsalScale = id === 2 ? 1.32 : 1
  const dorsal = P(0.07, p.depth * 0.8, 0)
  const crown = [
    [-0.169, 0.09],
    [-0.202, 0.149],
    [-0.176, 0.153],
    [-0.16, 0.18],
    [-0.127, 0.177],
    [-0.1, 0.208],
    [-0.072, 0.203],
    [-0.035, 0.229],
    [0.02, 0.18],
    [0.092, 0.11],
  ]
  fin(
    dorsal,
    crown.map(([x, y]) => P(x, y * dorsalScale, 0)),
    p.fins,
    p.back,
  )
  if (id === 1)
    fin(
      P(-0.24, 0.038, 0),
      [P(-0.26, 0.04, 0), P(-0.247, 0.086, 0), P(-0.23, 0.073, 0), P(-0.22, 0.048, 0)],
      p.side,
      p.back,
    )
  for (const sign of [-1, 1]) {
    // Hand-shaped scales use the contour on that side of the fish, even on
    // the rounder sun carp. Trout spots follow the same section interpolation.
    if (id === 1) {
      // Flat pigment follows the curve of the skin. A fan uses the same
      // cross sections as the flank to avoid detached beads on bends.
      function spot(u: number, a: number, size: number, ink: string, offset: number) {
        const p = surface(u, a, sign, offset)
        const normal = P(0, Math.cos(a), sign * Math.sin(a)).normalize()
        let last: T.Vector3 | undefined
        for (let i = 0; i <= 8; i++) {
          const angle = (i * TAU) / 8
          const edge = surface(u + size * 10 * Math.cos(angle), a + size * 9 * Math.sin(angle), sign, offset)
          if (last) b.face(p, last, edge, null, ink, undefined, normal)
          last = edge
        }
      }
      for (let j = 0; j < 45; j++) {
        const u = r.range(1.6, 6.3),
          a = r.range(0.39, 1.78)
        const v = 0.005 + r.next() * 0.008
        spot(u, a, v, j % 4 ? '#193932' : '#ffdfb1', 0.0019)
        if (j % 4 === 0) spot(u, a, v * 0.62, '#d64429', 0.0028)
      }
    } else {
      for (let j = 0; j < 5; j++)
        for (let k = 0; k < 11; k++) {
          const u = 1.84 + k * 0.395 + (j % 2) * 0.18,
            a = 0.43 + j * 0.28
          const A = surface(u, a, sign),
            B = surface(u + 0.19, a + 0.17, sign),
            C = surface(u + 0.38, a, sign),
            D = surface(u + 0.19, a - 0.12, sign)
          const base = id === 3 && k % 5 === j % 3 ? '#ebc25c' : j < 2 ? p.back : p.side
          b.face(A, B, C, D, rgb(base, r.range(0.91, 1.33)), rgb(p.stripe, r.range(0.55, 0.95)))
        }
    }
    // Paired fins, gill seams, eyes with an iris rim and a small catchlight.
    const z = sign * p.girth
    const long = id === 3 ? 1.55 : 1
    fin(
      P(0.202, -0.026, z * 0.94),
      [
        P(0.12, -0.05, z * 1.21),
        P(0.047, -0.072, z * 1.49),
        P(0.019, -0.103 * long, z * 1.8),
        P(0.044, -0.132 * long, z * 1.84),
        P(0.094, -0.117 * long, z * 1.65),
        P(0.165, -0.055, z * 1.22),
      ],
      p.fins,
      p.back,
    )
    fin(
      P(-0.066, -p.depth * 0.6, z * 0.32),
      [
        P(-0.184, -0.091, z * 0.67),
        P(-0.201, -0.151 * long, z * 0.82),
        P(-0.165, -0.157 * long, z * 0.9),
        P(-0.143, -0.107, z * 0.68),
      ],
      p.fins,
      p.back,
    )
    const seam = [0.36, 0.7, 1.14, 1.51, 1.88, 2.31, 2.6].map((a) =>
      surface(6.54 - 0.64 * Math.sin(a), a, sign, 0.004),
    )
    b.limb(
      p.back,
      seam,
      seam.map(() => 0.004),
      5,
    )
    const eye = surface(7.27, 1.077, sign, -0.002)
    const normal = P(0.34, 0.35, sign).normalize()
    const pose = new T.Quaternion().setFromUnitVectors(P(0, 0, sign), normal)
    const iris = (color: string, d: number, w: number, h: number, r: number, dx = 0, dy = 0) => {
      const point = P(dx, dy, 0).applyQuaternion(pose).addScaledVector(normal, d).add(eye)
      b.rock(color, point.x, point.y, point.z, w, h, r, pose, 1)
    }
    iris(p.back, -0.002, 0.041, 0.041, 0.013)
    iris(id === 3 ? '#b4cfe0' : id === 1 ? '#e8aa5e' : '#fbc664', 0.002, 0.036, 0.036, 0.012)
    iris('#101921', 0.008, 0.026, 0.027, 0.011, 0.003)
    iris('#fff9de', 0.018, 0.006, 0.006, 0.002, 0.011, 0.009)
    iris('#92bdc1', 0.016, 0.003, 0.003, 0.001, -0.006, -0.006)
    const lip = [
      P(0.483, center(10) + 0.001, 0),
      surface(9.95, 1.493, sign, 0.002),
      surface(9.14, 1.6, sign, 0.002),
      surface(8.69, 1.69, sign, 0.002),
      surface(8.23, 1.765, sign, 0.002),
      surface(id === 1 ? 7.36 : 7.93, 1.84, sign, 0.002),
    ]
    b.limb(
      id === 3 ? '#334869' : '#5b3021',
      lip,
      [0.0029, 0.0033, 0.0035, 0.0038, 0.0032, 0.0017],
      7,
      0,
      0,
      0,
    )
    if (id === 2 || id === 3)
      b.limb(
        '#ecba70',
        [
          surface(9.14, 1.76, sign),
          P(0.47, -0.031, 0.057 * sign),
          P(0.457, -0.076, 0.074 * sign),
          P(0.428, -0.113, 0.091 * sign),
        ],
        [0.004, 0.0038, 0.0021, 0.0008],
        5,
      )
  }
  return b
}

export class Swimmer {
  readonly mesh: T.Mesh
  // In Moth's mouth the leading portion tucks behind the lips, while
  // the exposed tail keeps its original size, spots and flick.
  readonly bite = { value: 1 }
  private readonly phase = { value: 0 }
  private readonly swing = { value: 1 }
  private readonly lift = { value: 0 }
  constructor(
    public id: Species,
    view: Pick<SceneView, 'own' | 'art' | 'group'>,
  ) {
    const material = view.own(
      new T.ShaderMaterial({
        uniforms: { bite: this.bite, phase: this.phase, swing: this.swing, lift: this.lift, night: view.art.uniforms.night },
        vertexShader: `
      attribute vec3 color;
      varying vec3 paint;
      varying vec3 n;
      varying vec3 p;
      uniform float phase,swing,bite;
      void main(){
        vec3 q=position;
        #ifdef SPECIMEN
          // The leading edge is attached at the shoulder. The tips sweep
          // away and back while the body holds station in the current.
          float paddle=smoothstep(.108,.166,abs(q.z))*(1.-smoothstep(-.035,.015,q.y));
          float beat=phase*1.26+q.x*6.4+q.z;
          q.z+=sign(q.z)*sin(beat)*.039*paddle;
          q.x+=.021*cos(beat)*paddle;
          q.y+=.021*sin(beat-.4)*paddle;
          // A breath lifts the operculum just before the next fin stroke.
          float gill=smoothstep(.1,.215,q.x)*(1.-smoothstep(.23,.31,q.x));
          q.z*=1.+.061*gill*(.5+.5*sin(phase*.86+q.y*6.));
          float jaw=smoothstep(.35,.49,q.x)*(1.-smoothstep(-.034,.0,q.y));
          q.y-=jaw*.013*pow(.5+.5*sin(phase*.86+.51),3.);
        #endif
        float tail=clamp(.42-q.x,0.,1.2);
        float s=phase+q.x*5.55;
        q.z+=sin(s)*tail*tail*swing*.22;
        q.y+=sin(s*.77+1.48)*tail*.014*swing;
        if(bite<.59){
          q.yz*=1.-smoothstep(bite-.085,bite,q.x);
          q.x=min(bite,q.x);
        }
        vec3 norm=normal;
        norm.x-=norm.z*.22*swing*(5.55*tail*tail*cos(s)-2.*tail*sin(s));
        n=normalize(mat3(modelMatrix)*norm);
        paint=color;
        vec4 world=modelMatrix*vec4(q,1.);
        p=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
        fragmentShader: `
      varying vec3 paint;
      varying vec3 n;
      varying vec3 p;
      uniform float night,lift;
      void main(){
        vec3 normal=normalize(n);
        vec3 eye=normalize(cameraPosition-p);
        vec3 sun=normalize(vec3(-.66,.75,.48));
        vec3 halfWay=normalize(eye+sun);
        float lambert=max(dot(normal,sun),0.);
        float shine=pow(max(0.,dot(normal,halfWay)),22.);
        float edge=pow(1.-clamp(abs(dot(eye,normal)),0.,1.),3.);
        vec3 col=paint*(.69+.5*lambert)+vec3(.14,.13,.09)*edge+shine*.42;
        col*=1.-night*.49;
        col=mix(col*vec3(.85,1.,1.07),col,lift);
        float under=1.-smoothstep(-.075,.021,p.y);
        float glitter=sin(46.*p.x+sin(31.*p.z))*sin(27.*p.z+min(2.,p.y));
        vec3 water=mix(vec3(.045,.29,.28),vec3(.013,.051,.13),night);
        col=mix(col,col*.84+water*.29+max(0.,glitter)*.11,under);
        gl_FragColor=vec4(col,1.-under*.41);
        #include <colorspace_fragment>
      }
    `,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: true,
        forceSinglePass: true,
      }),
    )
    this.mesh = fishShape(id).end(
      material,
      view.group,
      ['Copper dace', 'Brook trout', 'Sun carp', 'Moon koi'][id],
      false,
    )!
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
  }
  bend(time: number, power: number, lift = 0) {
    this.phase.value = time
    this.swing.value = power
    this.lift.value = lift
  }
}

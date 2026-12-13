import * as T from 'three'
import { Brush, P } from './mesh'
import type { watch } from './osaka-watch'
import type { Painter } from './shade'
import { clamp } from '../geo'

// The writing face sits at the last plane in front of the lens. Observe its
// rectangle only when the layout changes. The type and scroll bar stay in
// the browser, so magnification, selection and screen readers all work.
const vertex = /*glsl*/ `
  attribute vec3 color;
  varying vec3 albedo, grainPoint, N;
  void main(){
    albedo=color;
    grainPoint=(modelMatrix*vec4(position,1.)).xyz;
    N=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const fragment = /*glsl*/ `
  uniform sampler2D stock;
  uniform vec4 page;
  uniform vec3 seal, dial;
  uniform float late, leaf;
  varying vec3 albedo, grainPoint, N;
  void main(){
    vec2 p=grainPoint.xy-page.xy;
    vec2 uv=p/page.zw;
    vec3 n=normalize(N);
    vec3 fibre=texture2D(stock,p/vec2(302.,166.)).rgb-.5;
    vec3 wash=texture2D(stock,p/1036.).rgb-.5;
    float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float d=min(min(p.x,page.z-p.x),min(p.y,page.w-p.y));
    vec3 ink=albedo;
    float gain=dot(n,normalize(vec3(-.41,.66,1.)));
    if(leaf>0.){
      // The fold next to the spine, worn edge and stray flax fibres.
      float rim=1.-smoothstep(-1.,8.+19.*wash.g,d);
      float gutter=1.-smoothstep(0.,36.,p.x);
      float gilded=exp(-abs(p.x-21.)*.118);
      vec3 surface=vec3(.993,.948,.87);
      surface+=vec3(.056,.067,.086)*smoothstep(.74,1.,gain);
      surface-=vec3(.12,.17,.23)*late*(.24+abs(uv.x-.58));
      surface+=.12*wash.r+.082*fibre.g+.064*fibre.b+.029*seed;
      surface-=vec3(.16,.37,.51)*rim*(.48+.6*wash.r);
      surface-=vec3(.22,.27,.31)*gutter+.051*(1.-gain);
      surface+=vec3(.045,.058,.081)*gilded;
      // Contact darkening beneath the dipped wax and its cord.
      vec2 toSeal=(grainPoint.xy-seal.xy+vec2(-1.4,3.1))/seal.z;
      float under=1.-smoothstep(.71,1.42,length(toSeal));
      surface*=1.-under*.30;
      if(dial.z>0.){
        vec2 v=(p-dial.xy)/dial.z;
        float inner=length(v-vec2(.027,-.048));
        float outer=length(v-vec2(.097,-.114));
        float strap=length(v-vec2(.64,1.01));
        float penumbra=.34*(1.-smoothstep(.904,1.093,inner))
          +.26*(1.-smoothstep(.87,1.28,outer))+.22*(1.-smoothstep(.02,.36,strap));
        surface*=1.-penumbra;
      }
      vec2 distance=uv-vec2(.52,.61);
      surface*=1.023-.138*dot(distance,distance);
      ink*=surface;
    }else{
      ink*=.71+.34*max(gain,0.)+fibre.r*.143+seed*.072;
      ink+=smoothstep(.57,.98,albedo.r)*.19*pow(max(gain,0.),9.);
    }
    gl_FragColor=vec4(ink,1.);
    #include <colorspace_fragment>
  }
`
const { PI, cos, sin } = Math
const brown = '#59321f',
  flax = '#e0b36f',
  gold = '#e5ad4e'
const ruby = '#8b2414',
  wine = '#5a2119'
const Z = 13

// A shaped sheet, including a shallow compression crease at the seam.
// Neighbouring leaves never have the same deckle or corner height.
function sheet(
  b: Brush,
  w: number,
  h: number,
  margin: number,
  z: number,
  paint: string,
  bend: boolean,
  phone: boolean,
) {
  const length = w + 2 * margin,
    height = h + 2 * margin
  const top = phone ? height + 5 : height
  const xs = [0, 2, 4, 9, 15, 24, 36]
  const steps = Math.max(6, Math.floor((w - 82) / 19))
  for (let i = 0; i <= steps; i++) xs.push(43 + ((length - 76) * i) / steps)
  xs.push(length - 18, length - 9, length - 4, length - 2, length)
  const ys = [0, 1, 4, 9, 18]
  const n = Math.max(6, Math.floor((h - 52) / 17))
  for (let i = 0; i <= n; i++) ys.push(25 + ((top - 50) * i) / n)
  ys.push(top - 18, top - 9, top - 4, top - 1, top)
  const rough = (k: number) => 0.57 * sin(k * 2.28 + z * 7.612) + 0.23 * sin(0.48 * k + z)
  const pos = (i: number, j: number) => {
    const x = xs[i],
      y = ys[j],
      u = x / length,
      v = y / top
    const edge = Math.min(x, length - x),
      gap = Math.min(y, top - y)
    const arc = Math.max(0, 8 - gap) ** 2 * 0.082
    const ex = Math.max(0, 1 - edge * 0.053)
    const ey = Math.max(0, 1 - gap * 0.079)
    // The short top edge reads most clearly when the page comes up on a phone.
    const wave = sin(u * 5 + 0.8) * 2.44 + sin(u * 8 + 0.3 * z) * 1.36
    const raise = bend ? 0.19 * wave - 4.14 * Math.exp(-x / 17) + sin(v * 3) * 0.58 : 0
    return P(
      x - margin + ex * (rough(j) + (u < 0.5 ? arc : -arc) + 1.74 * sin(4 * v + z * 0.64)),
      y - margin + ey * (rough(i) + (v > 0.5 ? wave : 1.74 * sin(4.3 * u + z * 0.164))),
      z + raise,
    )
  }
  let previous = xs.map((_, i) => pos(i, 0))
  for (let j = 1; j < ys.length; j++) {
    const row = xs.map((_, i) => pos(i, j))
    for (let i = 1; i < xs.length; i++) b.face(previous[i - 1], previous[i], row[i], row[i - 1], paint)
    previous = row
  }
}

// The red seal is pressed at a slight angle. Its initials use the same
// silhouette as the carver's mark on the handstamp at the post office.
function wax(b: Brush, r: number) {
  const N = 42
  const p = (i: number, rad: number, z: number) => {
    const a = (2 * PI * i) / N,
      k = rad * (0.982 + 0.041 * cos(a * 5 + 0.36) + 0.038 * sin(a * 3) + 0.017 * cos(a * 11))
    return P(k * cos(a), k * sin(a), z)
  }
  const profiles: [number, number, string][] = [
    [1.04, -2.5, wine],
    [1.01, 0.32, '#8e2916'],
    [0.956, 1.8, '#ae3016'],
    [0.902, 2.4, '#c74220'],
    [0.85, 2.28, '#b93917'],
    [0.784, 1.14, '#8f2817'],
    [0, 1.14, '#a52c16'],
  ]
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < profiles.length - 1; j++) {
      const [a, h, c] = profiles[j],
        [q, d] = profiles[j + 1]
      b.face(p(i, a * r, h), p(i + 1, a * r, h), p(i + 1, q * r, d), q ? p(i, q * r, d) : null, c)
    }
  }
  const p0 = P(-0.53, -0.43, 0),
    p1 = P(-0.43, 0.47, 0),
    p2 = P(-0.174, -0.11, 0)
  const p3 = P(0.104, 0.47, 0),
    p4 = P(0.032, -0.42, 0),
    p5 = P(0.511, 0.44, 0),
    p6 = P(0.439, -0.42, 0)
  for (const [a, c] of [
    [p0, p1],
    [p1, p2],
    [p2, p3],
    [p3, p4],
    [p5, p6],
    [P(0.049, 0, 0), P(0.48, 0.048, 0)],
  ]) {
    b.bar(
      '#ffe3a3',
      a.clone().multiplyScalar(r).setZ(2.75),
      c.clone().multiplyScalar(r).setZ(2.75),
      r * 0.139,
      1.38,
    )
  }
  for (const q of [p0, p1, p3, p4, p5, p6]) {
    b.box('#ffe6ad', q.x * r, q.y * r, 2.75, r * 0.264, r * 0.112, 1.38)
  }
}

export class LetterPaper {
  private stage = new T.Scene()
  private camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 440)
  private canvas = new T.Group()
  private mark = new T.Group()
  private board: T.ShaderMaterial
  private face: T.ShaderMaterial
  private key = ''
  private raised = 0
  private updateWatch?: ReturnType<typeof watch>
  constructor(
    art: Painter,
    private makeWatch?: typeof watch,
  ) {
    this.board = new T.ShaderMaterial({
      uniforms: {
        stock: art.uniforms.paper,
        page: { value: new T.Vector4() },
        seal: { value: P() },
        dial: { value: P() },
        late: { value: 0 },
        leaf: { value: 0 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: T.DoubleSide,
    })
    this.face = this.board.clone()
    // Share the existing paper stock. Disposing this object must not
    // discard the landscape's colour atlas.
    this.face.uniforms = { ...this.board.uniforms, leaf: { value: 1 } }
    this.stage.add(this.canvas)
    this.camera.position.z = 324
  }
  private empty() {
    this.canvas.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    this.updateWatch = undefined
    this.mark.clear()
    this.canvas.clear()
  }
  fit(root: HTMLElement) {
    const bounds = root.querySelector('.folio-sheet')!.getBoundingClientRect()
    const logo = root.querySelector('.folio-toggle')!.getBoundingClientRect()
    const w = bounds.width,
      h = bounds.height,
      x = bounds.x,
      y = innerHeight - bounds.bottom
    const phone = x < 20,
      small = phone || innerHeight < 540
    // Only give a watch the unused paper after the last line. The reading
    // column can wrap differently with Japanese type or browser zoom.
    const contact =
      this.makeWatch && !root.classList.contains('folio-open') ? root.querySelector('.folio-contact') : null
    const blank = contact ? bounds.bottom - contact.getBoundingClientRect().bottom : 0
    const dial = blank < 127 ? 0 : Math.min(w * 0.117, blank * 0.318, 82)
    const key = [innerWidth, innerHeight, w, h, x, y, logo.x, logo.top, logo.height, dial, blank].join()
    if (key === this.key) return
    this.key = key
    this.empty()
    this.camera.right = innerWidth
    this.camera.top = innerHeight
    this.camera.updateProjectionMatrix()
    this.canvas.position.set(x, y, 0)
    this.board.uniforms.page.value.set(x, y, w, h)
    const b = new Brush()
    // Five separate edges sit inside a waxed green binding.
    for (const [width, z, c] of [
      [16, -12, '#35201a'],
      [15, -10, '#173a32'],
      [11, -9, '#b07a39'],
      [10, -8, '#225143'],
      [7, -5, '#563221'],
      [6, -4, '#d5aa6b'],
      [4.7, -2, '#93653a'],
      [3.6, 1, '#edc490'],
      [1.65, 3, '#865829'],
    ] as const) {
      sheet(b, w, h, width, z, c, false, phone)
    }
    b.end(this.board, this.canvas, 'Trimmed leaves and green cloth', false)
    sheet(b, w, h, 0, Z, '#fff2d2', true, phone)
    b.end(this.face, this.canvas, 'Laid linen paper', false)
    // The binding stitches pass through paired holes in the margin.
    if (!phone) {
      const n = Math.max(2, Math.round(h / 137))
      for (let j = 0; j < n; j++) {
        const centre = (h * (j + 0.49)) / n
        for (const k of [-1, 1]) {
          const y0 = centre + k * 6.6
          b.pole(brown, 10, y0, Z + 0.9, 3.17, 1.55, 14, [PI / 2, 0, 0])
          b.pole('#6c421a', 10, y0, Z + 1.4, 1.91, 1.64, 12, [PI / 2, 0, 0])
          b.limb(
            flax,
            [
              P(10, y0, Z + 1.92),
              P(9, y0, Z + 4.26),
              P(0.3, y0 - k * 1.34, Z + 4.05),
              P(-12, y0 - k * 1.81, Z - 2),
              P(-17, y0 - k * 2.06, -8),
            ],
            [1.03, 1.33, 1.36, 1.38, 1.27],
            8,
          )
        }
      }
    }
    // Brass shoes clinched to the cover.
    if (!small)
      for (const sy of [-1, 1]) {
        const Y = sy === 1 ? 0 : h
        const a = P(w + 12, Y - 10 * sy, 4.3),
          v = P(w + 12, Y + 29 * sy, 4.3),
          d = P(w - 25, Y - 10 * sy, 4.3)
        b.face(a, v, d, null, '#b58136')
        b.bar(gold, v, d, 1.59, 1.68)
        b.pole(gold, w + 6, Y - 3 * sy, 5.2, 2.04, 2.78, 9, [PI / 2, 0, 0])
      }
    // A narrow tongue of cloth emerges under the seal.
    const r = small ? 15.7 : 20.4,
      dx = logo.left - x + (small ? 14 : 17),
      dy = innerHeight - y - logo.top - logo.height * 0.5
    const a = dx - r * 0.666,
      d = dx + r * 0.666,
      cap = dy - r * 0.77
    b.face(P(a, cap, Z + 3), P(d, cap, Z + 3), P(d, h + 9, Z + 2), P(a, h + 9, Z + 2), ruby)
    for (const q of [a + 2, d - 2]) {
      b.bar('#df9663', P(q, h + 10, Z + 2.12), P(q, dy, Z + 3.18), 0.72, 0.43)
    }
    b.end(this.board, this.canvas, 'Linen thread, ribbon and brass', false)
    wax(b, r)
    b.end(this.board, this.mark, 'Impressed wax', false)
    this.mark.position.set(dx, dy, Z + 7)
    this.canvas.add(this.mark)
    this.board.uniforms.seal.value.set(x + dx, y + dy, r)
    const cx = w * 0.288,
      cy = blank * 0.46
    this.board.uniforms.dial.value.set(cx, cy, dial)
    if (this.makeWatch && dial) this.updateWatch = this.makeWatch(this.canvas, this.board, cx, cy, dial)
  }
  draw(renderer: T.WebGLRenderer, day: number, dt: number, still: boolean) {
    this.raised = still ? 1 : clamp(this.raised + dt * 1.91)
    this.mark.rotation.z = 0.089 + 0.14 * sin(this.raised * PI * 2.3) * (1 - this.raised)
    this.mark.rotation.x = 0.36 * cos(this.raised * PI * 2.3) * (1 - this.raised)
    this.board.uniforms.late.value = day
    this.updateWatch?.(Date.now(), still)
    const auto = renderer.autoClear
    renderer.autoClear = false
    try {
      renderer.clearDepth()
      renderer.render(this.stage, this.camera)
    } finally {
      renderer.autoClear = auto
    }
  }
  dispose() {
    this.empty()
    this.board.dispose()
    this.face.dispose()
  }
}

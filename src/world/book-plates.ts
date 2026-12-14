import * as T from 'three'
import { Brush, P } from './mesh'
import { clamp, mix, smooth } from '../geo'

const cream = '#fff1d8',
  red = '#9d3e1d',
  green = '#185b52',
  navy = '#182e37',
  brass = '#c0873d'
const width = 360,
  height = 483
const script = '"Alegreya", "Hiragino Mincho ProN", serif'
const states = ['Merged', 'Open', 'Closed']
const pigments = ['#136952', '#ab5a0d', '#a73926']
const tints = pigments.map((c) => new T.Color(c).multiplyScalar(1.52))

// Reset the drawing transform on every impression. The cover, back of
// the leaf and base of the paper model occupy consecutive thirds.
function panel(texture: T.CanvasTexture, part: number) {
  const canvas = texture.image as HTMLCanvasElement
  const x = canvas.width / 3,
    y = canvas.height
  const c = canvas.getContext('2d')!
  c.save()
  c.setTransform(x / width, 0, 0, y / height, part * x, 0)
  c.beginPath()
  c.rect(0, 0, width, height)
  c.clip()
  c.fillStyle = cream
  c.fillRect(0, 0, width, height)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const rule = (y: number, pad = 38, colour = brass, width = 2) => {
    c.fillStyle = colour
    c.fillRect(pad, y, 360 - 2 * pad, width)
  }
  const ink = (text: string, x: number, y: number, size: number, color = navy, max = 290) => {
    c.fillStyle = color
    c.font = '500 ' + size + 'px ' + script
    c.fillText(text, x, y, max)
  }
  const lines = (text: string, y: number, top: number, fill = navy, breadth = 290) => {
    // Balance the short titles without splitting a western word. Japanese
    // lines break between glyphs. Keep numbers attached to Latin letters.
    const words = text.trim().match(/[a-zA-Z0-9.’#:+-]+\s*|[^\s]\s*/gu) ?? []
    let size = top,
      rows: string[] = []
    for (; size >= 19; size--) {
      c.font = '500 ' + size + 'px ' + script
      rows = ['']
      for (const word of words) {
        const last = rows.length - 1
        if (rows[last] && c.measureText((rows[last] + word).trim()).width > breadth) rows.push(word)
        else rows[last] += word
      }
      if (
        rows.length <= 3 &&
        rows.length * size < 115 &&
        rows.every((s) => c.measureText(s.trim()).width < breadth)
      )
        break
    }
    for (const [i, row] of rows.entries())
      ink(row.trim(), 180, y + (i - (rows.length - 1) * 0.5) * (size * 1.04), size, fill, breadth)
  }
  const done = () => {
    c.restore()
    texture.needsUpdate = true
  }
  return { c, ink, lines, rule, done }
}

function mount(p: ReturnType<typeof panel>, image: HTMLImageElement) {
  const { c } = p
  const scale = Math.min(261 / image.naturalWidth, 202 / image.naturalHeight)
  const w = scale * image.naturalWidth,
    h = scale * image.naturalHeight
  c.save()
  c.translate(180, 173)
  c.rotate(-0.055)
  c.translate(-w * 0.5, -h * 0.5)
  c.shadowColor = '#3d1d0875'
  c.shadowBlur = 6
  c.shadowOffsetY = 5
  c.fillStyle = '#fffcf5'
  c.fillRect(-9, -9, w + 18, h + 21)
  c.shadowColor = 'transparent'
  c.imageSmoothingQuality = 'high'
  c.drawImage(image, 0, 0, w, h)
  for (const [x, y, dx, dy] of [
    [-11, -10, 1, 1],
    [w + 11, h + 14, -1, -1],
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(dx, dy)
    c.fillStyle = green
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, 32)
    c.lineTo(32, 0)
    c.fill()
    c.strokeStyle = '#e3bc71'
    c.lineWidth = 1.6
    c.beginPath()
    c.moveTo(2, 23)
    c.lineTo(23, 2)
    c.stroke()
    c.restore()
  }
  c.restore()
}
function titleplate(
  p: ReturnType<typeof panel>,
  title: string,
  tag: string,
  jp: boolean,
  image?: HTMLImageElement,
) {
  p.ink(tag, 180, 37, 26, red)
  p.rule(58, 64)
  if (image?.naturalWidth) mount(p, image)
  else {
    const { c } = p
    c.save()
    c.translate(180, 174)
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      c.fillStyle = i % 2 === 0 ? green : red
      c.fill(
        new Path2D('M0 -86 Q-7 -38 -24 -22 L0 -4 L24 -22 Q7 -38 0 -86 M0 -72 L2 -30 L0 -14 L-4 -26Z'),
        'evenodd',
      )
      c.rotate(0.25 * Math.PI)
      c.fillStyle = '#c28a3f'
      c.fill(new Path2D('M0 -68 Q-29 -51 0 -23 Q29 -51 0 -68'))
      c.rotate(-0.25 * Math.PI)
    }
    c.restore()
  }
  p.lines(title, 353, jp ? 36 : 42)
  p.rule(420, 93)
  p.ink('Marvel Harisson', 180, 444, 24, green)
  p.done()
}

// A counting frame on the right page. Each pull request has one turned
// wooden bead on an axle. Keep eleven or fewer per rod so the open space
// at the centre separates matches from the rest, even at phone sizes.
function counter(page: T.Group, ink: T.ShaderMaterial) {
  const frame = new T.Group()
  frame.name = 'Counting frame'
  frame.position.set(0.003, 0.0975, -0.2405)
  frame.scale.setScalar(0.001)
  page.add(frame)
  const wood = new Brush()
  const brass = '#e0aa50',
    edge = '#643724',
    enamel = '#184b4a'
  const rods = [
    [0, 0, 11, 107],
    [0, 11, 11, 149],
    [1, 0, 7, 266],
    [2, 0, 2, 381],
  ]
  for (const x of [32, 326]) {
    wood.box(edge, x, 7, 240, 17, 13, 331)
    wood.box(enamel, x, 14, 240, 13, 1.5, 331)
    for (const gap of [-5, 5]) wood.box(brass, x + gap, 15, 240, 1, 1, 326)
    for (const z of [76, 408]) {
      wood.pole(edge, x, 7, z, 10.5, 14, 12)
      wood.pole(brass, x, 15, z, 8.6, 3, 12)
      wood.pole(enamel, x, 16.8, z, 4.9, 2, 10)
    }
  }
  const seat: Pinned[] = []
  for (const [band, start, n, z] of rods) {
    wood.bar(brass, P(32, 10, z), P(326, 10, z), 3, 3, 9)
    wood.box('#e5c5a0', 179, 0.11, z + 3, 278, 0.12, 4)
    for (let i = 0; i < n; i++) {
      const left = 51 + 16.8 * i,
        right = 307 - 16.8 * (n - i - 1)
      seat.push({ band, i: start + i, left, right, z, x: right, goal: right })
    }
  }
  wood.end(ink, frame, 'Cherry rails and brass pins', false)
  const bead = new Brush()
  const tilt: [number, number, number] = [0, 0, Math.PI / 2]
  const profile = [
    [-7.7, 6.7],
    [-6.4, 8.7],
    [-3.5, 9.5],
    [2, 9.5],
    [6.4, 8.7],
    [7.7, 6.7],
  ]
  bead.limb(
    '#fff4d1',
    profile.map(([x]) => P(x, 0, 0)),
    profile.map(([, r]) => r),
    12,
    0,
    0,
    0,
  )
  bead.pole('#ffffff', 0, 0, 0, 6.66, 15.5, 12, tilt)
  bead.pole('#ffe39b', 0, 0, 0, 9.76, 1.61, 12, tilt)
  const temp = bead.end(ink, frame, 'Turned wood', false)!
  temp.removeFromParent()
  const beads = new T.InstancedMesh(temp.geometry, ink, seat.length)
  beads.name = '31 contributions'
  beads.frustumCulled = false
  frame.add(beads)
  const pose = new T.Matrix4()
  const color = new T.Color()
  let active = true
  function tally(counts: number[]) {
    for (const bead of seat) bead.goal = bead.i < counts[bead.band] ? bead.left : bead.right
    active = true
  }
  function step(f: number, dt: number, still: boolean) {
    if (!active && f >= 1) return
    let moving = false
    for (const [i, b] of seat.entries()) {
      const show = still ? 1 : smooth(0.48 + b.i * 0.012, 1.01 + b.i * 0.012, f)
      const request = mix(b.right, b.goal, show)
      // Using the same weight for every bead preserves ordering.
      b.x = still ? request : mix(b.x, request, 1 - Math.exp(-dt * 15))
      if (Math.abs(b.x - b.goal) > 0.02) moving = true
      else b.x = b.goal
      const visible = clamp((b.right - b.x) / (b.right - b.left))
      pose.makeTranslation(b.x, 10, b.z)
      beads.setMatrixAt(i, pose)
      beads.setColorAt(i, color.set('#b6a078').lerp(tints[b.band], visible))
    }
    beads.instanceMatrix.needsUpdate = true
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true
    active = moving
  }
  step(0, 0, false)
  // Aim along each physical wire. On a narrow display the rows are
  // closer than a finger's width. Let the nearest centre win.
  function pick(camera: T.Camera, x: number, y: number) {
    const pt = (x: number, z: number) => {
      const v = frame.localToWorld(P(x, 10, z)).project(camera)
      return new T.Vector2((v.x + 1) * innerWidth * 0.5, (1 - v.y) * innerHeight * 0.5)
    }
    let closest = Infinity,
      answer: string | undefined
    const centre = new T.Vector2(x, y)
    for (const [row, , , z] of rods) {
      const a = pt(32, z),
        b = pt(326, z)
      const axis = b.clone().sub(a)
      const f = clamp(axis.dot(centre.clone().sub(a)) / Math.max(1, axis.lengthSq()))
      const d = centre.distanceTo(a.addScaledVector(axis, f))
      if (d < Math.max(25, axis.length() * 0.208) && d < closest) {
        closest = d
        answer = states[row]
      }
    }
    return answer
  }
  return {
    tally,
    step,
    pick,
    get moving() {
      return active
    },
    dispose: () => beads.dispose(),
  }
}
type Pinned = { band: number; i: number; left: number; right: number; z: number; x: number; goal: number }

export function edition(
  map: T.CanvasTexture,
  desk: T.Group,
  ink: T.ShaderMaterial,
  view: HTMLElement,
  refresh: () => void,
) {
  const kind = view.dataset.page!
  const counts = kind === 'contributions' ? counter(desk, ink) : undefined
  let version = 0,
    previous = ''
  const inscribe = () => {
    const jp = view.lang === 'ja'
    if (counts) {
      const matches = states.map((s) => view.querySelectorAll('li[data-pr="' + s + '"]:not([hidden])').length)
      const key = matches.join('-') + view.lang
      if (previous === key) return
      previous = key
      const left = panel(map, 1)
      left.ink(jp ? 'オープンソース' : 'Open source', 180, 93, jp ? 36 : 49)
      left.rule(145)
      const amount = matches.reduce((n, k) => n + k, 0)
      left.ink(String(amount), 180, 237, 116, green)
      left.ink(jp ? 'プルリクエスト' : amount === 1 ? 'pull request' : 'pull requests', 180, 319, 32, navy)
      left.rule(364)
      left.ink('INo-xious', 180, 409, 30, red)
      left.done()
      const right = panel(map, 2)
      const labels = jp ? ['マージ済み', 'オープン', 'クローズ'] : states
      for (let i = 0; i < 3; i++)
        right.ink(labels[i] + '   ' + matches[i], 180, [49, 204, 324][i], 32, pigments[i])
      right.rule(445, 87, red)
      right.done()
      counts.tally(matches)
      refresh()
      return
    }
    const current = view.querySelector<HTMLAnchorElement>('[data-previewed]')
    const detail = kind.startsWith('projects/')
    const title =
      current?.querySelector('span')?.textContent ?? (detail ? view.querySelector('h1')?.textContent : null)
    const active = view.querySelector('[data-frame]:not([hidden])')
    const img = (current ?? active ?? view.querySelector('.folio-detail'))?.querySelector('img')
    const key = (title ?? '') + view.lang + (img?.src ?? '')
    if (!title || previous === key) return
    previous = key
    const rev = ++version
    const tag = jp ? 'プロジェクト' : 'Projects'
    const draw = (picture?: HTMLImageElement) => {
      if (rev !== version || !view.isConnected) return
      titleplate(panel(map, 1), title, tag, jp, picture)
      refresh()
    }
    if (img?.complete && img.naturalWidth) draw(img)
    else {
      draw()
      if (img)
        void img
          .decode()
          .then(() => draw(img))
          .catch(() => {})
    }
  }
  inscribe()
  return {
    inscribe,
    counts,
    dispose() {
      version++
      counts?.dispose()
    },
  }
}

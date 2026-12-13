import * as T from 'three'
import { Brush, P } from './mesh'
import type { KeptBloom } from './kept-bloom'
import type { PressLight } from './press-light'

export const spine = -0.367
export const radius = 0.037
export const fittings = Array.from({ length: 11 }, (_, index) => (index - 5) * 0.073)
export const pageWidth = 0.713,
  pageHeight = 0.826
const { cos, sin } = Math
// The printed part is ink alone. The paper bends, the eyelets pass
// through it, and the two leaf clasps and specimen are geometry.
function print(name: string) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((c.width * pageHeight) / pageWidth)
  const pen = c.getContext('2d')!
  pen.translate(0.5 * c.width, 0)
  pen.textAlign = 'center'
  pen.fillStyle = '#513c31'
  pen.font = '500 72px Alegreya, Georgia, serif'
  pen.fillText(name, 0, c.height - 135)
  const extent = pen.measureText(name).width * 0.5
  pen.fillStyle = '#974926'
  pen.strokeStyle = '#aa733c'
  pen.lineWidth = 2.4
  for (const sign of [-1, 1]) {
    pen.save()
    pen.scale(sign, 1)
    pen.beginPath()
    pen.moveTo(extent + 36, c.height - 152)
    pen.lineTo(353, c.height - 152)
    pen.stroke()
    pen.translate(extent + 40, c.height - 152)
    pen.beginPath()
    pen.moveTo(-11, 0)
    pen.lineTo(3, 5)
    pen.lineTo(20, 0)
    pen.lineTo(3, -5)
    pen.fill()
    pen.restore()
  }
  pen.font = '500 33px Alegreya, Georgia, serif'
  pen.fillStyle = '#784028'
  if (name === 'Moonflower') {
    pen.fillText('From Moth’s packet', 0, c.height - 81)
    // The same three-toed print as the wax on the unopened packet.
    // A trace of rusty ink at the corner folds with the cotton paper.
    pen.save()
    pen.translate(320, c.height - 227)
    pen.rotate(0.31)
    pen.fillStyle = '#a04e30'
    pen.globalAlpha = 0.79
    const print = (x: number, y: number, w: number, h: number, angle: number) => {
      pen.beginPath()
      pen.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
      pen.fill()
    }
    print(0, 10, 23, 15, -0.06)
    for (const i of [-1, 0, 1]) print(22 * i, -23 + 7 * i * i, 8.1, 11, i * 0.34)
    pen.restore()
  } else pen.fillText('Garden Library', 0, c.height - 81)
  pen.rotate(-0.007)
  pen.globalAlpha = 0.62
  pen.strokeStyle = '#ba9654'
  pen.lineWidth = 1.7
  pen.strokeRect(-438, 62, 877, c.height - 119)
  pen.lineWidth = 0.7
  pen.strokeRect(-429, 71, 859, c.height - 137)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// The book opens around brass hoops. The centre of a pressed plate is
// rigid, including all the material under the pins, stem and petals. Let
// the free margin flex along a circular arc without stretching the paper.
const columns = 70,
  rows = 20,
  fold = 0.247
export class SpecimenLeaf {
  binding = new T.Group()
  private sheet: T.PlaneGeometry
  private curl = NaN
  print?: T.Texture

  constructor(light: PressLight, scene: T.Scene, plate?: KeptBloom, name?: string) {
    this.binding.name = name ? 'Plate · ' + name : 'Inside cover'
    this.binding.position.x = spine
    scene.add(this.binding)
    const surface = new T.Group()
    surface.position.x = -spine
    this.binding.add(surface)
    if (plate) surface.add(plate.group)
    const sheet = (this.sheet = new T.PlaneGeometry(pageWidth, pageHeight, columns, rows))
    const colors = new Float32Array(sheet.getAttribute('position').count * 3)
    const fibre = new T.Color('#ffebc1')
    for (let i = 0; i < colors.length; i += 3) fibre.toArray(colors, i)
    sheet.setAttribute('color', new T.BufferAttribute(colors, 3))
    for (const field of ['position', 'normal']) {
      const values = sheet.getAttribute(field)
      if (values instanceof T.BufferAttribute) values.setUsage(T.DynamicDrawUsage)
    }
    sheet.boundingSphere = new T.Sphere(P(), 0.565)
    if (name) this.print = print(name)
    const leaf = new T.Mesh(sheet, light.paint('PAPER', this.print))
    leaf.name = 'Cotton paper'
    surface.add(leaf)
    const rim = new Brush()
    for (const y of fittings) {
      const x = spine + radius
      // Brass eyelets and the dark centre continue round the reverse.
      rim.pole('#d09741', x, y, 0, 0.0092, 0.0037, 14, [Math.PI / 2, 0, 0])
      rim.pole('#4d3028', x, y, 0, 0.0058, 0.0042, 14, [Math.PI / 2, 0, 0])
    }
    rim.end(light.paint('BRASS'), surface, 'Eyelets')
    this.pose(0)
  }
  pose(turn: number, recess = 0, bend = 0) {
    this.binding.rotation.y = -Math.PI * turn
    this.binding.position.z = -recess
    if (bend === this.curl) return
    this.curl = bend
    const p = this.sheet.getAttribute('position')
    const normal = this.sheet.getAttribute('normal')
    for (let j = 0; j <= rows; j++) {
      const v = 1 - j / rows
      const y = (v - 0.5) * pageHeight
      const flex = 0.012 + 0.027 * v * v + bend * (1.19 - 0.68 * v)
      const k = flex / (0.5 * pageWidth - fold)
      for (let i = 0; i <= columns; i++) {
        const x = (i / columns - 0.5) * pageWidth,
          at = i + j * (columns + 1)
        const d = x - fold
        if (d <= 0) continue
        const theta = k * d
        const arc = Math.abs(k) < 1e-6 ? d : sin(theta) / k
        const lift = Math.abs(k) < 1e-6 ? 0 : (1 - cos(theta)) / k
        p.setXYZ(at, fold + arc, y, lift)
        normal.setXYZ(at, -sin(theta), 0, cos(theta))
      }
    }
    p.needsUpdate = normal.needsUpdate = true
  }
  dispose() {
    this.print?.dispose()
  }
}

import * as T from 'three'
import type { SceneView } from './views'
import './porcelain.css'

type XY = [number, number]
const { min, max, round } = Math

// The chrome sits outside the porcelain, leaving even the thin handle hot.
// Work in camera space before FOV so the first settling motion only rescales
// the outline. Discard all the interior samples before the next frame.
function hull(points: XY[]) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function half(slice: XY[]) {
    const out: XY[] = []
    for (const p of slice) {
      while (out.length > 1) {
        const a = out[out.length - 2],
          b = out[out.length - 1]
        if ((b[0] - a[0]) * (p[1] - a[1]) > (p[0] - a[0]) * (b[1] - a[1])) break
        out.pop()
      }
      out.push(p)
    }
    out.pop()
    return out
  }
  return [...half(points), ...half(points.reverse())]
}

function porcelainShape(object: T.Object3D, camera: T.Camera) {
  const points: XY[] = []
  const matrix = new T.Matrix4(),
    v = new T.Vector3()
  object.updateWorldMatrix(true, true)
  object.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const pos = o.geometry.attributes.position
    matrix.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix)
      if (v.z < -0.01) points.push([-v.x / v.z, v.y / v.z])
    }
  })
  return hull(points)
}

const angles = Array.from({ length: 12 }, (_, i) => [
  Math.sin((Math.PI * i) / 6),
  Math.cos((Math.PI * i) / 6),
])
function border(points: XY[], x: number, y: number) {
  const offsets: XY[] = []
  for (const [u, v] of points) for (const [a, b] of angles) offsets.push([u + a * x, v + b * y])
  return hull(offsets)
}
const fixed = (x: number) => round(x * 10) / 10

export function porcelain(view: SceneView) {
  const marks: { button: HTMLButtonElement; draw: (shape: string, scale: number) => void }[] = []
  function wrap(button: HTMLButtonElement, object: T.Object3D) {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg'),
      outline = document.createElementNS(ns, 'polygon')
    svg.setAttribute('aria-hidden', 'true')
    svg.append(outline)
    button.classList.add('wbp-touch', 'porcelain')
    button.append(svg)
    let prior = '',
      lastScale = 0,
      shape: XY[] = []
    marks.push({
      button,
      draw: (key, k) => {
        if (key !== prior) {
          shape = porcelainShape(object, view.camera)
          prior = key
          lastScale = 0
        }
        if (lastScale === k || !shape.length) return
        lastScale = k
        const vertices: XY[] = shape.map(([x, y]) => [innerWidth * 0.5 + k * x, innerHeight * 0.5 + k * y])
        const X = vertices.map((v) => v[0]),
          Y = vertices.map((v) => v[1])
        const x = min(...X),
          y = min(...Y),
          w = max(...X) - x,
          h = max(...Y) - y
        const padX = max(7, (45 - w) * 0.5),
          padY = max(7, (45 - h) * 0.5)
        const left = x - padX,
          top = y - padY
        const hit = border(vertices, padX, padY)
        const line = border(vertices, 3.5, 3.5)
        button.style.left = fixed(x + w * 0.5) + 'px'
        button.style.top = fixed(y + h * 0.5) + 'px'
        button.style.width = fixed(w + 2 * padX) + 'px'
        button.style.height = fixed(h + 2 * padY) + 'px'
        button.style.clipPath =
          'polygon(' + hit.map(([a, b]) => fixed(a - left) + 'px ' + fixed(b - top) + 'px').join(',') + ')'
        outline.setAttribute('points', line.map(([a, b]) => fixed(a - left) + ',' + fixed(b - top)).join(' '))
      },
    })
  }
  let shapeKey = '',
    stamp = ''
  function update() {
    const cam = view.camera
    const key = innerWidth + '/' + innerHeight + '/' + cam.fov + '/' + view.ctx.stage.dataset.tea
    if (stamp === key) return
    stamp = key
    shapeKey = innerWidth + '/' + innerHeight + '/' + cam.matrixWorldInverse.elements.join('/')
    const scale = innerHeight / (2 * Math.tan((cam.fov * Math.PI) / 360))
    for (const mark of marks) if (!mark.button.hidden) mark.draw(shapeKey, scale)
  }
  return { wrap, update }
}

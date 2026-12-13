import * as T from 'three'
import { smooth } from '../geo'
import { P } from './mesh'
import { watch } from './osaka-watch'

// The letter was modelled leaning on its little wooden easel. The pivot
// exported in post.py is in the room axes, with this angle in the vertices.
const lean = new T.Quaternion().setFromEuler(new T.Euler(-0.295, 0.127, 0, 'YXZ'))
const alongY = new T.Quaternion().setFromAxisAngle(P(1), Math.PI / 2)
const at = P(0.099, 0.073, 0.0274)
const bearing = -0.213
function print(
  parent: T.Group,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  pixels: number,
  draw: (c: CanvasRenderingContext2D) => void
) {
  const canvas = document.createElement('canvas')
  canvas.width = pixels
  canvas.height = Math.round((pixels * h) / w)
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, alphaTest: 0.04 })
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material)
  mesh.position.set(x, y, at.z)
  mesh.name = name
  parent.add(mesh)
  return mesh
}
function address(c: CanvasRenderingContext2D) {
  c.fillStyle = '#26393b'
  c.font = '500 82px Alegreya, serif'
  c.fillText('Marvel Harisson', 9, 75, 594)
  c.font = '500 57px Alegreya, serif'
  c.fillText('Osaka, Japan', 11, 150, 482)
}
function cancel(c: CanvasRenderingContext2D) {
  c.strokeStyle = c.fillStyle = '#99301a'
  c.translate(224, 224)
  function ring(r: number, width: number) {
    c.lineWidth = width
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.stroke()
  }
  ring(201, 12)
  ring(182, 4)
  ring(97, 8)
  c.lineWidth = 6
  for (const i of [-1, 1]) {
    c.beginPath()
    c.moveTo(118 * i, 0)
    c.lineTo(i * 156, 0)
    c.stroke()
    c.beginPath()
    c.arc(134 * i, 0, 10, 0, Math.PI * 2)
    c.fill()
  }
  // Carved initials under a sprig of willow, with three lines of water.
  const mh = new Path2D(
    'M-71 35L-63-43L-43-43L-26 10L-6-43H17L12-10H46L49-43H68L60 39H42L45 5H11L8 39H-9L-4-6L-23 39H-35L-49-8L-54 39H-72Z'
  )
  c.fill(mh)
  c.fill(new Path2D('M-8-115 Q-93-97-103-135 Q-48-158-8-115 M1-114 Q15-170 101-150 Q83-106 1-114'))
  for (let i = 0; i < 3; i++) {
    const w = 105 - 24 * i,
      y = 111 + i * 22
    c.beginPath()
    c.moveTo(-w, y)
    c.bezierCurveTo(-w * 0.53, y - 25, w * 0.44, y + 25, w, y)
    c.stroke()
  }
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 51; i++) c.fillRect(198 * Math.cos(i * 1.777), 196 * Math.sin(i * 1.614), (i % 5) + 1, 2)
}
export function letterpress(letter: T.Object3D, handle: T.Object3D) {
  const home = handle.position.clone(),
    rest = handle.quaternion.clone()
  const plate = new T.Group()
  plate.name = 'Letterpress'
  plate.scale.setScalar(1 / letter.scale.x)
  plate.quaternion.copy(lean)
  letter.add(plate)
  const name = print(plate, 'Return address', -0.074, 0.117, 0.193, 0.059, 612, address)
  name.rotation.z = 0.031
  const mark = print(plate, 'Postmark', at.x, at.y, 0.151, 0.151, 448, cancel)
  mark.rotation.z = bearing
  mark.visible = false
  const orientation = new T.Quaternion()
  const point = P(),
    normal = P(),
    turn = new T.Quaternion().setFromAxisAngle(P(0, 0, 1), bearing)
  return {
    watch,
    at(f: number,repeat=false) {
      const up = smooth(0.124, 0.508, f),
        put = smooth(0.762, 0.997, f)
      const position = up - put
      const aligned = smooth(0.185, 0.463, f) - smooth(0.782, 0.98, f)
      const arc = Math.sin(position * Math.PI)
      const lift = smooth(0.183, 0.495, f) - smooth(0.772, 0.954, f)
      // Move down along the face normal, press, pull straight off, then
      // describe a shallow outward arc past the right edge of the envelope.
      const strike = smooth(0.482, 0.611, f) - smooth(0.667, 0.77, f)
      const recoil = smooth(0.61, 0.642, f) - smooth(0.642, 0.706, f)
      orientation.copy(letter.quaternion).multiply(lean)
      normal.set(0, 0, 1).applyQuaternion(orientation)
      letter.position.addScaledVector(normal, -0.011 * recoil)
      point.copy(at).applyQuaternion(orientation).add(letter.position)
      handle.position
        .copy(home)
        .lerp(point, position)
        .addScaledVector(normal, 0.157 * (lift - strike))
      handle.position.x += 0.097 * arc
      handle.position.y += 0.132 * arc
      handle.position.z += 0.109 * arc
      handle.quaternion.copy(rest).slerp(orientation.multiply(turn).multiply(alongY), aligned)
      mark.visible = repeat || f >= 0.611
    },
    dispose() {
      handle.position.copy(home)
      handle.quaternion.copy(rest)
      plate.removeFromParent()
      for (const m of [name, mark]) {
        m.geometry.dispose()
        m.material.map?.dispose()
        m.material.dispose()
      }
    }
  }
}

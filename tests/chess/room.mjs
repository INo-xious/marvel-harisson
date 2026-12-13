import * as T from 'three'
import { Painter } from '../../src/world/shade.ts'
import { Structures } from '../../src/world/structures.ts'
import { Finish } from '../../src/world/finish.ts'
import { mountChess } from '../../src/chess/index.ts'
import '../../src/ui/frame.css'

const root = document.querySelector('#overlay')
const camera = new T.PerspectiveCamera(45, 1, 0.045, 260)
const renderer = new T.WebGLRenderer({
  canvas: document.querySelector('canvas'),
  antialias: true,
  stencil: false,
})
const scene = new T.Scene()
const art = new Painter(scene),
  finish = new Finish(art),
  structures = new Structures(art, () => {})
const library = await structures.load('library', true)
library.visible = true
const board = library.getObjectByName('ChessBoard')
const local = (x, y, z) =>
  library.localToWorld(
    new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), 0.217).add(board.position),
  )

const resize = () => {
  camera.aspect = innerWidth / innerHeight
  camera.position.copy(local(0, 1.83, 0.865))
  camera.lookAt(local(0, 0.083, 0.056))
  camera.fov = 90
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  let extent = 0
  for (const x of [-0.524, 0.524])
    for (const z of [-0.524, 0.524]) {
      const p = local(x, 0.068, z).project(camera)
      extent = Math.max(extent, Math.abs(p.x) / 0.954, Math.abs(p.y) / 0.871)
    }
  camera.fov = (Math.atan(extent) * 360) / Math.PI
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight, false)
  finish.resize(innerWidth, innerHeight)
}
resize()
window.addEventListener('resize', resize)
const cues = []
let dispose
function close() {
  dispose?.()
  dispose = undefined
  root.hidden = true
}
function mount() {
  close()
  root.hidden = false
  dispose = mountChess(root, {
    camera,
    scene,
    board,
    art,
    close,
    sound: (cue) => cues.push(cue),
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  })
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !event.defaultPrevented) close()
})
art.bake(renderer, 1024)
mount()
window.wbc = { close, mount, cues, scene, camera, renderer, art, board }
const day = Number(new URLSearchParams(location.search).get('day') || 0.14)
function frame(t) {
  requestAnimationFrame(frame)
  art.time(t * 0.001, { inside: true, day, mist: 0 }, camera.position)
  finish.draw(renderer, scene, camera)
}
frame(0)

import * as T from 'three'
import { Brush, P } from '../world/mesh'
import { random, smooth, TAU } from '../geo'
import type { SceneView } from './views'

import { locketTune as notes } from './model'

const { sin, cos, PI } = Math
const beats = [0, 0.32, 0.56, 0.82, 1.28, 1.63, 1.98, 2.52]
const jewels = notes.map((_, i) => {
  const a = 2.234 - 0.249 * i
  return [0.174 * cos(a), 0.174 * sin(a)]
})

function miniature(view: SceneView) {
  const b = new Brush()
  const face = new T.Group()
  face.name = 'The willow at night'
  const ink = view.art.ink('HOUSE INSIDE')
  b.pole('#b98341', 0, 0, 0, 0.213, 0.022, 64, [PI * 0.5, 0, 0])
  b.pole('#132542', 0, 0, 0.012, 0.198, 0.011, 64, [PI * 0.5, 0, 0])
  for (let n = 0; n < 43; n++) {
    const a = (TAU * n) / 43
    b.rock('#efc475', 0.204 * cos(a), 0.204 * sin(a), 0.009, 0.005, 0.005, 0.007, undefined, 0)
  }
  for (let i = 0; i < 2; i++) {
    const geom = new T.TorusGeometry(i ? 0.193 : 0.212, 0.0044, 6, 47)
    b.stamp(geom, '#e1b86e', 0, 0, 0.019, 1, 1, 1)
    geom.dispose()
  }
  for (let i = 0; i < 13; i++) {
    const x = -0.144 + i * 0.025,
      h = 0.049 + 0.016 * cos(i * 2) + 0.018 * sin(i)
    b.face(
      P(x - 0.034, -0.069, 0.025),
      P(x, -0.052 + h, 0.025),
      P(x + 0.033, -0.058, 0.025),
      null,
      '#345d63',
      '#497069',
    )
  }
  b.rock('#285753', 0, -0.079, 0.036, 0.174, 0.033, 0.012, undefined, 2)
  b.rock('#35777a', 0, -0.106, 0.029, 0.157, 0.029, 0.012, undefined, 2)
  b.rock('#1f4947', -0.017, -0.137, 0.028, 0.112, 0.045, 0.011, undefined, 2)
  // River inlay follows the river under the real bridge, with irregular
  // edges, shoals and three narrow reflections of the cottage lights.
  const flows = [
    [-0.108, -0.072, 0.023],
    [-0.047, -0.087, 0.02],
    [0.043, -0.103, 0.031],
    [0.078, -0.124, 0.039],
    [0.042, -0.146, 0.064],
    [-0.024, -0.162, 0.057],
    [-0.038, -0.174, 0.021],
  ]
  for (let i = 1; i < flows.length; i++) {
    const [x, y, r] = flows[i - 1],
      [a, c, d] = flows[i]
    b.face(
      P(x - r, y, 0.051),
      P(x + r, y, 0.051),
      P(a + d, c, 0.051),
      P(a - d, c, 0.051),
      '#44b5b8',
      '#98c4b7',
    )
  }
  for (let i = 0; i < 7; i++)
    b.box(
      '#ffdf83',
      [0.028, 0.055, 0.076, 0.078, 0.052, 0.048, 0.024][i],
      -0.105 - i * 0.007,
      0.055,
      0.017,
      0.002,
      0.002,
    )
  b.box('#f5cb91', 0.091, -0.023, 0.046, 0.094, 0.077, 0.039)
  b.face(P(0.041, 0.015, 0.069), P(0.085, 0.068, 0.069), P(0.139, 0.015, 0.069), null, '#cd6736')
  b.box('#843926', 0.135, 0.038, 0.06, 0.083, 0.013, 0.013, [0, 0, -0.66])
  b.box('#9d4528', 0.059, 0.033, 0.06, 0.076, 0.016, 0.015, [0, 0, 0.76])
  b.box('#835035', 0.094, -0.042, 0.067, 0.023, 0.042, 0.006)
  for (const x of [0.059, 0.123]) b.box('#55402e', x, -0.023, 0.069, 0.019, 0.023, 0.007)
  b.box('#cb7a47', 0.114, 0.051, 0.039, 0.018, 0.048, 0.019)
  b.limb(
    '#82562f',
    [P(-0.11, -0.077, 0.059), P(-0.093, -0.03, 0.06), P(-0.107, 0.021, 0.051), P(-0.072, 0.088, 0.04)],
    [0.026, 0.021, 0.016, 0.005],
    8,
  )
  const rng = random(517)
  for (let l = 0; l < 6; l++) {
    const x = -0.15 + l * 0.028,
      y = 0.042 + 0.047 * sin((PI * l) / 6)
    b.bar('#7a4a2a', P(-0.103, 0.013, 0.048), P(x, y, 0.048), 0.011, 0.011, 6)
    b.rock(l % 2 ? '#367e58' : '#68a45a', x, y, 0.048, 0.037, 0.035, 0.026, [0, 0, l * 0.41], 1)
    for (let j = 0; j < 3; j++) {
      const xx = x + 0.012 * j - 0.012,
        z = 0.075 + rng.range(-0.003, 0.008),
        n = rng.range(0.044, 0.098)
      b.limb(
        j === 1 ? '#719c52' : '#5b8e49',
        [P(xx, y, 0.072), P(xx - 0.004, y - 0.028, z), P(xx + 0.006, y - n, z)],
        [0.005, 0.004, 0.0008],
        5,
      )
    }
  }
  b.end(ink, face, 'Enamel landscape', false)
  b.rock('#ffe093', 0.011, 0.097, 0.043, 0.023, 0.023, 0.006, undefined, 2)
  for (const x of [0.059, 0.123]) b.box('#ffc45c', x, -0.023, 0.075, 0.014, 0.017, 0.004)
  b.end(view.art.ink('GLOW'), face, 'Windows and moon', false)
  const lights = jewels.map(([x, y]) => {
    b.rock('#ffef92', 0, 0, 0, 0.007, 0.007, 0.006, undefined, 1)
    const pin = b.end(view.art.ink('GLOW'), face, 'Music pin', false)!
    pin.position.set(x, y, 0.034)
    return pin
  })
  return { face, lights }
}

// The glTF pivot remains authoritative for both faces. The inlay uses metres
// directly, independent of vertex quantization scale on the imported brass.
export function openLocket(view: SceneView, button: HTMLButtonElement) {
  const { ctx } = view
  const room = view.scene.getObjectByName('tree · inside')
  const original = room?.getObjectByName('Locket')
  if (!original || !room?.visible) return
  view.group.position.copy(room.position)
  view.group.quaternion.copy(room.quaternion)
  const base = original.position.clone(),
    attitude = original.quaternion.clone()
  const { face, lights } = miniature(view)
  view.group.add(face)
  view.contact(button, original, 0.225)
  const reduced = ctx.reduced()
  const known = ctx.records.state.tree
  let age = known ? 6 : 0
  let open = known
  let note = known ? notes.length : 0
  let played: undefined | (() => void)
  const display = (dt: number) => {
    if (!open) {
      face.visible = false
      return
    }
    age += dt
    const u = reduced ? 1 : smooth(0.32, 1.46, age)
    const lift = reduced
      ? 0.19
      : 0.214 * smooth(0, 0.79, age) - 0.035 * smooth(0.81, 1.31, age) + 0.006 * sin(age * 2.3)
    original.position.copy(base)
    original.position.y += lift
    original.position.z += 0.16 * smooth(0, 0.8, reduced ? 1 : age)
    original.quaternion.copy(attitude)
    original.rotateY(PI * u)
    if (!reduced) original.rotateZ(0.041 * sin(age * 2.45))
    face.visible = u > 0.21
    face.position.copy(original.position)
    face.quaternion.copy(original.quaternion)
    face.rotateY(PI)
    face.translateZ(0.037)
    const t = age - 1.18
    if (note < notes.length && t >= beats[note]) {
      ctx.sound('star', notes[note])
      note++
    }
    for (const [i, l] of lights.entries()) {
      const d = t - beats[i]
      l.scale.setScalar(reduced ? 1 : 0.78 + 1.25 * Math.exp(-Math.pow((d - 0.03) * 6, 2)))
    }
    if (played && t > beats.at(-1)! + 0.47) {
      const finish = played
      played = undefined
      finish()
    }
  }
  view.tick = display
  view.onExit(() => {
    original.position.copy(base)
    original.quaternion.copy(attitude)
  })
  display(0)
  return (done: () => void) => {
    if (played) return
    age = open || reduced ? 1.41 : 0
    open = true
    note = 0
    played = done
    display(0)
  }
}

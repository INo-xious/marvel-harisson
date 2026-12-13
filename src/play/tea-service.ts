import { portraitFrame } from '../world/framing'
import * as T from 'three'
import { mix, smooth, TAU, clamp, random } from '../geo'
import { P, Brush } from '../world/mesh'
import { Filament } from './rig'
import { porcelain } from './porcelain'
import { waterline } from './waterline'
import type { SceneView } from './views'

const tones = ['#506d54', '#526783', '#af5740']
const liquor = ['#947329', '#ad641c', '#993819']
const leaves = ['#49924a', '#f3dfad', '#dc692e']
const startTin = [0.221, 0.677, 0.99]
const height = 0.671
const spout = P(0.205, 0.185, 0)
const centre = P(0.86, 0.701, -1.5)
const { sin, cos, PI } = Math

function leaf(b: Brush, i: number, p: T.Vector3, a: number, r: number) {
  const tip = p.clone().add(P(r * cos(a), r * 0.28, r * sin(a)))
  const mid = p.clone().lerp(tip, 0.46)
  const left = mid.clone().add(P(-r * 0.25 * sin(a), 0.001, r * 0.25 * cos(a)))
  const right = mid.clone().add(P(r * 0.25 * sin(a), -0.001, -r * 0.25 * cos(a)))
  b.face(p, left, tip, null, leaves[i])
  b.face(p, tip, right, null, ['#709d45', '#fffbdb', '#ffbf59'][i])
}

function canister(view: SceneView, i: number) {
  const group = new T.Group()
  group.position.set(startTin[i], height, i === 0 ? -1.379 : -1.8)
  view.group.add(group)
  const b = new Brush()
  b.pole(tones[i], 0, 0.082, 0, 0.078, 0.16, 16)
  for (const y of [0.014, 0.026, 0.142, 0.154]) b.pole('#c69650', 0, y, 0, 0.079, 0.005, 16)
  b.pole('#2f3123', 0, 0.163, 0, 0.068, 0.011, 16)
  b.pole('#eabd70', 0, 0.169, 0, 0.072, 0.007, 16)
  b.pole('#493520', 0, 0.172, 0, 0.065, 0.006, 16)
  for (let n = 0; n < 18; n++)
    leaf(b, i, P(0.043 * cos(n * 2.6), 0.177, 0.038 * sin(n * 2.6)), n * 2.6 + 1.54, 0.014)
  // The inlaid motif identifies the three blends without floating labels.
  if (i === 0) {
    b.bar('#ddb766', P(-0.01, 0.042, 0.078), P(0.007, 0.113, 0.078), 0.002, 0.002, 5)
    for (let j = 0; j < 3; j++) {
      const x = j % 2 ? -1 : 1
      b.rock('#c4df6c', x * 0.017, 0.081 + j * 0.018, 0.079, 0.013, 0.025, 0.003, [0, 0, -x * 0.64], 1)
    }
  } else if (i === 1) {
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6
      b.rock('#fff4d6', 0.022 * cos(a), 0.081 + 0.022 * sin(a), 0.079, 0.018, 0.011, 0.003, [0, 0, a], 1)
    }
    b.rock('#efb54d', 0, 0.081, 0.081, 0.011, 0.011, 0.003, undefined, 1)
  } else {
    b.rock('#f5ad68', -0.009, 0.079, 0.079, 0.026, 0.029, 0.004, [0, 0, 0.3], 1)
    b.rock('#f7bf71', 0.011, 0.079, 0.08, 0.021, 0.027, 0.004, [0, 0, -0.36], 1)
    b.rock('#879447', 0.013, 0.111, 0.079, 0.024, 0.008, 0.003, [0, 0, 0.38], 1)
  }
  const ink = view.art.ink('HOUSE')
  b.end(ink, group, 'Tea caddy', false)
  const lid = new T.Group()
  lid.position.y = 0.181
  b.pole(tones[i], 0, 0, 0, 0.084, 0.029, 16)
  b.pole('#e7b265', 0, 0.012, 0, 0.084, 0.004, 16)
  b.pole('#8a5737', 0, 0.02, 0, 0.026, 0.008, 10)
  b.rock('#dec273', 0, 0.027, 0, 0.021, 0.013, 0.021, undefined, 1)
  b.end(ink, lid, 'Lacquer lid', false)
  group.add(lid)
  return { group, lid }
}

function mist(view: SceneView) {
  const g = new T.BufferGeometry(),
    data: number[] = []
  const rng = random(541)
  for (let i = 0; i < 64; i++) data.push(rng.next(), rng.range(-1, 1), rng.range(-1, 1))
  g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  const mat = view.own(
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, steam: { value: 0 }, size: { value: 1 } },
      vertexShader: `
    uniform float time,steam,size;
    varying float opacity;
    void main(){
      float f=fract(position.x+time*.37);
      vec3 p=vec3(position.y*(.026+.05*f)+.021*sin(f*6.+time*1.3),f*.33,position.z*(.03+.04*f));
      opacity=steam*.049*smoothstep(0.,.12,f)*(1.-smoothstep(.21,1.,f));
      vec4 pos=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp((.07+f*.085)*size/(-pos.z),4.,76.);
    }`,
      fragmentShader: `
    varying float opacity;
    void main(){
     float d=length(gl_PointCoord-.5);
     gl_FragColor=vec4(.98,.95,.94,opacity*(1.-smoothstep(.08,.5,d)));
    }`,
      transparent: true,
      depthWrite: false,
    }),
  )
  const puff = new T.Points(g, mat)
  puff.name = 'Fragrant steam'
  puff.frustumCulled = false
  view.group.add(puff)
  return { puff, mat }
}

export function teaService(view: SceneView) {
  const pavilion = view.scene.getObjectByName('tea')
  const kettle = pavilion?.getObjectByName('Teapot'),
    cup = pavilion?.getObjectByName('TeaCup')
  if (!pavilion || !kettle || !cup) return
  const pot = kettle
  view.group.position.copy(pavilion.position)
  view.group.quaternion.copy(pavilion.quaternion)
  const potBase = pot.position.clone(),
    cupBase = cup.position.clone()
  const potQ = pot.quaternion.clone(),
    cupQ = cup.quaternion.clone()
  const tins = startTin.map((_, i) => canister(view, i))
  const marks = porcelain(view)
  const ink = view.art.ink('HOUSE')
  const spoon = new T.Group()
  const b = new Brush()
  b.rock('#b17c40', 0, 0, 0, 0.039, 0.012, 0.035, undefined, 1)
  b.rock('#8e613a', 0, 0.009, 0, 0.028, 0.007, 0.022, undefined, 1)
  b.bar('#d6ac6b', P(0, 0, 0.02), P(0.019, 0.045, 0.215), 0.016, 0.011)
  b.end(ink, spoon, 'Bamboo scoop', false)
  spoon.visible = false
  view.group.add(spoon)
  const herbs = leaves.map((_, i) => {
    for (let q = 0; q < 13; q++)
      leaf(b, i, P(0.021 * cos(q * 4.3), 0.011 + 0.0012 * q, 0.018 * sin(q * 4.3)), q * 1.87, 0.017)
    const herb = b.end(ink, view.group, 'Loose tea', false)!
    herb.visible = false
    return herb
  })
  const flow = new Filament(
    view.group,
    view.own(
      new T.MeshBasicMaterial({
        color: '#f8e8c1',
        vertexColors: true,
        transparent: true,
        opacity: 0.64,
        side: T.DoubleSide,
      }),
    ),
    'Hot water',
    15,
    8,
  )
  flow.mesh.visible = false
  const surface = new T.Mesh(
    new T.CircleGeometry(1, 32),
    view.own(
      new T.ShaderMaterial({
        uniforms: { color: { value: new T.Color(liquor[0]) }, time: { value: 0 } },
        vertexShader: `varying vec2 xy;
     void main(){
      xy=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
        fragmentShader: `varying vec2 xy;
     uniform vec3 color;
     uniform float time;
     void main(){
      vec2 p=xy;
      float r=length(p);
      float wave=sin(28.*r-time*4.)*.019;
      vec3 tint=color*(.81-.32*p.y+.5*p.x+wave);
      tint+=vec3(.34,.25,.13)*smoothstep(.9,.99,r);
      tint+=vec3(.38,.47,.46)*(1.-smoothstep(.18,.26,abs(p.x*.75-p.y*.82+wave-.64)));
      gl_FragColor=vec4(tint,1.);
      #include <colorspace_fragment>
     }`,
        side: T.DoubleSide,
      }),
    ),
  )
  const fillCup = waterline(surface, cup)
  surface.name = 'Tea'
  surface.visible = false
  view.group.add(surface)
  const ring = new T.Mesh(
    new T.RingGeometry(0.91, 1, 32),
    view.own(new T.MeshBasicMaterial({ color: '#f9dfa2', transparent: true, opacity: 0.58 })),
  )
  ring.geometry.rotateX(-PI / 2)
  ring.visible = false
  view.group.add(ring)
  const plume = mist(view)
  plume.puff.visible = false
  const warm = mist(view)
  warm.puff.name = 'Above the spout'
  warm.puff.visible = false
  const jet = Array.from({ length: 15 }, () => P())
  const origin = P()
  const angle = new T.Quaternion()
  const axis = P(0, 0, 1)
  const raised = P(0.529, 0.975, -1.5)
  const near = P()
  const localEye = P()
  const held = P()
  let heldAngle = 0,
    settling = 0,
    manual = false
  const potBaseRotation = pot.rotation.z
  const potPoint = P(),
    cupPoint = P()
  let hover = -1
  const lids = [0, 0, 0]
  let blend = 0
  let age = 0,
    clock = 0,
    level = 0
  let action: 'open' | 'leaf' | 'pour' | 'sip' | 'rest' = 'open'
  let finished: (() => void) | undefined
  const durations = { open: 0, leaf: 1.25, pour: 2.48, sip: 1.91, rest: 0 }
  const restore = () => {
    pot.position.copy(potBase)
    cup.position.copy(cupBase)
    pot.quaternion.copy(potQ)
    cup.quaternion.copy(cupQ)
  }
  view.onExit(restore)

  function arrange() {
    // Leave a finger's width between the woven handle and the mint tin.
    tins[0].group.position.z = portraitFrame() ? -1.826 : -1.379
  }
  arrange()
  const show = () => {
    const tin = tins[blend],
      leaf = herbs[blend]
    const t = age
    spoon.visible = false
    ring.visible = false
    flow.mesh.visible = false
    for (const h of herbs) h.visible = false
    for (const c of tins) {
      c.lid.position.y = 0.181
      c.lid.rotation.x = 0
    }
    restore()
    if (action === 'leaf') {
      const lift = smooth(0, 0.28, t) * (1 - smooth(0.83, 1.24, t))
      tin.lid.position.y += 0.137 * lift
      tin.lid.rotation.x = -0.57 * lift
      const move = smooth(0.29, 0.73, t)
      spoon.position.lerpVectors(tin.group.position, centre, move)
      spoon.position.y = height + 0.188 + 0.097 * Math.sin(PI * move) + 0.017 * move
      spoon.position.z += 0.053 * (1 - move)
      spoon.rotation.z = -0.94 * smooth(0.68, 0.88, t)
      spoon.scale.setScalar(smooth(0.16, 0.31, t) * (1 - smooth(0.92, 1.22, t)))
      spoon.visible = true
      const falling = clamp((t - 0.72) / 0.26)
      leaf.position.lerpVectors(spoon.position, centre, falling * falling)
      leaf.rotation.z = -0.68 * sin(falling * PI)
      leaf.visible = true
      leaf.scale.setScalar(smooth(0.2, 0.36, t))
      leaf.scale.y *= 1 - 0.86 * falling
    } else if (action === 'pour') {
      const rise = smooth(0, 0.52, t) * (1 - smooth(1.98, 2.48, t))
      const tilt = smooth(0.29, 0.73, t) * (1 - smooth(1.81, 2.12, t))
      pot.position.copy(potBase).lerp(raised, rise)
      pot.rotation.z = potBaseRotation - 0.815 * tilt
      if (manual && t < 0.52) {
        const carry = smooth(0, 0.52, t)
        pot.position.lerpVectors(held, raised, carry)
        pot.rotation.z -= heldAngle * (1 - smooth(0, 0.51, t))
      }
      // At each cross-section the water keeps the position of the lip
      // at the instant it left. The last short thread falls free as the
      // pot starts to tip up. Fill and rings wait for actual contact.
      const start = 0.648,
        end = 1.841
      level = smooth(start + 0.213, end + 0.18, t)
      const surfaceY = centre.y + level * 0.062
      const flight = (Math.sqrt(0.144 ** 2 + 2 * 9.81 * Math.max(0.019, 0.953 - surfaceY)) - 0.144) / 9.81
      const head = clamp((t - start) / flight),
        tail = clamp((t - end) / flight)
      if (tail < 1 && head > tail) {
        for (const [j, p] of jet.entries()) {
          const u = mix(tail, head, j / (jet.length - 1))
          const release = t - u * flight
          const pitch = 0.815 * smooth(0.29, 0.73, release) * (1 - smooth(1.81, 2.12, release))
          angle.setFromAxisAngle(axis, potBaseRotation - pitch)
          origin.copy(spout).applyQuaternion(angle).add(raised)
          const drop = origin.y - surfaceY - 0.144 * flight
          p.set(
            mix(origin.x, centre.x, u),
            origin.y - 0.144 * flight * u - drop * u * u,
            origin.z + 0.0012 * u * sin(u * 14 - t * 20),
          )
        }
        const power = smooth(start - 0.041, 0.8, t) * (1 - smooth(1.75, end + flight, t))
        flow.update(jet, 0.0092 * power, 0.0057 * power)
        flow.mesh.visible = true
      }
      leaf.position.copy(centre)
      leaf.position.y += level * 0.062 - 0.001
      leaf.rotation.y = 5.95 * smooth(0.87, 2.67, t) + 0.679 * clock
      leaf.scale.y = 0.136
      leaf.visible = true
    } else if (action === 'sip') {
      const lift = smooth(0, 0.74, t) * (1 - smooth(1.21, 1.91, t))
      localEye.copy(view.camera.position)
      pavilion!.worldToLocal(localEye)
      near.copy(localEye).sub(cupBase)
      const d = near.length()
      cup.position.copy(cupBase).addScaledVector(near, lift * Math.max(0, 1 - 0.37 / d))
      cup.position.y -= 0.135 * lift
      cup.rotation.x += 0.58 * smooth(0.58, 1.16, t) * (1 - smooth(1.22, 1.49, t))
      level = 1 - smooth(0.53, 1.13, t)
    }
    surface.visible = level > 0.001
    surface.material.uniforms.color.value.set(liquor[blend])
    surface.material.uniforms.time.value = clock
    if (surface.visible) fillCup(level)
    if (action === 'sip' && level > 0.047) {
      leaf.position.copy(surface.position)
      leaf.visible = true
      const spread = smooth(0.047, 0.35, level)
      leaf.scale.set(spread, 0.1, spread)
    }
    if (action === 'pour' && level > 0 && level < 1) {
      const pulse = (t * 4) % 1
      ring.position.copy(surface.position)
      ring.position.y += 0.0022
      ring.scale.setScalar((0.039 + level * 0.036) * pulse)
      ring.material.opacity = 0.8 * (1 - pulse)
      ring.visible = true
    }
    plume.puff.visible = surface.visible
    plume.puff.position.copy(surface.position)
    plume.mat.uniforms.time.value = clock
    plume.mat.uniforms.steam.value = level
    plume.mat.uniforms.size.value =
      (innerHeight * clamp(devicePixelRatio, 1, 1.4)) / (2 * Math.tan((view.camera.fov * PI) / 360))
  }
  function tick(dt: number) {
    arrange()
    marks.update()
    if (!view.ctx.reduced()) clock += dt
    warm.puff.visible = action === 'leaf' && !finished && !manual
    if (warm.puff.visible) {
      warm.puff.position.copy(spout).applyQuaternion(pot.quaternion).add(pot.position)
      warm.mat.uniforms.time.value = clock
      warm.mat.uniforms.steam.value = 0.317
      warm.mat.uniforms.size.value = innerHeight * clamp(devicePixelRatio, 1, 1.4) * 0.62
    }
    if (!finished && action !== 'pour') {
      if (settling > 0) {
        settling = view.ctx.reduced() ? 0 : Math.max(0, settling - dt)
        const u = smooth(0, 0.29, settling)
        pot.position.lerpVectors(potBase, held, u)
        pot.rotation.z = potBaseRotation - heldAngle * u
      }
      if (action === 'open') {
        for (const [i, tin] of tins.entries()) {
          const desired = i === hover && !view.ctx.reduced() ? 1 : 0
          lids[i] = mix(lids[i], desired, 1 - Math.exp(-dt * 18))
          tin.lid.position.y = 0.181 + 0.009 * lids[i]
          tin.lid.rotation.x = -0.037 * lids[i]
        }
      }
      return
    }
    const before = age
    if (finished) age = view.ctx.reduced() ? durations[action] : Math.min(durations[action], age + dt)
    if (action === 'pour' && before < 0.648 && age >= 0.648) view.ctx.sound('steep')
    show()
    if (finished && age === durations[action]) {
      if (action === 'pour' && !view.ctx.reduced()) view.ctx.sound('porcelain')
      const done = finished
      finished = undefined
      done()
    }
  }
  view.tick = tick
  function perform(next: 'leaf' | 'pour' | 'sip', done: () => void) {
    if (finished) return
    action = next
    age = 0
    finished = done
    tick(0)
  }
  // Positions in metres on the tray. The glTF nodes also carry a scale
  // from the mesh export, so use the pavilion for this projection.
  function project(point: T.Vector3) {
    pavilion!.localToWorld(point)
    point.project(view.camera)
    point.set((innerWidth * (1 + point.x)) / 2, (innerHeight * (1 - point.y)) / 2, 0)
  }
  function carry(dx: number, dy: number, x: number, y: number) {
    project(potPoint.copy(potBase).add(P(0, 0.103, 0)))
    project(cupPoint.copy(cupBase).add(P(0, 0.061, 0)))
    const X = cupPoint.x - potPoint.x,
      Y = cupPoint.y - potPoint.y
    const span = Math.max(1, Math.hypot(X, Y))
    const progress = (dx * X + dy * Y) / (span * span)
    const cross = (dx * Y - dy * X) / (span * span)
    const reach = clamp(progress * 1.46, -0.26, 1)
    const lift = clamp(0.125 + reach * 0.657 + cross, 0.13, 1.08)
    settling = 0
    held.copy(potBase)
    held.x += 0.164 * reach
    held.y += 0.279 * lift
    held.z += 0.059 * reach
    heldAngle = 0.389 * clamp((reach - 0.29) / 0.71) * clamp(lift * 1.19)
    pot.position.copy(held)
    pot.rotation.z = potBaseRotation - heldAngle
    return (
      Math.hypot(x - cupPoint.x, y - cupPoint.y) < Math.max(27, 0.31 * span) ||
      (progress > 0.49 && progress < 1.64 && cross > -0.42 && cross < 0.83)
    )
  }
  return {
    tin: (i: number, b: HTMLButtonElement) => marks.wrap(b, tins[i].group),
    pot: (b: HTMLButtonElement) => marks.wrap(b, pot),
    cup: (b: HTMLButtonElement) => marks.wrap(b, cup),
    hover: (i: number) => {
      hover = i
    },
    carry,
    release: (immediate = false) => {
      settling = immediate || view.ctx.reduced() ? 0 : 0.29
      manual = false
      if (!settling) restore()
    },
    scoop: (index: number, done: () => void) => {
      blend = index
      perform('leaf', done)
    },
    pour: (done: () => void, dragged = false) => {
      manual = dragged
      settling = 0
      perform('pour', done)
    },
    sip: (done: () => void) => perform('sip', done),
    clear: () => {
      level = 0
      manual = false
      settling = 0
      hover = -1
      lids.fill(0)
      action = 'open'
      show()
    },
  }
}

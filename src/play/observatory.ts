import * as T from 'three'
import { activityView } from '../world/lenses'
import { lensDust } from '../world/dome-light'
import { P } from '../world/mesh'
import { clamp, mix, smooth } from '../geo'
import { Moonlight } from './moonlight'
import { charts } from './model'
import type { SceneView } from './views'

const up = P(0, 1, 0)
const stepAngle = Math.PI / 12

// Each point really sits beyond the observatory. Set its direction once for the
// calibrated azimuth, then let the camera find the group by turning underneath.
function constellations(view: SceneView) {
  const field = new T.Group()
  view.group.add(field)
  field.name = 'Star atlas'
  field.visible = false
  const picks = Array.from({ length: 9 }, (_, i) => {
    const geometry = new T.IcosahedronGeometry(1, 1)
    const material = view.own(new T.MeshBasicMaterial({ color: '#fff9da' }))
    const body = new T.Mesh(geometry, material)
    body.name = 'Star ' + (i + 1)
    field.add(body)
    return body
  })
  const flare = new T.BufferGeometry()
  const light = new T.BufferAttribute(new Float32Array(picks.length * 3), 3)
  flare.setAttribute('position', light)
  const stars = new T.Points(
    flare,
    view.own(
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 }, diameter: { value: 70 } },
        vertexShader: `
    uniform float time,diameter;
    varying float fade;
    void main(){
      fade=.78+.18*sin(time*2.4+position.x*.41);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=diameter*fade;
    }`,
        fragmentShader: `
    varying float fade;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float r=length(p);
      float ray=exp(-abs(p.x*p.y)*630.);
      float glow=exp(-r*8.)*.56+exp(-r*4.5)*ray;
      gl_FragColor=vec4(1.,.93,.69,fade*glow*(1.-smoothstep(.35,.5,r)));
    }`,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  )
  stars.name = 'Diffraction through glass'
  stars.frustumCulled = false
  field.add(stars)
  const rule = view.own(new T.MeshBasicMaterial({ color: '#ffdf91', transparent: true, opacity: 0.89 }))
  // A single tapered thread follows the hand. Both ends sit in the same
  // celestial field as the committed strokes, behind the numbered controls.
  const thread = new T.Mesh(
    new T.CylinderGeometry(0.48, 1.15, 1, 7, 1, true),
    view.own(
      new T.MeshBasicMaterial({
        color: '#ffdf91',
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  )
  thread.name = 'Unfinished trace'
  thread.visible = false
  field.add(thread)
  const tip = P(),
    direction = P()
  const lines = Array.from({ length: 13 }, () => {
    const line = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 5, 1, true), rule)
    line.name = 'Trace'
    line.visible = false
    field.add(line)
    return { line, delta: P(), from: P(), t: 0, show: false }
  })
  let width = 0,
    height = 0,
    index = 0,
    step = 0,
    unit = 0.12,
    done = false
  const orient = new T.PerspectiveCamera()
  function position() {
    width = innerWidth
    height = innerHeight
    const chart = charts[index]
    const lens = activityView(
      'sky',
      'observatory',
      { eye: [0, 0, 0], target: [0, 1, 0], fov: 54, mist: 0, day: 1 },
      'observatory',
      1,
      chart.bearing * stepAngle,
    )
    orient.position.set(...lens.eye)
    orient.fov = lens.fov
    orient.aspect = width / height
    orient.lookAt(...lens.target)
    orient.updateProjectionMatrix()
    orient.updateMatrixWorld()
    const depth = 68
    const scale = Math.min(width - 42, height * 1.28, 1050) / 149
    unit = (Math.tan((orient.fov * Math.PI) / 360) * depth * 2) / height
    for (const [i, star] of picks.entries()) {
      const point = chart.points[i]
      star.visible = !!point
      if (!point) continue
      const [x, y] = point
      const d = depth + Math.sin(i * 1.64) * 4
      star.position
        .set((x - 74.5) * scale * unit, (50 - y) * scale * unit + height * 0.043 * unit, -depth)
        .multiplyScalar(d / depth)
        .applyQuaternion(orient.quaternion)
        .add(orient.position)
      light.setXYZ(i, star.position.x, star.position.y, star.position.z)
    }
    flare.setDrawRange(0, chart.points.length)
    light.needsUpdate = true
    stars.material.uniforms.diameter.value = clamp(height * 0.102, 46, 97) * Math.min(1.45, devicePixelRatio)
    const paths = chart.points.slice(1).map((_, i) => [i, i + 1])
    for (const [a, b] of chart.joins) paths.push([a, b])
    for (const [i, link] of lines.entries()) {
      if (!paths[i]) continue
      const [a, b] = paths[i]
      link.from.copy(picks[a].position)
      link.delta.subVectors(picks[b].position, link.from)
      link.line.quaternion.setFromUnitVectors(up, link.delta.clone().normalize())
    }
  }
  function targets() {
    return charts[index].points.map((_, i) => {
      const p = picks[i].getWorldPosition(tip).project(view.camera)
      return { x: ((p.x + 1) * width) / 2, y: ((1 - p.y) * height) / 2 }
    })
  }
  function follow(i = -1, x = 0, y = 0) {
    thread.visible = false
    if (i < 0 || i + 1 === charts[index].points.length) return
    const anchor = picks[i].position
    // Unproject at the true depth of the last star, including its parallax.
    const z = picks[i].getWorldPosition(tip).project(view.camera).z
    tip.set((2 * x) / width - 1, 1 - (2 * y) / height, z).unproject(view.camera)
    field.worldToLocal(tip)
    direction.subVectors(tip, anchor)
    const length = direction.length()
    if (length < 6 * unit) return
    thread.scale.set(unit, length, unit)
    thread.quaternion.setFromUnitVectors(up, direction.normalize())
    thread.position.lerpVectors(anchor, tip, 0.5)
    thread.visible = true
  }
  function draw(indexNow: number, completed: number, drawing: boolean) {
    if (!width || index !== indexNow) {
      index = indexNow
      position()
      for (const link of lines) link.t = 0
    }
    step = completed
    const chart = charts[index]
    done = !drawing && step === chart.points.length
    for (const [i, link] of lines.entries()) {
      link.show = i < step - 1 || (done && i < step - 1 + chart.joins.length)
      if (!link.show) link.t = 0
      else if (drawing) link.t = 1
    }
  }
  function tick(dt: number, reduced: boolean, aligned: boolean) {
    if (!field.visible) return
    if (innerWidth !== width || innerHeight !== height) position()
    const t = stars.material.uniforms.time
    if (!reduced) t.value += dt
    for (const [i, star] of picks.entries()) {
      const next = i === step && aligned
      star.material.color.set(next ? '#ffc061' : i < step ? '#ffedb5' : '#fffdf5')
      const scale = i < step ? 5.5 : next ? 6.4 : 4.35
      star.scale.setScalar(unit * (scale + (reduced ? 0 : 0.65 * Math.sin(t.value * 2.8 + i * 4.2))))
    }
    for (const link of lines) {
      link.line.visible = link.show
      if (!link.show) continue
      link.t = reduced ? 1 : Math.min(1, link.t + dt * 3.6)
      const r = unit * (done ? 1.1 : 0.86)
      link.line.scale.set(r, link.delta.length() * link.t, r)
      link.line.position.copy(link.from).addScaledVector(link.delta, link.t * 0.5)
    }
  }
  return { field, picks, draw, tick, follow, targets }
}

export function scope(view: SceneView) {
  const { host, ctx } = view
  const room = host.scene.getObjectByName('observatory · inside')
  const telescope = room?.getObjectByName('Telescope')
  const atlas = constellations(view)
  const moonlight=view.moonlight=new Moonlight(ctx)
  view.onExit(()=>moonlight.stop(false))
  const dust = lensDust(view)
  const yaw = telescope?.rotation.z ?? 0
  const reduced = ctx.reduced()
  let opened = false,
    aligned = false,
    tilt = 0,
    twilight = 0,
    phase = 1,
    from = 0,
    to = 0
  let aimed: (() => void) | undefined
  const scopeButton = document.createElement('button')
  scopeButton.type = 'button'
  scopeButton.dataset.scope = ''
  scopeButton.setAttribute('aria-label', 'Look through the telescope')
  ctx.stage.append(scopeButton)
  if (telescope) view.contact(scopeButton, telescope, 0.33)
  else {
    scopeButton.className = 'wbp-scope-fallback'
    scopeButton.textContent = 'Look up'
  }
  function click(e: MouseEvent) {
    if (opened || !telescope || ctx.paused() || (e.target instanceof Element && e.target.closest('button')))
      return
    if (view.sight(e.clientX / innerWidth, e.clientY / innerHeight).intersectObject(telescope, true).length)
      scopeButton.click()
  }
  ctx.stage.addEventListener('click', click, { signal: ctx.signal })
  function turn(bearing: number, notify: () => void) {
    from = host.azimuth
    to = bearing * stepAngle
    phase = 0
    aimed = notify
  }
  function open(bearing: number, notify: () => void, duration = 0) {
    if (opened) return
    opened = true
    // Stay beside the brass tube while the sun sinks behind the windows.
    // With a dark sky the eye can move to the glass immediately.
    twilight = reduced ? 0 : Math.max(0, duration - 1.05)
    scopeButton.hidden = true
    turn(bearing, notify)
  }
  view.tick = (dt) => {
    dust()
    if (!opened) return
    const end = 1.68 + twilight
    tilt = reduced ? end : Math.min(end, tilt + dt)
    if (telescope) telescope.rotation.z = yaw + 0.125 * smooth(0, 0.44 + twilight, tilt)
    host.skyTilt = smooth(0.44 + twilight, end, tilt)
    atlas.field.visible = host.skyTilt > 0.96 && !moonlight.water
    if (phase < 1) {
      phase = reduced ? 1 : Math.min(1, phase + dt * 3.2)
      host.azimuth = mix(from, to, smooth(0, 1, phase))
    }
    if (aimed && phase === 1 && tilt === end) {
      const cb = aimed
      aimed = undefined
      cb()
    }
    atlas.tick(dt, reduced, aligned)
  }
  view.onExit(() => {
    if (telescope) telescope.rotation.z = yaw
  })
  return {
    scopeButton,
    moonlight,
    open,
    turn,
    targets: atlas.targets,
    follow: atlas.follow,
    show(index: number, step: number, ready: boolean, drawing = false) {
      aligned = ready
      atlas.draw(index, step, drawing)
    },
    bind(button: HTMLButtonElement, i: number) {
      view.contact(button, atlas.picks[i])
    },
  }
}

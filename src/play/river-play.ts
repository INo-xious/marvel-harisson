import { portraitFrame } from '../world/framing'
import * as T from 'three'
import { activityView } from '../world/lenses'
import { P } from '../world/mesh'
import { clamp, smooth } from '../geo'
import { aimX, aimY, castDuration, biteDelay, castingField, type Angling, type Phase } from './angling'
import type { SceneView } from './views'
import type { Species } from './model'
import { Swimmer } from './swimmers'
import { Rod, Ripples } from './rig'
import { Supper } from './offering'

const { cos, sin, atan2, PI } = Math
const size = [0.59, 0.73, 0.68, 0.81]
const plane = new T.Plane(P(0, 1, 0), 0)
const up = P(0, 1, 0)

function near(out: T.Vector3, camera: T.PerspectiveCamera, x: number, y: number, d: number) {
  const unit = Math.tan((camera.fov * PI) / 360) * d
  return out
    .set((x * 2 - 1) * camera.aspect * unit, (1 - y * 2) * unit, -d)
    .applyQuaternion(camera.quaternion)
    .add(camera.position)
}

export function fishingRig(view: SceneView, g: Angling, shoal: Species[]) {
  const { ctx } = view
  const lake = ctx.place() === 'lake',
    reduced = ctx.reduced()
  const camera = new T.PerspectiveCamera()
  const targets = new T.Raycaster()
  const ndc = new T.Vector2()
  const rod = new Rod(view),
    ripples = new Ripples(view)
  const homes = shoal.map(() => P())
  let aspect = 0,
    width = 0,
    height = 0
  let field = castingField(innerWidth, innerHeight)
  const handPoint = P(),
    tipPoint = P(),
    highTip = P(),
    liftPoint = P()
  const swimming = P(),
    taking = P(),
    leaving = P(),
    retrieval = P()
  const faceQ = new T.Quaternion(),
    faceAngle = new T.Euler()
  function surface(x: number, y: number, v: T.Vector3) {
    const pixel = field.project(x)
    ndc.set((pixel * 2) / innerWidth - 1, 1 - y * 2)
    targets.setFromCamera(ndc, camera)
    targets.ray.intersectPlane(plane, v)
    return v
  }
  function frameCamera() {
    const lens = activityView('fish', lake ? 'lake' : 'bridge', {
      eye: [0, 0, 0],
      target: [0, 0, 0],
      fov: 54,
      day: 0,
      mist: 0,
    })
    width = innerWidth
    height = innerHeight
    field = castingField(width, height)
    aspect = camera.aspect = innerWidth / innerHeight
    camera.position.set(...lens.eye)
    camera.lookAt(...lens.target)
    camera.fov = lens.fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // Reel toward a point of water still visible above the controls.
    // A fixed fraction of camera distance can pull the float entirely off
    // the bottom of a small viewport before the fish clears the surface.
    surface(0.48, clamp(1 - 134 / height, 0.622, 0.742), retrieval)
    homes.forEach((v, i) => surface(aimX[i], aimY[i], v))
  }
  frameCamera()
  const fish = shoal.map((id, i) => {
    const swimmer = new Swimmer(id, view)
    swimmer.mesh.scale.setScalar(size[id])
    swimmer.mesh.position.copy(homes[i])
    swimmer.mesh.position.y = -0.115
    return { swimmer, mesh: swimmer.mesh, id, i, time: i * 2.6 }
  })
  const spot = P(),
    at = P(),
    castFrom = P(),
    lineEnd = P(),
    mouth = P()
  const liftFrom = P(),
    oldRotation = new T.Quaternion(),
    orient = new T.Quaternion()
  let release:
    undefined | { i: number; age: number; start: T.Vector3; rotation: T.Quaternion }
  let supper: Supper | undefined
  let was: Phase = 'idle',
    age = 0,
    elapsed = 0,
    reel = 0
  let landed = 0,
    lead = 1,
    splash = 0
  function reset(share: boolean, first: boolean) {
    const moth = ctx.moth?.()
    if (share && moth) {
      supper ??= new Supper(view, moth)
      supper.begin(fish[lead].swimmer, first)
      was = 'idle'
      return true
    }
    const { mesh } = fish[lead]
    release = { i: lead, age: 0, start: mesh.position.clone(), rotation: mesh.quaternion.clone() }
    return false
  }
  function again() {
    supper?.finish()
    fish[lead].mesh.position.copy(homes[lead]).setY(-.18)
    ripples.tick(2, at, false, elapsed)
  }
  function animate(dt: number) {
    if (supper?.active) {
      supper.frame()
      return
    }
    if (width !== innerWidth || height !== innerHeight) frameCamera()
    if (g.phase !== was) {
      age = 0
      if (g.phase === 'wait' && !reduced) ripples.splash(spot)
      if (g.phase === 'bite' && !reduced) ripples.splash(spot, 0.81)
      if (g.phase === 'cast') {
        castFrom.copy(rod.buoy.position)
        lead = g.lane
      }
      if (g.phase === 'landed') {
        const { mesh } = fish[lead]
        liftFrom.copy(mesh.position)
        oldRotation.copy(mesh.quaternion)
        landed = 0
        if (!reduced) ripples.splash(at, 1.22)
      }
      was = g.phase
    }
    age += dt
    elapsed += reduced ? 0 : dt
    if (g.reeling) reel += reduced ? 0 : dt * 8.4
    const casting = g.phase === 'cast',
      fighting = g.phase === 'fight',
      biting = g.phase === 'bite'
    const landedNow = g.phase === 'landed',
      free = g.phase === 'idle',
      waiting = g.phase === 'wait'
    const cast = reduced ? 1 : clamp(g.age / castDuration)
    const throwArc = casting ? Math.sin(PI * cast) : 0
    const surge = fighting && g.reeling && !reduced ? sin(elapsed * 16) * 0.012 : 0
    const power = fighting ? g.tension : 0
    const viewCam = view.camera,
      narrow = portraitFrame(aspect)
    const hand = near(handPoint, viewCam, narrow ? 1.017 : 0.949, 1.26, 0.55)
    const flick = casting
      ? -0.26 * Math.sin(Math.PI * smooth(0, 0.46, cast)) + 0.13 * Math.sin(Math.PI * smooth(0.34, 1, cast))
      : 0
    const tip = near(tipPoint, viewCam, narrow ? 0.846 : 0.775, 0.323 + power * 0.16 + surge + flick, 2.23)
    const rising = landedNow
      ? reduced
        ? 1
        : smooth(0, 0.39, age)
      : release
        ? reduced
          ? 0
          : 1 - smooth(0, 0.38, release.age)
        : 0
    if (rising) tip.lerp(near(highTip, viewCam, 0.6, 0.061, 1.21), rising)
    rod.pose(hand, tip, power, reel)
    surface(g.x, g.y, spot)
    rod.aim.visible = free
    rod.aim.position.copy(spot)
    rod.aim.position.y = 0.034
    rod.aim.rotation.y = elapsed * 0.28
    rod.aim.scale.setScalar(1 + 0.077 * Math.sin(elapsed * 2.25))
    at.copy(spot)
    if (free) {
      at.copy(tip)
      at.y -= 0.68
      at.x += 0.034 * Math.sin(elapsed * 2.35)
      at.z += 0.068 * Math.sin(elapsed * 1.97)
    } else if (casting) {
      at.lerpVectors(castFrom, spot, cast)
      at.y += throwArc * 1.32
    } else if (fighting) {
      const a = smooth(0, 1, g.pull)
      at.lerpVectors(spot, retrieval, a)
      const drift = 0.29 * Math.sin(elapsed * (2.5 + g.species * 0.31)) * (1 - a * 0.7)
      if (lake) at.x += drift
      else at.z += drift
      splash -= dt
      if (splash <= 0 && !reduced) {
        ripples.splash(at, 0.42 + 0.15 * g.tension)
        splash = 0.64
      }
    }
    if (waiting || biting || fighting) {
      at.y = 0.018 + 0.014 * cos(elapsed * 5.8)
      if (biting) at.y -= reduced ? 0.07 : 0.069 + 0.09 * Math.sin(age * 13)
      if (fighting) at.y -= 0.025
    }
    rod.buoy.visible = !landedNow
    rod.buoy.position.copy(at)
    rod.buoy.rotation.z = 0.085 * Math.sin(elapsed * 4.33) + (fighting ? 0.66 : 0)
    lineEnd.copy(at)
    lineEnd.y += 0.147
    if (waiting || biting || fighting) mouth.copy(at)
    for (const f of fish) {
      const { mesh, id, i, swimmer } = f
      const hooked = lead === i
      const goal = homes[i]
      const speed = 0.62 + 0.16 * i,
        t = elapsed * speed + 2.14 * i
      const radius = narrow ? 0.25 : 0.51
      const target = swimming.set(
        goal.x + (lake ? radius : 0.47) * cos(t),
        -0.184 + 0.014 * Math.sin(2.9 * t),
        goal.z + (lake ? 0.62 : radius) * sin(t),
      )
      const driftX = -(lake ? radius : 0.47) * Math.sin(t),
        driftZ = (lake ? 0.62 : radius) * Math.cos(t)
      let angle = -atan2(driftZ, driftX)
      let strength = 0.57,
        beat = 5.74 + id * 0.45
      const length = size[id]
      if (hooked && (waiting || biting || fighting)) {
        const approach = waiting ? smooth(0.14, biteDelay[id] * 0.93, g.age) : 1
        const x = fighting ? camera.position.x - mouth.x : mouth.x - goal.x + (lake ? 0.32 : -0.27)
        const z = fighting ? camera.position.z - mouth.z : mouth.z - goal.z + (lake ? 0.47 : 0.33)
        const dir =
          -atan2(z, x) + (fighting ? 0.56 * Math.sin(elapsed * 4.94) : 0.14 * Math.sin(elapsed * 3.12))
        angle += atan2(Math.sin(dir - angle), Math.cos(dir - angle)) * approach
        const head = taking.copy(mouth)
        head.y = fighting ? -0.055 : biting ? -0.073 : -0.09
        if (fighting && g.reeling) head.y += 0.061 * Math.sin(elapsed * 9.4)
        head.x -= 0.47 * length * Math.cos(dir)
        head.z += 0.47 * length * Math.sin(dir)
        target.lerp(head, approach)
        strength = fighting ? 1.58 : 0.83
        beat = fighting ? 16 : 8.5
      }
      f.time += reduced ? 0 : dt * beat
      let lift = 0
      if (hooked && landedNow) {
        landed += dt
        const u = reduced ? 1 : smooth(0, 0.49, landed)
        const dist = length / (Math.min(0.64 * aspect, 0.49) * Math.tan((viewCam.fov * PI) / 360) * 2)
        const z = Math.min(2.32, Math.max(0.88, dist))
        const focus = near(
          liftPoint,
          viewCam,
          0.47 + 0.012 * sin(elapsed * 2.75),
          0.465 + 0.008 * sin(elapsed * 5.3),
          z,
        )
        const tilt = 1.055 + 0.07 * sin(elapsed * 2.46)
        orient.copy(viewCam.quaternion)
        orient.multiply(
          faceQ.setFromEuler(faceAngle.set(0.045, 0.06 + 0.19 * sin(elapsed * 2.21), tilt, 'ZXY')),
        )
        mesh.position.lerpVectors(liftFrom, focus, u)
        mesh.quaternion.slerpQuaternions(oldRotation, orient, u)
        lift = u
        strength = 0.38 + 0.5 * Math.pow(Math.max(0, sin(elapsed * 3.6)), 5)
        lineEnd
          .set(0.48 * length, 0, 0)
          .applyQuaternion(mesh.quaternion)
          .add(mesh.position)
      } else if (release?.i === i) {
        release.age += dt
        const t = reduced ? 1 : clamp(release.age / 0.67)
        const end = leaving.copy(homes[i]).lerp(camera.position, 0.34)
        end.y = -0.121
        mesh.position.lerpVectors(release.start, end, t)
        mesh.position.y += Math.sin(t * PI) * 0.39
        orient.setFromAxisAngle(up, angle)
        mesh.quaternion.slerpQuaternions(release.rotation, orient, t)
        strength = 1.28
        lift = 1 - t
        if (t === 1) {
          if (!reduced) ripples.splash(end, 0.95)
          release = undefined
        }
      } else {
        mesh.position.lerp(target, reduced ? 1 : 1 - Math.exp(-dt * 13))
        orient.setFromAxisAngle(up, angle)
        mesh.quaternion.slerp(orient, reduced ? 1 : 1 - Math.exp(-dt * (fighting ? 13 : 6)))
      }
      swimmer.bend(f.time, strength, lift)
    }
    if (fighting) lineEnd.y -= 0.03
    rod.thread(
      lineEnd,
      fighting ? 0.047 * (1 - power) : landedNow ? 0.012 : free ? 0.01 : casting ? 0.18 : 0.13,
    )
    ripples.tick(dt, at, !reduced && (waiting || biting || fighting), elapsed)
  }
  view.tick = animate
  return { reset, again }
}

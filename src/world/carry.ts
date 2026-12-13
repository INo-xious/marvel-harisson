import * as T from 'three'
import { mix, smooth } from '../geo'

// Let the first few centimetres follow the shears. Then take the stem in
// hand. The camera can be in the middle of a turn towards the butterfly.
// Follow its axes so the tip can reach the real journal in every framing.
export function carryToBook(
  flower: T.Group,
  eye: T.PerspectiveCamera,
  mark: () => { x: number; y: number },
  following: boolean,
) {
  const bed = flower.parent!
  const from = eye.worldToLocal(flower.getWorldPosition(new T.Vector3()))
  const depth = -from.z
  const narrow = () => Math.min(innerWidth, innerHeight)
  const unit = (z: number) => (2 * z) / (eye.projectionMatrix.elements[5] * innerHeight)
  const start = flower.scale.clone().multiplyScalar(1 / (unit(depth) * narrow()))
  from.applyMatrix4(eye.projectionMatrix)

  const turned = new T.Quaternion()
  const tilt = new T.Euler()
  const local = new T.Vector3()
  const angle = bed.getWorldQuaternion(new T.Quaternion()).invert()
  const target = new T.Quaternion()
  return (age: number) => {
    const take = smooth(0.006, 0.17, age)
    if (!take) return
    const u = smooth(0.055, 0.694, age)
    const v = smooth(0.308, 0.874, age)
    const arch = Math.sin(Math.PI * u)
    const end = mark()
    // As the lens rises with the swallowtail, pass underneath its wings.
    // With all three pots in view the lens holds still. Lift straight away.
    const x = mix((1 + from.x) * 0.5 * innerWidth, end.x, u) + narrow() * 0.033 * Math.sin(Math.PI * u ** 1.6)
    const y =
      mix((1 - from.y) * 0.5 * innerHeight, end.y, v * v) + narrow() * (following ? 0.184 : -0.079) * arch
    const away = mix(depth, Math.min(0.48, depth * 0.41), smooth(0.04, 0.51, age))
    const pixel = unit(away)
    local.set((x - innerWidth * 0.5) * pixel, (innerHeight * 0.5 - y) * pixel, -away)
    bed.worldToLocal(eye.localToWorld(local))
    flower.position.lerp(local, take)
    const shrink = 1 - smooth(0.07, 0.949, age)
    flower.scale.lerp(local.copy(start).multiplyScalar(narrow() * pixel * Math.max(0.0001, shrink)), take)
    // Show a brief glimpse of the underside, then face the reader.
    tilt.set(0.56 - 0.62 * arch, 0.82 * arch, -0.39 * u - 0.43 * arch, 'ZXY')
    target.copy(angle).multiply(eye.quaternion).multiply(turned.setFromEuler(tilt))
    flower.quaternion.slerp(target, take)
  }
}

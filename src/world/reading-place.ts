import { localLens } from './lenses'
import type { Lens } from './valley'
import type { PerspectiveCamera } from 'three'
import { framing, type Study } from '../folio/framing'
export { study, type Study } from '../folio/framing'

// Shift the film plane, without toeing in the camera. A window above the
// text on a phone and a tall one beside it on desktop retain the same
// perspective and principal point on the object. No movement on scroll.
export function frameStudy(detail: Study, day: number, cam: PerspectiveCamera, window: DOMRect): Lens {
  const { eye, focus, house } = detail
  const w = innerWidth,
    h = innerHeight
  const d = Math.hypot(eye[0] - focus[0], eye[1] - focus[1], eye[2] - focus[2])
  const { span, cx, cy } = framing(detail, window)
  const fov = (360 / Math.PI) * Math.atan((span * h) / (2 * d))
  cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h)
  return house ? localLens(house, eye, focus, fov, day) : { eye, target: focus, fov, day, mist: 0 }
}

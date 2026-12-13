import type { PlayContext } from './context'

// In close-up a fast downstroke makes a slight paper sound. The slow
// movements at rest don't. Start in silence even when opening mid-flight.
export function wingSound(sound: PlayContext['sound']) {
 let previous: number | undefined, resting = false
 return (angle: number, contact: boolean, dt: number) => {
  if (previous !== undefined && dt > 0) {
   if (previous > .56 && angle <= .56 && !contact) {
    const strength = Math.min(1, (previous - angle) / (dt * 22))
    if (strength > .135) sound('wing', strength)
   }
   if (!resting && contact) sound('dew')
  }
  previous = angle
  resting = contact
 }
}

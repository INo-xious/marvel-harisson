import { random, TAU } from '../geo'

// The same small shower feeds the can, seed envelopes and garden sounds.
// The zero-phase drop cues the first visible contact and starts the sound.
// The rest form a single grain of audio, using one voice per pot.
const rng = random(310)
export const first = { plant: .358, water: .383 }
export const flight = { plant: .365, water: .312 }
export const spread = { plant: .154, water: .505 }
export const drift = .024
export const grains = 9
export const drops = Array.from({ length: 72 }, (_, i) => [
  rng.range(.002, .089), rng.range(0, TAU), i ? rng.next() : 0,
] as const)
export const lag = (kind: 'plant' | 'water', phase: number) => (spread[kind] + drift) * phase

// The attic upright uses locally generated strings. Three adjacent semitones
// share one short mono buffer. Unplayed strings cost nothing to keep around.
const sampleRate = 24000
const partials = [1, .681, .384, .205, .108, .065, .043, .024, .086, .078, .057, .041, .028, .021, .013, .006, .017]
const { PI, sin, cos, min, round, exp, sqrt } = Math
function string(context: AudioContext, midi: number) {
  const f = 440 * 2 ** ((midi - 69) / 12)
  const seconds = min(5.8, 4.65 * (260 / f) ** .36)
  const sample = context.createBuffer(1, round(sampleRate * seconds), sampleRate)
  const data = sample.getChannelData(0)
  const stiffness = .00011 + .000005 * (midi - 56) ** 2 / 8
  // The high partials of a steel wire sit just above the harmonic series.
  // Each mode rings down at a different speed. A second string beats
  // slightly out of tune against the first few modes.
  function mode(hz: number, amplitude: number, decay: number, phase: number) {
    const a = 2 * PI * hz / sampleRate
    const r = exp(-decay / sampleRate), b = 2 * cos(a) * r, c = r * r
    let x = sin(phase) * amplitude, before = sin(phase - a) * amplitude / r
    const n = min(data.length, round(8 * sampleRate / decay))
    for (let i = 0; i < n; i++) {
      data[i] += x
      const next = x * b - before * c
      before = x
      x = next
    }
  }
  for (const [i, level] of partials.entries()) {
    const n = i + 1
    const hz = f * n * sqrt((1 + stiffness * n * n) / (1 + stiffness))
    if (hz > 9200) break
    const decay = (6.37 + 1.473 * n ** 1.34) / seconds
    const weight = level * (1 - min(.45, (hz / 9200) ** 2))
    mode(hz, weight, decay, -.804 * n)
    if (hz > 760) mode(hz * 1.000557, weight * .892, 55 + 3*n, .129 * i)
    if (n <= 4) mode(hz * 1.00188, weight * .59, decay * 1.021, -.804 * n + .302)
  }
  // A low soundboard knock just behind the attack.
  mode(189, .171, 33, -.594)
  mode(92, .132, 39, -.51)
  // A brief felt impact. Taper both ends of the sound to avoid clicks.
  let seed = midi * 123, low = 0
  for (let i = 0; i < data.length; i++) {
    let hammer = 0
    if (i < 1900) {
      seed = (1664525 * seed + 1013904223) >>> 0
      low = .6 * low + .4 * (seed / 2147483648 - 1)
      hammer = low * .72 * exp(-i / 618)
    }
    data[i] = (data[i] + hammer) * min(1, i / 118, (sample.length - i) / 3960) * .214
  }
  return sample
}

interface Voice {
  midi: number
  source: AudioBufferSourceNode
  envelope: GainNode
  released: boolean
}

export class Strings {
  private ctx?: AudioContext
  private voices = new Set<Voice>()
  private tails = new Set<Voice>()
  private samples = new Map<number,AudioBuffer>()
  private pedal = false
  private room?: ConvolverNode

  private damp(voice: Voice, fast: boolean) {
    const { currentTime: t } = voice.source.context
    const end = fast ? .032 : .41
    const level = voice.envelope.gain
    level.cancelScheduledValues(t)
    level.setTargetAtTime(0, t, end / 6)
    voice.source.stop(t + end)
    this.voices.delete(voice)
    if (!fast) this.tails.add(voice)
  }
  press(ctx: AudioContext | undefined, midi: number) {
    if (!ctx || ctx.state === 'closed') return
    if (this.ctx !== ctx) {
      this.close()
      this.ctx = ctx
      // Short early reflections in the timber loft. One response shared
      // by all strings, soft enough to keep repeated notes distinct.
      const answer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .69), ctx.sampleRate)
      const noise = answer.getChannelData(0)
      let seed = 329
      for (let i = 0; i < noise.length; i++) {
        seed = (seed * 16807) % 2147483647
        const t = i / ctx.sampleRate
        noise[i] = t < .017 ? 0 : (.5 - seed / 2147483647) * exp(-t * 8.36)
      }
      this.room = ctx.createConvolver()
      this.room.buffer = answer
      const reflection = ctx.createGain()
      reflection.gain.value = .42
      this.room.connect(reflection).connect(ctx.destination)
    }
    // A newly struck hammer damps any lingering resonance on its own key.
    for (const voice of this.voices) if (voice.midi === midi) this.damp(voice, false)
    if (this.voices.size >= 20) this.damp(this.voices.values().next().value!, true)
    const base = round(midi / 3) * 3
    const sample = this.samples.get(base) ?? string(ctx, base)
    this.samples.set(base, sample)
    const source = ctx.createBufferSource(), envelope = ctx.createGain()
    source.buffer = sample
    source.playbackRate.value = 2 ** ((midi - base) / 12)
    envelope.gain.value = .235 * min(1.25, 1 + (60 - midi) / 102)
    source.connect(envelope)
    const pan = ctx.createStereoPanner?.()
    if (pan) {
      pan.pan.value = (midi - 60) / 64
      envelope.connect(pan)
    }
    const output = pan ?? envelope
    output.connect(ctx.destination)
    if (this.room) output.connect(this.room)
    const voice = {midi, source, envelope, released: false}
    this.voices.add(voice)
    source.onended = () => {
      source.disconnect()
      envelope.disconnect()
      pan?.disconnect()
      this.voices.delete(voice)
      this.tails.delete(voice)
    }
    source.start()
  }
  release(midi: number) {
    for (const voice of this.voices) if (voice.midi === midi) {
      voice.released = true
      if (!this.pedal) this.damp(voice, false)
    }
  }
  sustain(on: boolean) {
    this.pedal = on
    if (!on) for (const voice of this.voices) if (voice.released) this.damp(voice, false)
  }
  close() {
    for (const voice of this.voices) this.damp(voice, true)
    for (const tail of this.tails) this.damp(tail, true)
    this.tails.clear()
    this.room?.disconnect()
    this.room = undefined
    this.ctx = undefined
    this.samples.clear()
  }
}

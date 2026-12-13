import { clamp, random, smooth, TAU } from '../geo'
import { answer } from './kingfisher'
import { drops, grains, lag } from '../play/sprinkle'

// Original mono sources. A fixed sample rate keeps their size independent of
// the output device. The audio graph positions and tunes them at playback.
const rate = 18000
const n = (seconds: number) => Math.round(rate * seconds)

export function makePalette(ctx: BaseAudioContext) {
  const { range, next } = random(9332)
  const white = () => next() * 2 - 1

  function sample(seconds: number, write: (a: Float32Array) => void, loop = false) {
    const b = ctx.createBuffer(1, n(seconds), rate)
    const a = b.getChannelData(0)
    write(a)
    if (!loop) {
      for (let i = 0; i < Math.min(22, a.length); i++) a[i] *= i / 22
      const tail = Math.min(400, a.length / 4)
      for (let i = 0; i < tail; i++) a[a.length - i - 1] *= i / tail
    } else {
      // Continue the final waveform through the join, then crossfade.
      const join = 704
      for (let i = 0; i < join; i++) {
        const alpha = i / join
        a[i] = a[i] * alpha + a[a.length - join + i] * (1 - alpha)
      }
      // Loop sources exclude the small overlap at the end.
      const out = ctx.createBuffer(1, a.length - join, rate)
      out.getChannelData(0).set(a.subarray(0, out.length))
      return out
    }
    return b
  }

  // Resonant modes of string, ceramic and wood. Each partial has its own
  // decay in seconds to lose about 52 dB, with a tiny inharmonic stretch.
  function modes(seconds: number, shapes: number[][], strike = 0) {
    return sample(seconds, a => {
      for (const [freq, level, decay] of shapes) {
        const c = 2 * Math.cos(TAU * freq / rate)
        const f = Math.exp(-6 / n(decay))
        let v = 0, prev = -Math.sin(TAU * freq / rate), amp = level
        for (let i = 0; i < Math.min(a.length, n(decay * 1.15)); i++) {
          a[i] += v * amp * Math.min(i / 60, 1)
          const vv = c * v - prev
          prev = v
          v = vv
          amp *= f
        }
      }
      let last = 0
      for (let i = 0; i < n(.064); i++) {
        last += .48 * (white() - last)
        a[i] += last * strike * (1 - i / n(.064)) ** 4
      }
    })
  }

  // D strings, played near the neck. A second string just off unison
  // leaves a faint shimmer as the two pitches come back into phase.
  const strings = modes(2.9, [
    [293.66, .37, 2.7], [294.38, .14, 1.9], [587.8, .24, 1.32],
    [881.9, .126, .83], [1177, .067, .48], [1473, .04, .36],
    [1774, .017, .23], [2653, .048, .095], [202, .083, .081]
  ], .188)
  const chime = modes(3.5, [
    [587.33, .44, 3.4], [586, .14, 2.9], [1178, .11, 1.8],
    [1591, .07, .86], [2323, .033, .47], [3159, .02, .31]
  ], .026)
  const knock = modes(.35, [[126, .36, .25], [231, .19, .17], [385, .11, .1], [682, .085, .14]], .21)
  const tooth = modes(.113, [[408, .27, .079], [1120, .17, .044], [2091, .12, .07]], .54)

  // A branch flexing in the wind, or the mill axle under load. Slowly
  // changing the pulse interval gives the impression of wood slipping.
  const creak = sample(.73, a => {
    let phase = 0, friction = 0
    for (let i = 0; i < a.length; i++) {
      const v = i / a.length
      phase += TAU * (113 + 21 * Math.sin(v * 5) + 7 * white() + 2 * Math.sin(v * 90)) / rate
      friction += .23 * (white() - friction)
      const slip = .53 + .27 * Math.sin(phase * .281) + .12 * Math.sin(phase * .449)
      a[i] = Math.sin(Math.PI * v) * slip * (Math.sin(phase) * .32 +
        Math.sin(phase * 2) * .13 + Math.sin(phase * 4) * .087 + friction * .35)
    }
  })

  // The live stage replaces these two buffers with Moth's recordings
  // after sound is enabled. On a failed fetch keep a breath of soft fur
  // with irregular little pulses, without a sustained oscillator.
  const purr = sample(2.54, a => {
    const {range}=random(5361)
    let body=0, air=0, phase=0, pace=24, weight=1
    for(let i=0;i<a.length;i++){
      const t=i/rate, exhale=smooth(.8,1.09,t)*(1-smooth(1.69,1.93,t))
      if((phase+=pace/rate)>=1){
        phase-=1;pace=range(21.8,26.4)-exhale*1.4;weight=range(.63,1)
      }
      const breeze=white()
      body+=(breeze-body)*.058
      air+=(breeze-air)*.26
      const breath=smooth(0,.19,t)*smooth(2.54,1.97,t)*(1-.76*Math.pow(Math.abs(Math.sin(3.51*t-1.33)),9))
      const pulse=Math.exp(-43*(phase-.22)**2)
      a[i]=breath*(.25+weight*pulse)*(.63*body+(.066+.11*exhale)*(air-body))
    }
  })
  const mew = ctx.createBuffer(1,1,rate)
  // A pair of light, damped lip noises. One trigger per actual bite.
  const nibble=sample(.178,a=>{
    let lip=0
    for(let i=0;i<a.length;i++){
      const t=i/rate, first=Math.exp(-((t-.024)**2)*4800),second=Math.exp(-((t-.098)**2)*2800)
      lip+=.29*(white()-lip)
      a[i]=.52*lip*(first+.49*second)+.064*second*Math.sin(TAU*(405-543*t)*t)
    }
  })

  // Leaves and soft scrapes share a patch of filtered noise. Playback
  // offsets, bandwidth and envelopes separate gusts, paper and footsteps.
  const canopy = sample(5.94, a => {
    let wood = 0, low = 0, high = 0
    for (let i = 0; i < a.length; i++) {
      const r = white()
      wood += .009 * (r - wood)
      low += .084 * (r - low)
      high += .43 * (r - high)
      a[i] = low * .3 + high * .101 + wood * .82 + .02 * r
    }
  }, true)

  // A turbulent undercurrent with small rising air bubbles. Lower and
  // higher clusters drift in and out of sync on opposite banks.
  const brook = sample(7.3, a => {
    let rock = 0, current = 0, surface = 0
    for (let i = 0; i < a.length; i++) {
      const r = white()
      rock += .024 * (r - rock)
      current += .147 * (r - current)
      surface += .43 * (r - surface)
      a[i] = .285 * current + .061 * surface - .21 * rock
    }
    const cycle = Float32Array.from({length: 1024}, (_, i) => Math.sin(TAU * i / 1024))
    for (let k = 0; k < 1640; k++) {
      const start = Math.floor(next() * a.length)
      const f = 270 + next() ** 2 * 1330
      const length = n(range(5, 25) / f)
      const amount = range(.052, .144) * (next() > .91 ? 1.73 : 1)
      let phase = 0, m = start
      for (let j = 0; j < length; j++) {
        const u = j / length
        phase += 1024 * f / rate * (1 + .32 * u)
        a[m++] += cycle[phase & 1023] * amount * (1 - u) ** 2 * Math.min(u * 9, 1)
        if (m === a.length) m = 0
      }
    }
  }, true)

  const hearth = sample(5.27, a => {
    let rumble = 0, flame = 0, crackle = 0
    for (let i = 0; i < a.length; i++) {
      const r = white()
      rumble += .018 * (r - rumble)
      flame += .123 * (r - flame)
      if (next() < .00116) crackle = .05 + .32 * next() ** 3
      crackle *= .99
      a[i] = .92 * rumble + .083 * flame + (.66 * r + .34 * flame) * crackle
    }
  }, true)

  const roof = sample(5.1, a => {
    let low = 0
    for (let i = 0; i < a.length; i++) {
      const r = white()
      low += .21 * (r - low)
      a[i] = .18 * low + .046 * r
    }
    for (let j = 0; j < 223; j++) {
      const start = Math.floor(next() * a.length), f = range(351, 1310)
      const amount = .028 + .18 * next() ** 4
      let prev = -Math.sin(TAU * f / rate), v = 0
      const c = 2 * Math.cos(TAU * f / rate)
      for (let k = 0; k < 360; k++) {
        const amp = 1 - k / 360
        a[(start + k) % a.length] += (.72 * v + .28 * white()) * amp * amp * amp * amount
        const vv = c * v - prev
        prev = v
        v = vv
      }
    }
  }, true)

  const ripple = sample(.37, a => {
    let phase = 0
    for (let i = 0; i < a.length; i++) {
      const t = i / rate
      phase += TAU * (232 + 270 * smooth(0, .113, t)) / rate
      a[i] = .38 * Math.sin(phase) * Math.exp(-23 * t)
    }
  })

  // Two separated phrases. The second bird never simply copies the first.
  function bird(calls: number[][]) {
    return sample(1.23, a => {
      for (const [offset, duration, from, to, bend, vol] of calls) {
        let phase = 0
        for (let j = 0; j < n(duration); j++) {
          const u = j / n(duration)
          const arch = Math.sin(Math.PI * u)
          phase += TAU * (from + (to - from) * u + bend * arch + 15 * Math.sin(u * 22)) / rate
          a[n(offset) + j] += arch * arch * vol * (Math.sin(phase) + .081 * Math.sin(phase * 2))
        }
      }
    })
  }
  const lark = bird([
    [0, .22, 1530, 2400, 470, .37], [.24, .17, 2190, 1720, -88, .30],
    [.52, .14, 1840, 2350, 310, .24], [.68, .17, 1810, 2270, 335, .21]
  ])
  const thrush = bird([
    [0, .31, 1210, 1040, 315, .31], [.33, .15, 1430, 980, 260, .26],
    [.51, .13, 1350, 1040, 210, .25], [.88, .26, 990, 1530, -60, .23]
  ])
  const beckon = bird([
    [0, .297, 820, 1120, 68, .37], [.322, .253, 1120, 917, 77, .29],
  ])
  const reply = bird(answer)
  const cricket = sample(1.38, a => {
    for (const start of [0, .23, .42, .61, 1.06]) {
      const first = n(start), duration = n(range(.096, .143)), f = range(3180, 3260)
      for (let j = 0; j < duration; j++) {
        const s = j / rate, chirr = .5 + .5 * Math.sin(TAU * s * 45)
        a[first + j] = Math.sin(TAU * s * f) * chirr * .36 * Math.sin(Math.PI * j / duration)
      }
    }
  })
  // The air space shrinks as the tea rises. Short, uneven bursts excite
  // the same air column, with a thinner splash in the last few drops.
  const cup = sample(1.34, a => {
    let last = 0, prev = 0, jet = 0, bubble = 0, change = 0, bend = 1
    for (let i = 0; i < a.length; i++) {
      const t = i / rate, level = smooth(0, 1.16, t)
      const pressure = smooth(0, .085, t) * (1 - smooth(1, 1.18, t))
      if (i >= change) {
        change = i + n(range(.011, .062))
        bubble = range(.1, .7)
        bend = range(.87, 1.09)
      }
      jet += .42 * (white() - jet)
      bubble *= .995
      const f = (720 + 640 * level) * (bend - bubble * .28)
      const angle = TAU * f / rate
      const noise = jet * (.032 + .14 * bubble) * pressure
      const tone = 1.948 * Math.cos(angle) * last - .949 * prev + noise * Math.sin(angle)
      prev = last
      last = tone
      a[i] = tone + noise * 1.8
    }
    for (const start of [.017, .14, .57, .631, .958, 1.14, 1.221]) {
      const f = range(385, 782) * (1 + start * .78)
      let phase = 0
      for (let k = 0; k < n(.082); k++) {
        phase += TAU * f * (1 + k / n(.129)) / rate
        a[n(start) + k] += .182 * Math.sin(phase) * Math.min(1, k / 24) * Math.exp(-k / n(.013))
      }
    }
  })
  // Granular sound of individual impacts on the loose soil. The flight
  // times include the slower droplets at the trailing edge of the stream.
  function landing(wet: boolean) {
    return sample(wet ? .69 : .24, a => {
      for (const [r, angle, phase] of drops.slice(0, wet ? drops.length : grains)) {
        const start = n(lag(wet ? 'water' : 'plant', phase))
        // Individual drops are easier to hear before and after the stream.
        const rim = wet && (phase === 0 || phase > .961 || (r > .08 && phase < .33))
        const speed = rim ? range(590, 882) : wet ? range(350, 1240) : range(330, 1130)
        const strength = (rim ? .268 : wet ? .078 : .262) * (1 - 2.1 * r) * range(.58, 1.01)
        const len = n(wet ? .129 : .026)
        const decay = Math.exp(-6.2 / len)
        let wave = angle, ring = strength, soil = 0
        for (let k = 0; k < len; k++) {
          const u = k / len
          wave += TAU * speed * (rim ? .74 + 2.94 * u : wet ? .77 + 1.26 * u : 1) / rate
          soil += (wet ? .24 : .56) * (white() - soil)
          a[start + k] += ring * Math.min(1, k / (wet ? 43 : 10)) *
            (soil * (wet ? 1.17 : 1.63) + Math.sin(wave) * (wet ? .79 : .39))
          ring *= decay
        }
      }
    })
  }
  const spray = landing(true), seeds = landing(false)
  // The cut is a very short surface scrape, followed by the two edges
  // meeting at the far end and a little resonance through both handles.
  const blades = modes(.264, [
    [1232, .16, .114], [2772, .116, .21], [3041, .103, .168], [4976, .05, .053],
  ], .108)
  const snip = sample(.348, a => {
    let edge = 0
    for (let i = 0; i < n(.099); i++) {
      const t = i / rate
      const metal = white()
      edge += .54 * (metal - edge)
      const pressure = smooth(0, .043, t) * (1 - smooth(.067, .098, t))
      a[i] = (metal - edge) * pressure * (.278 + .056 * Math.cos(i * .031))
    }
    const contact = blades.getChannelData(0)
    for (let i = 0; i < contact.length; i++) a[i+n(.064)] += contact[i] * .84
  })
  const motor = sample(.57, a => {
    let bearing = 0
    for(let i=0;i<a.length;i++){
      const t = TAU * i / rate
      const rotor = 97 * t + .029 * Math.sin(11 * t)
      bearing += .37 * (white() - bearing)
      a[i] = (.155 * Math.sin(2 * rotor) + .094 * Math.sin(5 * rotor) +
        .044 * Math.sin(11 * rotor) + .28 * bearing) * (.91 + .09 * Math.sin(rotor))
    }
  }, true)
  return { strings, chime, knock, tooth, creak, purr, mew, nibble, canopy, brook, hearth, roof, ripple, lark, thrush, cricket, cup, beckon, reply, spray, seeds, snip, motor }
}

// A short, diffuse stereo response for close sounds. Early returns from
// banks and timber lead into a damped tail, with no external impulse file.
export function makeSpace(ctx: BaseAudioContext) {
  const { range } = random(8289)
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.26), ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const a = impulse.getChannelData(side)
    let low = 0, energy = 0
    for (let i = Math.floor(ctx.sampleRate * .023); i < a.length; i++) {
      const t = i / ctx.sampleRate
      low += (.51 - t * .29) * (range(-1, 1) - low)
      a[i] = low * Math.exp(-5.7 * t) * clamp((t - .023) * 32)
      energy += a[i] * a[i]
    }
    const scale = .42 / Math.sqrt(energy)
    for (let i = 0; i < a.length; i++) a[i] *= scale
    for (const m of [.039, .067, .112]) a[Math.floor((m + range(-.005, .005)) * ctx.sampleRate)] += .085
  }
  return impulse
}

export type Palette = ReturnType<typeof makePalette>

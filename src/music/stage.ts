import { bell, clamp, crosses, distance, mix, places, plans, pond, random, shore, smooth, toWorld } from '../geo'
import { makePalette, makeSpace, type Palette } from './palette'
import { hz, makeScore, starPitch } from './score'

export type SoundFrame = {
  x: number
  z: number
  day: number
  rain?: number
  moving: number
  place: string
  indoors: boolean
  mill: boolean
  playing: string
}

type Sound = keyof Palette
const [wheelX, , wheelZ] = toWorld('mill', plans.mill.pivots!.Wheel)
const near = (d: number, radius: number) => bell(Math.max(0, d) / radius)

// Separate the instrument, room and listener so the stage can also be
// rendered into an OfflineAudioContext for silent regression tests.
export function makeStage(ctx: BaseAudioContext) {
  const bank = makePalette(ctx)
  const { range, next } = random(20029)
  const output = ctx.createGain()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.knee.value = 9
  limiter.ratio.value = 5
  limiter.attack.value = .006
  limiter.release.value = .24
  const floor = ctx.createBiquadFilter()
  floor.type = 'highpass'
  floor.frequency.value = 41
  floor.Q.value = .65
  const gate = ctx.createGain()
  gate.gain.value = 0
  output.connect(floor).connect(limiter).connect(gate).connect(ctx.destination)
  const space = ctx.createConvolver()
  space.normalize = false
  space.buffer = makeSpace(ctx)
  space.connect(output)

  const sources = new Set<AudioBufferSourceNode>()
  const beds: AudioBufferSourceNode[] = []
  const music = ctx.createGain()
  music.connect(output)
  music.connect(space)

  function loop(sound: Sound, speed: number, pan: number) {
    const source = ctx.createBufferSource()
    const volume = ctx.createGain()
    const stereo = ctx.createStereoPanner()
    volume.gain.value = 0
    stereo.pan.value = pan
    source.buffer = bank[sound]
    source.loop = true
    source.playbackRate.value = speed
    source.connect(volume).connect(stereo).connect(output)
    source.start(0, next() * source.buffer.duration)
    beds.push(source)
    return (t: number, gain: number, position?: number) => {
      volume.gain.setTargetAtTime(gain, t, .27)
      if (position !== undefined) stereo.pan.setTargetAtTime(position, t, .35)
    }
  }
  const rustleL = loop('canopy', .82, -.7)
  const rustleR = loop('canopy', 1.045, .7)
  const under = loop('brook', .74, -.43)
  const surface = loop('brook', 1.15, .43)
  const spout = loop('brook', 1.45, -.2)
  const logs = loop('hearth', .82, -.26)
  const eaves = loop('roof', .87, .23)

  // Resample an entire instrument, including its decay. Noise gestures
  // take a different slice of the buffer and have shaped edges.
  function sound(name: Sound, t: number, level: number, speed = 1, pan = 0, duration = 0, scoring = false) {
    if (!(level > .0008) || sources.size >= 48) return
    const source = ctx.createBufferSource(), gain = ctx.createGain(), stereo = ctx.createStereoPanner()
    source.buffer = bank[name]
    source.playbackRate.value = speed
    stereo.pan.value = clamp(pan, -1, 1)
    source.connect(gain).connect(stereo)
    stereo.connect(scoring ? music : output)
    if (!scoring && !duration) stereo.connect(space)
    if (duration) {
      const start = next() * Math.max(0, source.buffer.duration - duration * speed)
      gain.gain.value = 0
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(level, t + duration * .16)
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration)
      source.start(t, start)
      source.stop(t + duration + .01)
    } else {
      gain.gain.value = level
      source.start(t)
    }
    sources.add(source)
    source.onended = () => {
      sources.delete(source)
      source.disconnect()
      gain.disconnect()
      stereo.disconnect()
    }
  }

  function note(t: number, pitch: number, level: number, pan: number, glass = false, scoring = false) {
    const root = glass ? 587.33 : 293.66
    sound(glass ? 'chime' : 'strings', t, level, pitch / root, pan, 0, scoring)
  }
  const score = makeScore((t, pitch, gain, pan, glass) => note(t, pitch, gain, pan, glass, true))
  let stride = 0, foot = 1, lastStep = -1, mixAt = 0, birdAt = 0, cricketAt = 0
  let chimeAt = 0, spokeAt = 0, dropAt = 0, emberAt = 0, detailAt = 0, callingUntil = 0
  let here = 'forest'
  const held = new Map<string, number>()

  // One continuous pitch follows measured joint travel. Every tick also
  // schedules its own short coast to silence in case the drive stops.
  let drive: { voice: AudioBufferSourceNode; power: GainNode; last: number } | undefined
  function motor(t: number, radians: number) {
    if (!(radians > .008) || !Number.isFinite(radians)) return
    if (!drive) {
      const voice = ctx.createBufferSource(), power = ctx.createGain()
      const pan = ctx.createStereoPanner()
      pan.pan.value = -.12
      power.gain.value = 0
      voice.buffer = bank.motor
      voice.loop = true
      voice.connect(power).connect(pan).connect(output)
      voice.onended = () => {voice.disconnect(); power.disconnect(); pan.disconnect()}
      voice.start(t)
      drive = {voice, power, last:t}
    }
    const {voice, power} = drive
    const load = 1 - Math.exp(-1.43 * radians)
    voice.playbackRate.setTargetAtTime(.61 + .94 * load, t, .032)
    power.gain.cancelScheduledValues(t)
    power.gain.setTargetAtTime(.106 * Math.sqrt(load), t, .019)
    power.gain.setTargetAtTime(0, t + .024, .026)
    drive.last = t
  }
  function stopDrive(now: number) {
    if (!drive) return
    drive.power.gain.cancelScheduledValues(now)
    drive.power.gain.setTargetAtTime(0, now, .008)
    drive.voice.stop(now + .054)
    drive = undefined
  }

  function fade(active: boolean, now: number) {
    gate.gain.cancelScheduledValues(now)
    gate.gain.setTargetAtTime(active ? .84 : 0, now, active ? .045 : .012)
    if (active) {
      score.reset(now)
      mixAt = 0
      stride = 0
      birdAt = now + 1.1
      cricketAt = now + .47
      chimeAt = now + 8
      spokeAt = now + .27
      dropAt = now + .52
      emberAt = now + .31
      detailAt = now + 1.65
      held.clear()
    } else {
      stopDrive(now)
      for (const voice of sources) voice.stop(now + .086)
    }
  }

  function walk(now: number, dt: number, frame: SoundFrame) {
    const { x, z, moving, indoors, place, playing } = frame
    if (playing || !Number.isFinite(moving) || moving < .12) {
      stride = 0
      return
    }
    stride += clamp(dt, 0, .12) * Math.min(3.15, moving)
    if (stride < .69 || now - lastStep < .245) return
    stride %= .69
    lastStep = now
    foot *= -1
    const pan = .118 * foot, weight = (.43 + .57 * smooth(.13, 2.52, moving)) * range(.8, 1.08)
    const wood = (crosses(x, z) && x < 4) || (indoors && !['observatory', 'tree'].includes(place))
    const stone = (crosses(x, z) && x > 16) || place === 'observatory' || place === 'shrine'
    const pitch = range(.89, 1.1)
    sound('knock', now, (wood ? .21 : .122) * weight, (wood ? 1 : .72) * pitch, pan)
    sound('canopy', now + .013, (wood ? .084 : .244) * weight, (wood ? .6 : .8) * pitch, pan, range(.116, .181))
    sound('canopy', now + range(.076, .119), .129 * weight, .48 * pitch, pan, .133)
    if (wood) sound('knock', now + .071, .076 * weight, pitch * 1.46, pan)
    if (stone) sound('tooth', now + .035, .096 * weight, pitch * 1.32, pan)
    if (x > 16 && crosses(x, z)) sound('ripple', now + .07, .082, pitch * 1.41, -pan)
  }

  function step(dt: number, frame: SoundFrame, now: number) {
    const { x, z, day, indoors, mill, playing, place } = frame
    if (drive && (playing !== 'arm' || now - drive.last > .38)) stopDrive(now)
    here = place
    walk(now, dt, frame)
    score.advance(now, place, day, playing)
    if (now < mixAt) return
    mixAt = now + .075
    const night = smooth(.32, .88, day)
    const hill = near(distance(x, z, ...pin('observatory')), 10)
    const shade = near(distance(x, z, ...pin('forest')), 11)
    const wheel = near(distance(x, z, wheelX, wheelZ), 7)
    const falls = near(distance(x, z, -25, -1), 8.6)
    const door = indoors ? .18 : 1
    const intensity = door * (playing ? .72 : 1)
    const pondLevel = near(pond(x, z), 5)
    // The low part of the brook is audible through the foliage well
    // before the first glimpse of water. Details emerge at the bank.
    const channel = shore(x, z)
    const close = near(channel, 5.4)
    const water = .37 * close + .63 * near(channel, 10.75)
    const gust = Math.sin(now * .37) + .36 * Math.cos(now * .9)
    const rain=frame.rain??0
    const breeze = (.051+.047*rain + .022 * shade + .043 * hill + .029 * gust) * intensity * (1 - night * .32)
    rustleL(now, breeze * (.98 + .18 * Math.sin(now * .88)))
    rustleR(now, breeze * (1 + .24 * Math.cos(now * .51)))
    under(now, (.241 * water + .057 * pondLevel) * intensity * (1 + .082 * Math.cos(now * 1.348)))
    surface(now, (.177 * close + .054 * pondLevel) * intensity * (1 + .129 * Math.sin(now * 1.18)))
    spout(now, falls * .24 * intensity + (mill ? .21 : .014) * wheel * (indoors ? .65 : 1),
      clamp(((falls > wheel ? -25 : wheelX) - x) / 6, -.74, .74))
    const fire = indoors && place === 'cottage' ? 1 : .052 * near(distance(x, z, ...pin('cottage')), 3.3)
    logs(now, fire * (.241 + .032 * gust))
    // Drops collect on the eaves at dusk. Under glass, leave more of
    // their high frequencies than in the timber cottage.
    const roof = indoors && place !== 'tree' ? (place === 'library' ? .178 : .119) : 0
    eaves(now, roof * (.35 + .45 * night + .14 * gust) + rain * (indoors ? .19 + .69*roof : .145))
    music.gain.setTargetAtTime(playing ? .27 : now < callingUntil ? .44 : 1, now, .3)

    if (now >= birdAt) {
      const side = range(-.75, .75)
      if (night < .89 && rain<.58) {
        sound(next() < .5 ? 'thrush' : 'lark', now, (.042 + .025 * shade) * intensity * (1 - night),
          range(.89, 1.08), side)
        if (next() < .37) sound('lark', now + 1.46, .03 * (1 - night) * intensity, range(.8, .96), -.65 * side)
      }
      birdAt = now + range(5.9, 14.7)
    }
    if (now >= cricketAt) {
      sound('cricket', now, .048 * night * intensity * (1 + pondLevel * .32), range(.74, 1.12), range(-.92, .92))
      cricketAt = now + range(1.1, 3.3)
    }
    if (now >= dropAt) {
      const fountain = Math.max(close, pondLevel, mill ? wheel : 0)
      if (fountain > .2 || roof > 0) {
        const amount = .052 * fountain * intensity + .11 * roof
        const side = range(-.65, .65)
        sound('ripple', now, amount, range(1.3, 3.4), side)
        sound('ripple', now + .14, amount * .46, range(1.7, 3.1), side)
      }
      dropAt = now + range(1.08, 3.72)
    }
    if (now >= chimeAt) {
      const tower = near(distance(x, z, ...pin('post')), 14)
      const shrine = near(distance(x, z, ...pin('shrine')), 12)
      const metal = (tower * .094 + shrine * .11 + hill * .061 + .025) * (playing ? .19 : 1)
      const tone = shrine > .3 ? 74 : tower > .28 ? 69 : 76
      note(now, hz(tone), metal, shrine > tower ? -.46 : .39, true)
      note(now + .48, hz(tone + 5), metal * .36, .39, true)
      chimeAt = now + range(12, 25)
    }
    if (mill && wheel > .065 && now >= spokeAt) {
      const pan = clamp((wheelX - x) / 6, -.6, .6)
      sound('creak', now, .196 * wheel, range(.73, .87), pan)
      sound('knock', now + .44, .081 * wheel, range(.73, .87), pan)
      sound('brook', now + .36, .18 * wheel, 1.17, pan, .61)
      spokeAt = now + 1.53
    }
    if (fire > .35 && now >= emberAt) {
      sound('tooth', now, range(.048, .117), range(.42, 1.43), -.23)
      sound('hearth', now + .023, .17, 1.35, -.22, .28)
      emberAt = now + range(.4, 2.2)
    }
    if (now >= detailAt && !playing) {
      // Small details at rest. Keep a single detail and leave quiet space
      // between it and the activity prompts at each location.
      const side = range(-.71, .71)
      if (indoors && place === 'library') {
        sound('canopy', now, .134, .74, -.51, .41)
        sound('canopy', now + .21, .071, 1.39, -.24, .29)
      } else if (indoors && place === 'post') {
        sound('tooth', now, .063, 1.31, .39)
        sound('tooth', now + .49, .056, 1.13, .39)
      } else if (place === 'tea') {
        note(now, hz(86), .032, .58, true)
        note(now + .17, hz(81), .025, .54, true)
      } else if (place === 'tree') {
        sound('creak', now, .074, .43, side)
        sound('ripple', now + .87, .089, .74, -.36)
      } else if (!indoors && (shade + hill > .32 || place === 'shrine')) {
        sound('canopy', now, .136, 1.22, side, .82)
        sound('canopy', now + .27, .094, 1.07, side * .43, .52)
      }
      detailAt = now + range(5.6, 12.5)
    }
  }

  function cue(name: string, number: number | undefined, t: number) {
    if (name === 'servo') return motor(t, number ?? 0)
    if (t < (held.get(name) ?? 0)) return
    // Games can call the reel on sustained input. Bound every cue and
    // keep one unforgettable reward from becoming several overlapping ones.
    const interval = name === 'purr' ? 2.8 : name === 'success' ? .81 : name === 'reel' ? .12 : .052
    const pitch = range(.96, 1.042)
    switch (name) {
      case 'chime': {
        if(number===5||number===6){
          const side=number===5?-.24:.51
          sound('tooth',t,.096,1.24,side)
          note(t+.059,hz(number===5?74:81),.171,side,true)
        }
        // A brass tongue swings against its bell, then the others answer.
        const order = [81, 78, 76, 74, 86]
        for (const [i, key] of order.entries()) {
          const hit = number === i
          const side = i % 2 ? -.42 : .31
          const time = t + .058 + (hit ? 0 : .29 + i * .18)
          note(time, hz(key), hit ? .192 : .081, side, true)
          if (hit) note(time + .184, hz(key) * 1.497, .091, side, true)
        }
        break
      }
      case 'bellows':
        sound('creak', t, .105, pitch*1.39, -.25, .18)
        sound('canopy', t+.07, .48, pitch*.72, -.21, .36)
        sound('hearth', t+.17, .52, pitch*1.3, -.18, .74)
        sound('tooth', t+.31, .088, 1.14, -.23)
        sound('tooth', t+.48, .106, .82, -.19)
        break
      case 'whistle':
        birdAt = Math.max(birdAt, t + 4.2)
        callingUntil = t + 2.35
        sound('beckon', t, .255, pitch, -.16)
        if (number) {
          for (let i = 1; i < 6; i++)
            sound('canopy', t + i * number / 6, .18 + i * .052, range(.77, .97), -.39 + i * .12, .158)
        }
        break
      case 'answer':
        callingUntil = t + 1.19
        sound('reply', t + (number || 0), .285, 1, .25)
        break
      case 'open':
      case 'close':
        sound('tooth', t, .124, pitch * .68)
        sound('knock', t + .055, .21, pitch * .82)
        if (name === 'open') sound('creak', t + .072, .162, pitch * 1.37, -.11)
        break
      case 'arrive': {
        const signature: Record<string, number> = { cottage: 54, library: 64, observatory: 71, lake: 59, tea: 57, tree: 50, shrine: 69 }
        const root = signature[here] ?? 62
        note(t, hz(root), .126, -.21)
        note(t + .23, hz(root + 7), .091, .19, true)
        break
      }
      case 'page':
        sound('canopy', t, .43, 1.23 * pitch, -.19, .24)
        sound('canopy', t + .102, .27, .68 * pitch, .31, .2)
        break
      case 'cast':
        sound('canopy', t, .36, 1.16, .46, .61)
        sound('canopy', t + .18, .33, 1.54, -.32, .37)
        sound('tooth', t + .024, .12, .94)
        break
      case 'rise': {
        // A lip breaks the surface, then the heavier return and its spray.
        const hit = number === 1
        sound('ripple', t, hit ? .136 : .079, hit ? 1.12 : 1.71, hit ? .23 : .09)
        sound('brook', t, hit ? .31 : .125, hit ? 1.42 : 2.07, hit ? .2 : .08, hit ? .39 : .19)
        if (hit) {
          sound('ripple', t+.117, .057, 1.87, .32)
          sound('ripple', t+.207, .038, 2.3, .27)
        }
        break
      }
      case 'skip': {
        const n = clamp(number ?? 0, 0, 4)
        sound('ripple', t, .28 - .034 * n, 1.16 + .35 * n, .19 - .08 * n)
        sound('brook', t, .24 - .036 * n, 1.23 + .18 * n, .16, .25)
        break
      }
      case 'steep':
        sound('canopy', t, .14, 1.68, .09, .35)
        sound('cup', t + .213, .302, 1, .2)
        break
      case 'porcelain':
        sound('knock', t, .13, .98, -.21)
        sound('tooth', t + .004, .069, 1.67, -.21)
        sound('tooth', t + .039, .036, 1.34, -.19)
        break
      case 'sow':
        sound('seeds', t, .38, 1, ((number ?? 1) - 1) * .45)
        note(t + .126, starPitch(number ?? 1), .104, .08)
        break
      case 'water':
      case 'bloom': {
        const pan = ((number ?? 1) - 1) * .45
        sound('spray', t, .343, 1, pan)
        if (name === 'bloom') {
          const f = starPitch(3 + (number ?? 1))
          note(t + .32, f, .143, pan, true)
          note(t + .51, f * 1.5, .087, pan * .7, true)
        }
        break
      }
      case 'wing': {
        const force = clamp(number ?? .6)
        sound('canopy', t, .089 * force, 1.64 * pitch, -.21, .111)
        sound('canopy', t + .016, .064 * force, 1.93 / pitch, .24, .117)
        break
      }
      case 'dew':
        sound('ripple', t, .071, 2.3, -.09)
        note(t + .018, hz(81), .044, .14, true)
        break
      case 'snip':
        sound('snip', t, .47, pitch, ((number ?? 1) - 1) * .45)
        sound('tooth', t + .063, .13, pitch * .75)
        for (const [i, key] of [62, 69, 71, 78].entries()) {
          note(t + .115 + i * .169, hz(key), .146 - i * .012, i * .13 - .21, i > 1)
        }
        break
      case 'dip':
      case 'dab': {
        const color = Math.round(clamp(number || 0, 0, 6)), pan = (color - 3) * .085
        const dip = name === 'dip'
        // Water in the paint pan. The softer answer is the brush on wood.
        if (dip) {
          sound('ripple', t, .11, pitch * 2.18, pan)
          sound('knock', t + .023, .065, 1.82, pan, .114)
        } else {
          sound('canopy', t, .25, pitch * 1.86, pan, .134)
          sound('ripple', t + .011, .053, pitch * 1.28, pan)
        }
        note(t + .03, hz([62, 64, 66, 69, 71, 74, 76][color] + (dip ? 12 : 0)), dip ? .046 : .074, pan, dip)
        break
      }
      case 'pour':
      case 'splash': {
        const pour = name === 'pour'
        sound('brook', t, pour ? .52 : .91, pour ? 1.44 : .78, .07, pour ? 1.93 : .63)
        for (let i = 0; i < 7; i++) {
          sound('ripple', t + i * (pour ? .121 : .041), .148 * (1 - i * .089),
            (pour ? 1.05 + i * .18 : .68 + i * .31) * range(.86, 1.17), range(-.31, .31))
        }
        break
      }
      case 'mew':
        sound('mew', t, .387, pitch, -.06)
        break
      case 'nibble':
        sound('nibble', t, .143, pitch*(1+(number??0)*.047), .03)
        break
      case 'purr':
        sound('purr', t, .465, pitch, -.04)
        break
      case 'paper':
        sound('canopy', t, .284, .84, -.24, .194)
        sound('canopy', t + .155, .396, 1.49, .01, .317)
        sound('canopy', t + .34, .206, 1.06, .13, .224)
        break
      case 'postmark':
        sound('knock', t, .412, pitch * .81, .29)
        sound('canopy', t, .416, 1.67, .29, .099)
        sound('tooth', t + .029, .121, pitch * .87, .26)
        sound('canopy', t + .089, .213, .69, .31, .122)
        break
      case 'rivet':
        sound('tooth', t, .116, 1.21, .12)
        sound('knock', t + .011, .14, 1.83, .16)
        note(t + .075, hz(79), .083, .24, true)
        break
      case 'wood':
      case 'capture': {
        const pan = number || 0
        sound('knock', t, .258, pitch * 1.36, pan)
        sound('tooth', t + .002, .13, pitch * .92, pan)
        if (name === 'capture') {
          sound('knock', t + .074, .211, pitch * 1.06, -.32)
          sound('tooth', t + .079, .082, pitch * .66, -.32)
        }
        break
      }
      case 'star':
      case 'bell':
      case 'pluck': {
        const f = number !== undefined && Number.isFinite(number)
          ? number > 80 ? clamp(number, 110, 1650) : starPitch(number)
          : name === 'bell' ? 659.25 : name === 'star' ? 587.33 : 369.99
        note(t, f, name === 'star' ? .156 : .192, .08, name !== 'pluck')
        if (name === 'bell') note(t + .14, f * 1.5, .106, -.13, true)
        break
      }
      case 'success':
        for (const [i, pitch] of [62, 69, 71, 78].entries()) {
          note(t + i * .169, hz(pitch), .161 - i * .013, i * .13 - .21, i > 1)
        }
        break
      case 'error':
        note(t, hz(59), .132, -.12)
        note(t + .167, hz(54), .13, .13)
        break
      case 'reel':
      case 'turn':
      case 'click':
        sound('tooth', t, .145, pitch * (name === 'reel' ? 1.37 : .94))
        if (name === 'turn') {
          sound('canopy', t, .39, .4, .06, .2)
          sound('knock', t + .092, .19, pitch * 1.46)
        }
        if (name === 'reel') sound('tooth', t + .05, .106, 1.54 * pitch, .12)
        break
      default: return
    }
    held.set(name, t + interval)
  }
  function dispose() {
    stopDrive(ctx.currentTime)
    for (const source of [...beds, ...sources]) {
      source.stop()
      source.disconnect()
    }
    sources.clear()
    gate.disconnect()
  }
  function voice(id:'purr'|'mew',clip:AudioBuffer){bank[id]=clip}
  return { step, cue, fade, dispose, voice }
}

function pin(place: keyof typeof places): [number, number] {
  const [x, z] = places[place].pin
  return [x, z]
}

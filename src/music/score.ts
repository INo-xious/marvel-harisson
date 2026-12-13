// Willow Brook, “A light left on”. Original music in D, 6/8.
// Each pair is [eighth-note offset, MIDI pitch]. The bass rocks between
// two strings. Missing beats are intentional space for the environment.
type Line = [number, number][]
type Phrase = [Line, Line]
const wood: Phrase = [
  [[0, 50], [3, 57], [6, 47], [10, 54], [12, 43], [16, 50], [18, 45], [21, 52]],
  [[1, 62], [3, 66], [5, 69], [7, 71], [11, 69], [13, 66], [14, 64], [18, 62], [22, 57]]
]
const crossing: Phrase = [
  [[0, 50], [3, 57], [6, 45], [9, 52], [12, 47], [15, 54], [18, 43], [21, 50]],
  [[0, 66], [2, 69], [3, 74], [5, 76], [8, 69], [10, 64], [12, 66], [13.5, 69], [17, 62], [21, 66]]
]
const hearth: Phrase = [
  [[0, 43], [3.5, 50], [6, 50], [9, 57], [12, 43], [15.5, 50], [18, 50], [22, 57]],
  [[0, 59], [3, 62], [5, 66], [7, 64], [9, 62], [11, 57], [13, 59], [15, 57], [18, 54], [20, 62]]
]
const moon: Phrase = [
  [[0, 47], [5, 54], [6, 43], [9, 50], [12, 50], [15, 57], [18, 45], [22, 52]],
  [[0, 66], [1, 69], [3, 71], [8, 62], [10, 66], [12, 69], [14, 74], [17, 71], [21, 69]]
]
const bells: Phrase = [
  [[0, 43], [4, 50], [6, 45], [10, 52], [12, 47], [16, 54], [18, 50]],
  [[2, 71], [4, 74], [8, 76], [11, 69], [14, 66], [15, 62], [19, 64], [21, 62]]
]

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const scale = [62, 64, 66, 69, 71]
export const starPitch = (degree: number) => {
  const i = Math.max(0, Math.min(9, Math.round(degree)))
  return hz(scale[i % 5] + Math.floor(i / 5) * 12)
}

export function makeScore(strike: (when: number, pitch: number, gain: number, pan: number, glass: boolean) => void) {
  type Note = { time: number, pitch: number, gain: number, pan: number, glass: boolean }
  let notes: Note[] = [], next = 0, last: Phrase | undefined
  function reset(now: number) {
    next = now + 2.3
    notes = []
  }
  function advance(now: number, place: string, day: number, activity: string) {
    // A quick cast or an intricate repair should get all the visitor's
    // attention. Start a new phrase only when the tools are put away.
    if (activity) {
      if (notes.length || next < now + 3) reset(now + 1)
      return
    }
    if (now >= next) {
      let theme = day > .74 ? moon : wood
      if (['bridge', 'river', 'mill', 'lake'].includes(place)) theme = day > .58 ? moon : crossing
      if (['cottage', 'tea', 'library', 'post'].includes(place)) theme = hearth
      if (['shrine', 'tree', 'observatory'].includes(place)) theme = bells
      if (theme === last) theme = theme === wood ? crossing : day > .47 && theme !== moon ? moon : wood
      last = theme
      const pulse = theme === crossing ? .296 : theme === hearth ? .37 : theme === wood ? .342 : .402
      notes = []
      for (const [voice, line] of theme.entries()) {
        for (const [beat, midi] of line) {
          const drift = .019 * Math.sin(beat * 2.36 + voice * .89) + voice * .024
          const time = now + .08 + beat * pulse + drift
          const gain = (voice ? .121 : .085) * (.84 + .16 * Math.cos(beat * 1.047))
          notes.push({time, gain, pitch: hz(midi), pan: voice ? .16 : -.21, glass: false})
          if (voice && (theme === bells || theme === moon) && (beat === 3 || beat === 8 || beat === 14)) {
            notes.push({time: time + .056, gain: .034, pitch: hz(midi + 12), pan: -.34, glass: true})
          }
        }
      }
      notes.sort((a, b) => a.time - b.time)
      next = now + pulse * 24 + (day > .5 ? 21 : 17)
    }
    // Schedule with the Web Audio clock. A slow frame must never trigger
    // a burst of notes missed during a long lapse.
    while (notes.length && notes[0].time < now + .32) {
      const v = notes.shift()!
      if (v.time > now - .11) strike(Math.max(now, v.time), v.pitch, v.gain, v.pan, v.glass)
    }
  }
  return { reset, advance }
}

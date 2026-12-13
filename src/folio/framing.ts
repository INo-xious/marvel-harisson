import type { House, Vec } from '../geo'

// All these views refer to actual sets. Distances are metres at the plane
// of focus. The width and height must BOTH fit on the clear side of the sheet.
export type Study = {
  house?: House
  eye: Vec
  focus: Vec
  width: number
  height: number
  light: number
}

const desk: Study = {
  house: 'library',
  eye: [-0.11, 1.85, -3.49],
  focus: [-0.457, 1.16, -4.567],
  width: 1.26,
  height: 1.03,
  light: 0.22,
}
const table: Study = {
  house: 'mill',
  eye: [1.98, 1.95, -2.58],
  focus: [1.55, 1.576, -4.681],
  width: 2.04,
  height: 1.96,
  light: 0.479,
}
const cabinet: Study = {
  house: 'observatory',
  eye: [0.29, 1.735, -2.87],
  focus: [2.07, 1.63, -5.058],
  width: 2.53,
  height: 2.68,
  light: 0.82,
}
const places: Record<string, Study> = {
  projects: desk,
  'projects/marveious-style-engine': {
    house: 'library',
    eye: [-1.534, 1.689, -1.346],
    focus: [-2.6, 0.974, -2.064],
    width: 1.57,
    height: 1.27,
    light: 0.369,
  },
  'projects/robotics-soda-task': table,
  'projects/robotic-palletizing': table,
  contributions: desk,
  lab: table,
  about: {
    house: 'cottage',
    eye: [-0.381, 1.187, -2.028],
    focus: [-1.51, 0.822, -4.648],
    width: 3.83,
    height: 3.53,
    light: 0.64,
  },
  timeline: {
    eye: [-19.131, 2.22, -4.45],
    focus: [-21.08, 1.847, -3.61],
    width: 2.162,
    height: 2.076,
    light: 0.32,
  },
  awards: cabinet,
  resume: {
    house: 'observatory',
    eye: [0.141, 1.77, -5.078],
    focus: [-0.384, 1.516, -6.438],
    width: 1.662,
    height: 1.553,
    light: 0.853,
  },
  contact: {
    house: 'post',
    eye: [-0.241, 1.56, -2.134],
    focus: [-0.248, 1.363, -2.906],
    width: 0.813,
    height: 0.8,
    light: 0.46,
  },
}
export function study(page: string): Study {
  return places[page] ?? desk
}

// The opening frame covers both a wide window and a tall slot next to the
// paper. The object's height at the focus distance occupies 300 pixels.
export const exposure = { width: 1920, height: 1120, unit: 300 } as const

// Shared between the first exposure and the live room. The span is
// the width of one screen pixel at the point of focus, in metres.
export function framing({ width, height }: Study, window: DOMRect) {
  const wide = window.width > window.height * 1.25
  const upper = wide ? Math.min(45, window.height * 0.175) : Math.min(68, window.height * 0.14)
  const lower = wide ? Math.min(59, window.height * 0.214) : Math.min(86, window.height * 0.151)
  const usable = Math.max(window.height * 0.5, window.height - upper - lower)
  const span = Math.max(width / Math.max(1, window.width - 14), height / usable)
  const cx = window.left + window.width * 0.5 - (wide ? 0 : 5)
  const cy = window.top + (window.height + upper - lower) * 0.5
  return { span, cx, cy }
}

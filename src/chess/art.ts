import * as T from 'three'
import type { Color, PieceSymbol } from 'chess.js'
import { Brush, P, rgb, type Paint } from '../world/mesh'

export const pitch = 0.118,
  edge = 4 * pitch,
  tableHeight = 0.0665
const gold = '#d8a564',
  brass = '#e5b86a',
  oak = '#74412b'
const D = Math.PI / 180

// A turning profile is given in millimetres, from the felt pad upwards.
type Contour = [radius: number, height: number][]
function turn(brush: Brush, paint: Paint, profile: Contour, sides = 20) {
  const lathe = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r / 1000, y / 1000)),
    sides,
  )
  brush.stamp(lathe, paint, 0, 0, 0, 1, 1, 1)
  lathe.dispose()
}
function meshData(b: Brush) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(b.nor, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(b.col, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
  geometry.setIndex(b.idx)
  return geometry
}

// The knight has a tapered neck, two ears, an offset muzzle and a comb of
// cut mane. Its profile faces slightly across the board from either seat.
function horse(b: Brush, coat: T.Color, dark: T.Color, white: boolean) {
  const pts: [number, number][] = [
    [-32, 59],
    [-32, 87],
    [-28, 104],
    [-19, 118],
    [-5, 131],
    [9, 131],
    [17, 128],
    [24, 116],
    [47, 99],
    [47, 93],
    [38, 82],
    [32, 82],
    [20, 93],
    [8, 96],
    [9, 87],
    [22, 72],
    [23, 60],
  ]
  const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x / 1000, y / 1000)))
  const block = new T.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 1,
  })
  b.stamp(block, coat, 0, 0, -0.011, 1, 1, 1)
  block.dispose()
  for (const sign of [-1, 1]) {
    const ear = new T.ConeGeometry(0.01, 0.031, 5)
    b.stamp(ear, coat, 0.005, 0.137, 0.012 * sign, 0.92, 1, 0.68, [0.17 * sign, 0, 0.22])
    ear.dispose()
    b.rock(dark, 0.016, 0.117, sign * 0.017, 0.004, 0.003, 0.002)
    b.rock(dark, 0.041, 0.097, sign * 0.017, 0.003, 0.002, 0.002)
    b.bar(gold, P(0.004, 0.098, 0.017 * sign), P(0.029, 0.078, 0.013 * sign), 0.0016, 0.0016, 6)
    b.bar(dark, P(0.027, 0.109, 0.017 * sign), P(0.037, 0.092, 0.018 * sign), 0.002, 0.002, 6)
  }
  for (let i = 0; i < 5; i++) {
    const a = (86 - i * 16) * D
    b.rock(
      white ? rgb(coat, 0.83) : rgb(coat, 1.45),
      -0.038 * Math.sin(a),
      0.084 + 0.048 * Math.cos(a),
      0,
      0.008,
      0.012,
      0.011,
      [0, 0, a - Math.PI * 0.5],
    )
  }
}

export function carving(color: Color, type: PieceSymbol) {
  const b = new Brush()
  const white = color === 'w'
  const coat = rgb(white ? '#fff0c8' : '#58334a')
  const dark = rgb(white ? '#844a2d' : '#211527')
  const ring = white ? '#af7139' : '#d6a264'
  const radius = type === 'p' ? 37 : type === 'k' || type === 'q' ? 46 : 43
  turn(b, dark, [
    [0, 0],
    [radius - 3, 0],
    [radius, 3],
  ])
  turn(b, coat, [
    [radius, 3],
    [radius, 9],
    [radius - 3, 13],
    [radius - 7, 15],
    [radius - 8, 20],
    [radius - 6, 23],
    [radius - 8, 26],
    [radius - 12, 28],
  ])
  turn(b, ring, [
    [radius - 8, 15],
    [radius - 6, 16],
    [radius - 6, 18],
    [radius - 8, 20],
  ])
  if (type === 'p') {
    turn(
      b,
      coat,
      [
        [25, 28],
        [20, 30],
        [15, 37],
        [12, 53],
        [18, 54],
        [20, 59],
        [16, 64],
        [0, 64],
      ],
      16,
    )
    b.rock(coat, 0, 0.08, 0, 0.023, 0.023, 0.023, undefined, 2, 0)
  } else if (type === 'r') {
    turn(
      b,
      coat,
      [
        [31, 28],
        [27, 34],
        [24, 38],
        [22, 76],
        [26, 79],
        [31, 82],
        [35, 91],
        [35, 110],
        [26, 110],
        [25, 101],
        [0, 101],
      ],
      16,
    )
    turn(
      b,
      ring,
      [
        [29, 82],
        [34, 85],
        [34, 88],
        [32, 89],
      ],
      16,
    )
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      b.box(coat, 0.027 * Math.sin(a), 0.119, 0.027 * Math.cos(a), 0.021, 0.019, 0.016, [0, a, 0])
    }
    b.pole(dark, 0, 0.104, 0, 0.021, 0.002, 12)
  } else if (type === 'n') {
    turn(b, coat, [
      [31, 28],
      [25, 34],
      [23, 39],
      [27, 49],
      [34, 53],
      [34, 62],
      [0, 62],
    ])
    turn(b, ring, [
      [28, 48],
      [35, 53],
      [34, 55],
      [32, 55],
    ])
    horse(b, coat, dark, white)
  } else {
    const y = type === 'b' ? 94 : 113
    turn(b, coat, [
      [radius - 12, 28],
      [radius - 17, 32],
      [21, 41],
      [16, 55],
      [13, y - 17],
      [15, y - 10],
      [28, y - 8],
      [30, y - 4],
      [28, y],
      [17, y + 3],
      [14, y + 9],
      [0, y + 9],
    ])
    turn(b, ring, [
      [15, y - 16],
      [19, y - 15],
      [19, y - 11],
      [15, y - 10],
    ])
    if (type === 'b') {
      turn(
        b,
        coat,
        [
          [14, 98],
          [22, 102],
          [26, 109],
          [26, 118],
          [21, 128],
          [11, 141],
          [5, 148],
          [0, 148],
        ],
        18,
      )
      b.rock(coat, 0, 0.151, 0, 0.009, 0.009, 0.009, undefined, 1)
      // A diagonal walnut inlay continues over the mitre.
      for (const sign of [-1, 1]) {
        b.bar(dark, P(0.017, 0.133, 0.003 * sign), P(0.01, 0.128, 0.018 * sign), 0.003, 0.003, 6)
        b.bar(dark, P(0.01, 0.128, 0.018 * sign), P(-0.006, 0.117, 0.0255 * sign), 0.003, 0.003, 6)
        b.bar(dark, P(-0.006, 0.117, 0.0255 * sign), P(-0.013, 0.11, 0.022 * sign), 0.0026, 0.0026, 6)
      }
    } else if (type === 'q') {
      turn(b, coat, [
        [13, 117],
        [20, 129],
        [27, 135],
        [25, 142],
        [20, 145],
        [0, 145],
      ])
      turn(b, ring, [
        [26, 132],
        [29, 134],
        [28, 138],
        [25, 139],
      ])
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4,
          s = Math.sin(a),
          c = Math.cos(a)
        b.bar(coat, P(0.019 * s, 0.138, 0.019 * c), P(0.034 * s, 0.167, 0.034 * c), 0.007, 0.007, 6)
        b.rock(coat, 0.034 * s, 0.168, 0.034 * c, 0.008)
      }
      b.rock(coat, 0, 0.148, 0, 0.022, 0.024, 0.022, undefined, 1)
      b.rock(ring, 0, 0.174, 0, 0.01, 0.011, 0.01, undefined, 1)
    } else {
      turn(b, coat, [
        [14, 117],
        [23, 124],
        [28, 136],
        [32, 147],
        [33, 153],
        [27, 156],
        [19, 161],
        [13, 165],
        [0, 166],
      ])
      turn(b, ring, [
        [31, 146],
        [34, 147],
        [34, 151],
        [31, 153],
      ])
      b.box(coat, 0, 0.181, 0, 0.018, 0.054, 0.018)
      b.box(coat, 0, 0.191, 0, 0.05, 0.014, 0.018)
      b.box(ring, 0, 0.204, 0, 0.043, 0.007, 0.012)
      b.box(ring, 0, 0.204, 0, 0.012, 0.008, 0.041)
    }
  }
  // Carved grooves pick up less light than the raised edges.
  for (let i = 0; i < b.pos.length; i += 3) {
    const level = b.pos[i + 1]
    const key = (0.84 + 0.15 * b.nor[i + 1]) * (level < 0.012 ? 0.47 : 1)
    const grain = 1 + 0.026 * Math.sin(b.pos[i] * 1270 + level * 52 + b.pos[i + 2] * 6)
    for (let c = i; c < i + 3; c++) b.col[c] *= key * grain
  }
  return meshData(b)
}

// Stroke cuts for the brass coordinate stamps. Each piece of the frame
// carries upright letters from the seat facing that side.
const alphabet: Record<string, string> = {
  a: '06 20 46/14 34',
  b: '06 00 30 41 42 33 03/33 44 45 36 06',
  c: '41 30 10 01 05 16 36 45',
  d: '06 00 20 42 44 26 06',
  e: '40 00 06 46/03 33',
  f: '40 00 06/03 33',
  g: '41 30 10 01 05 16 36 45 43 23',
  h: '00 06/40 46/03 43',
  '1': '02 20 26/06 46',
  '2': '01 10 30 41 42 06 46',
  '3': '00 40 23 34 44 45 36 06',
  '4': '36 30 04 44',
  '5': '40 00 03 33 44 45 36 06',
  '6': '40 20 02 05 16 36 45 44 33 03',
  '7': '00 40 16',
  '8': '13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33',
}
function letter(b: Brush, x: number, z: number, id: string, direction: number) {
  const p = (xy: string) =>
    P(
      x + (Number(xy[0]) - 2) * 0.0039 * direction,
      0.001,
      z + (Number(xy[1]) - 3) * 0.0039 * direction,
    )
  for (const path of alphabet[id].split('/')) {
    const pts = path.split(' ').map(p)
    for (let i = 1; i < pts.length; i++) b.bar(brass, pts[i - 1], pts[i], 0.0029, 0.0011)
  }
}
export function inlaidBoard() {
  const b = new Brush()
  b.box('#402822', 0, -0.055, 0, 1.036, 0.023, 1.036)
  b.box(oak, 0, -0.031, 0, 1.048, 0.039, 1.048)
  b.box('#683726', 0, -0.009, 0, 1.043, 0.018, 1.043)
  b.box('#331a18', 0, 0.0001, 0, 0.951, 0.0004, 0.951)
  for (const s of [1, -1]) {
    for (const t of [1, -1]) {
      b.box(gold, 0.498 * s, 0.001, 0.498 * t, 0.023, 0.002, 0.023, [0, Math.PI / 4, 0])
      b.pole('#784525', 0.498 * s, 0.002, 0.498 * t, 0.005, 0.003, 8)
    }
    for (const [offset, width] of [
      [0.477, 0.004],
      [0.516, 0.0025],
    ]) {
      b.box(brass, 0, 0.0003, s * offset, 2 * offset + width, 0.001, width)
      b.box(brass, s * offset, 0.0003, 0, width, 0.001, 2 * offset + width)
    }
    for (let i = 0; i < 8; i++) {
      const k = (i - 3.5) * pitch
      letter(b, k, s * 0.497, 'abcdefgh'[i], s)
      letter(b, -s * 0.497, k, String(8 - i), s)
    }
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const grain = 1 + 0.033 * Math.sin(i * 73 + j * 15)
      const tile = rgb((i + j) % 2 ? '#39767c' : '#eed39c', grain)
      b.box(
        tile,
        (i - 3.5) * pitch,
        0.0007,
        (j - 3.5) * pitch,
        pitch - 0.00075,
        0.0015,
        pitch - 0.00075,
      )
    }
  }
  return meshData(b)
}

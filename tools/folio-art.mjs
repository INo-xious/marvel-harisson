// Ink drawings for the field book. Generate with node tools/folio-art.mjs.
// Same-origin, self-contained SVGs can also be printed onto a WebGL page.
// Every diagram is independent of the type set below it in either language.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const dir = new URL('../public/folio/plates/', import.meta.url)
await mkdir(dir, { recursive: true })
const [ink, deep, pine, cyan, sage, mint, paper, light, sand, gold, rust, red, walnut] = [
  '#243638',
  '#16383c',
  '#1f6258',
  '#428984',
  '#82ada1',
  '#bcd6bd',
  '#fff3d6',
  '#fff9e7',
  '#e0bc7d',
  '#edaa40',
  '#b84928',
  '#96341b',
  '#7e4b2c',
]
const none = 'none',
  hatch = 'url(#h)',
  shade = 'url(#s)',
  grain = 'url(#g)'
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const group = (tr, body, other = '') => '<g transform="' + tr + '" ' + other + '>' + body + '</g>'
const at = (x, y, s, body, rot = 0) =>
  group('translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + s + ')', body)
const line = (d, f = none, c = ink, w = 2, x = '') =>
  '<path d="' + d + '" fill="' + f + '" stroke="' + c + '" stroke-width="' + w + '" ' + x + '/>'
const box = (x, y, w, h, f = none, c = ink, r = 0, t = 2) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" stroke="' +
  c +
  '" fill="' +
  f +
  '" stroke-width="' +
  t +
  '"/>'
const oval = (x, y, rx, ry, f, c = none, w = 1.6) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  rx +
  '" ry="' +
  ry +
  '" fill="' +
  f +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '"/>'
const dot = (x, y, r, f, c = none, w = 1.6) => oval(x, y, r, r, f, c, w)
const type = (x, y, s, size = 18, color = ink, font = 'Georgia,serif', weight = 700) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" fill="' +
  color +
  '" text-anchor="middle" font-size="' +
  size +
  '" font-family="' +
  font +
  '" font-weight="' +
  weight +
  '">' +
  s +
  '</text>'
const etch = (d, c = ink, w = 1.1) => line(d, none, c, w)
const glint = (x, y, r = 1, col = gold) =>
  at(x, y, r, line('M0-11 Q1-1 8 0 Q1 1 0 11 Q-1 1-8 0 Q-1-1 0-11', col, ink, 1.2))
const trail = (d, c = rust) => line(d, none, c, 3, 'stroke-dasharray="3 7"')
const arrow = (d, c = rust) => line(d, none, c, 3, 'marker-end="url(#arrow)"')
const leaf = (x, y, s, r = 0, c = pine) =>
  at(
    x,
    y,
    s,
    line('M0 0Q-20-24 3-44Q18-19 0 0Z', c, deep, 1.5) + etch('M0 4Q-2-13 1-32M0-12L5-21M-1-19L-5-25', paper),
    r,
  )
const fern = (x, y, s, r = 0, c = pine) =>
  at(
    x,
    y,
    s,
    etch('M0 0Q15-38 10-81', deep, 2.6) +
      repeat(
        5,
        (i) =>
          leaf(i * 2.1, -8 - i * 13, 0.95 - i * 0.11, -54 + i * 5, c) +
          leaf(1 + i * 2.1, -12 - i * 13, 0.89 - i * 0.11, 61 - i * 7, i % 2 ? sage : cyan),
      ) +
      leaf(10, -72, 0.58, -7, c),
    r,
  )
const wash = (x, y, rx, ry) => oval(x, y, rx, ry, shade)
const screw = (x, y, r = 3) =>
  dot(x, y, r, gold, deep, 1.3) +
  etch('M' + (x - r * 0.55) + ' ' + (y + r * 0.55) + 'l' + r * 1.1 + ' ' + -r * 1.1)
const pin = (x, y) => dot(x, y, 10, paper, red, 1.5) + dot(x, y, 5, rust)
const defs = `<defs>
<pattern id="h" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(27)"><path stroke="#1e393b" opacity=".36" stroke-width="1.1" d="M1 0v5"/></pattern>
<pattern id="s" patternUnits="userSpaceOnUse" width="5" height="4" patternTransform="rotate(-13)"><path stroke="#6a4d29" opacity=".43" stroke-width="1" d="M0 2h5"/></pattern>
<pattern id="g" patternUnits="userSpaceOnUse" width="12" height="12"><circle cx="2" cy="2" r="1.1" fill="#865123" opacity=".28"/><circle cx="8" cy="6" r="1" fill="#865123" opacity=".16"/></pattern>
<marker id="arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5L1.2 2.5Z" fill="#b84928"/></marker></defs>`
async function print(name, body, extent = '0 0 520 296') {
  const [, , w, h] = extent.split(' ').map(Number)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * w}" height="${2 * h}" viewBox="${extent}" stroke-linejoin="round" stroke-linecap="round">
${defs}
${body
  .replace(/(?<![\w#])(-?\d+\.\d{3,})/g, (s) => String(+Number(s).toFixed(2)))
  .replaceAll(' >', '>')
  .replaceAll('stroke="none" stroke-width="1.6"', '')
  .replaceAll(' stroke="none"', '')
  .replaceAll(' >', '>')}
</svg>\n`
  const path = new URL(name + '.svg', dir)
  if (process.argv.includes('--check')) {
    if ((await readFile(path, 'utf8')) !== svg) throw Error('Regenerate ' + name)
  } else if ((await readFile(path, 'utf8').catch(() => null)) !== svg) await writeFile(path, svg)
}

// A miniature of the actual pop-up. The white knight starts on b5.
// After 1.Nc7+ Kd7 2.Nxa8 the same rook is on the margin, off the board.
function knight() {
  return (
    line(
      'M-26 32C-29 11-13 6-12-8L-25-2Q-35-2-34-15L-18-34L-19-48L-6-40Q9-43 20-32Q37-15 24 32Z',
      gold,
      ink,
      2.5,
    ) +
    line('M-8-39Q9-35 11-19Q16-2 6 8Q0 14-1 31L25 31Q40-29 5-39Z', rust, ink, 1.5) +
    line('M-19-38L-10-33L-27-9L-33-12M-12-5Q-9 7-21 19L-11 16Q0 7-5-10Z', light, none) +
    etch(
      'M-8-12L-14-8M13-24L21-28M15-17L25-20M16-10L27-12M16-2L27-4M13 5L25 4M9 12L23 12M6 18L24 21M-26-3L-23-9M-4 10Q4 6 6-3',
      ink,
      1.6,
    ) +
    dot(-11, -26, 3, ink) +
    dot(-10.5, -27, 0.8, light) +
    dot(-29, -12, 1.5, ink) +
    line('M-25 23Q3 27 26 23L28 31H-28Z', gold) +
    box(-32, 31, 64, 7, light, ink, 2.5) +
    line('M-30 38H30L36 46H-36Z', gold) +
    line('M-16 38H29L33 44H-18Z', hatch, none)
  )
}
const king = (dark = true) =>
  line('M-12 12H12L9 6L8 4L13-8Q5-11 0-6Q-6-11-13-8L-8 4L-9 6Z', dark ? deep : light, ink, 1.8) +
  etch('M0-6V-16M-4-13H4', ink, 2.6) +
  etch('M-8 3H8M-9 7H9', gold, 2.4)
const rook = () =>
  line('M-12 12H12L8 6V-2L12-6V-13H6V-8H2V-13H-2V-8H-6V-13H-12V-6L-8-2V6Z', deep, ink, 2) +
  etch('M-7-3H7M-8 6H8', gold, 2)
function fork(step) {
  const side = 29,
    x = (f) => 37 + side * (f - 0.5),
    y = (r) => 22 + side * (8.5 - r)
  const board =
    box(25, 11, 256, 256, walnut, ink, 4, 2.6) +
    box(29, 15, 248, 248, sand, ink, 3) +
    box(36, 21, 234, 234, paper, ink, 0) +
    repeat(64, (i) => {
      const f = (i % 8) + 1,
        r = 8 - Math.floor(i / 8)
      const target =
        (step === 0 && f === 2 && r === 5) ||
        (step === 1 && f === 3 && r === 7) ||
        (step === 2 && f === 1 && r === 8)
      return box(x(f) - 14.5, y(r) - 14.5, 29, 29, target ? gold : (f + r) % 2 ? paper : cyan, none)
    }) +
    repeat(8, (i) => type(x(i + 1), 264, 'abcdefgh'[i], 11) + type(30.7, y(8 - i) + 4, 8 - i, 10)) +
    at(x(5), y(1), 0.93, king(false)) +
    at(x(step === 2 ? 4 : 5), y(step === 2 ? 7 : 8), 0.93, king()) +
    (step === 2 ? '' : at(x(1), y(8), 0.91, rook())) +
    (step === 0
      ? arrow('M83 107 Q138 106 113 76') + dot(x(3), y(7), 5, rust)
      : step === 1
        ? arrow('M99 61L67 45') + arrow('M125 61L152 45')
        : trail('M113 65L53 37')) +
    at(x([2, 3, 1][step]), y([5, 7, 8][step]), 0.316, knight())
  const tree =
    etch('M388 51Q346 56 340 84 M388 51Q433 55 446 84M340 113V128M446 113V128', ink, 2) +
    type(388, 45, 'Nc7+', 26, rust) +
    type(340, 105, 'Kd7', 22, deep) +
    type(446, 105, 'Kf8', 22, pine) +
    arrow('M340 111Q335 156 373 164') +
    line('M421 163Q448 152 446 117', none, pine, 2, 'stroke-dasharray="4 5"') +
    type(392, 192, 'Nxa8', 29, red) +
    at(391, 235, 1.9, rook())
  const brass =
    wash(394, 228, 92, 15) +
    oval(396, 133, 94, 95, grain) +
    dot(396, 134, 91, none, walnut, 1.2) +
    dot(396, 134, 86, none, sand, 1.7) +
    fern(459, 232, 0.85, 26) +
    fern(333, 231, 0.95, -31) +
    at(396, 133, 1.94, knight()) +
    glint(468, 66, 1.26) +
    glint(337, 51, 0.86) +
    type(393, 273, 'Nb5', 28, deep)
  const targets =
    dot(391, 143, 93, grain) +
    at(391, 169, 1.49, knight()) +
    at(326, 55, 1.69, rook()) +
    at(456, 55, 1.69, king()) +
    arrow('M358 131Q319 117 326 86') +
    arrow('M426 131Q466 117 456 86') +
    type(391, 272, 'Nc7+', 32, red)
  return wash(154, 265, 137, 14) + at(0, 2, 1, board) + [brass, targets, tree][step]
}
for (let i = 0; i < 3; i++) await print('fork-' + i, fork(i))

// Warehouse study. Oblique axes slope in opposite directions. All faces,
// tape seams and points use the same projection and parcel measurements.
function crate(x, y, w, d, h, color = 0, scan = false) {
  const [cap, left, right] = [
    [paper, '#e7b772', '#b47743'],
    [mint, cyan, pine],
    ['#ffda7d', gold, rust],
  ][color]
  const rise = 0.36
  const draw = (a, b, c = 0) => [x + a - b, y - (a + b) * rise - c].map((n) => Math.round(n * 100) / 100).join(' ')
  const poly = (abc, f, c = ink, t = 2) => line('M' + abc.map((a) => draw(...a)).join('L') + 'Z', f, c, t)
  const face = (a, b, i, j, k = h) => [
    [a, b, k],
    [i, b, k],
    [i, j, k],
    [a, j, k],
  ]
  return (
    poly(
      [
        [0, 0],
        [0, d],
        [0, d, h],
        [0, 0, h],
      ],
      left,
    ) +
    poly(
      [
        [0, 0],
        [w, 0],
        [w, 0, h],
        [0, 0, h],
      ],
      right,
    ) +
    poly(
      [
        [0, 0],
        [w, 0],
        [w, 0, h],
        [0, 0, h],
      ],
      hatch,
      none,
    ) +
    poly(face(0, 0, w, d), cap) +
    (h < 21
      ? ''
      : poly(
          [
            [0, d * 0.44, h * 0.51],
            [0, d * 0.56, h * 0.51],
            [0, d * 0.56, h],
            [0, d * 0.44, h],
          ],
          sand,
          ink,
          1.12,
        ) +
        poly(face(0, d * 0.44, w, d * 0.56), sand, ink, 1.13) +
        etch('M' + draw(0, d * 0.5, h) + 'L' + draw(w, d * 0.5, h), walnut, 1) +
        poly(
          [
            [w * 0.27, 0, h * 0.26],
            [w * 0.72, 0, h * 0.26],
            [w * 0.72, 0, h * 0.58],
            [w * 0.27, 0, h * 0.58],
          ],
          light,
          ink,
          1.2,
        ) +
        repeat(6, (i) => {
          const a = w * (0.32 + 0.06 * i)
          return etch('M' + draw(a, 0, h * 0.32) + 'L' + draw(a, 0, h * 0.53), deep, 1 + (i % 2))
        })) +
    (scan
      ? poly(face(2, 2, w - 2, d - 2), '#43a6a9ca', deep, 1.6) +
        repeat(7, (i) =>
          repeat(
            5,
            (j) =>
              '<circle cx="' +
              (x + ((i + 0.5) * w) / 7 - ((j + 0.5) * d) / 5) +
              '" cy="' +
              (y - (((i + 0.5) * w) / 7 + ((j + 0.5) * d) / 5) * rise - h) +
              '" r="1.55" fill="' +
              paper +
              '"/>',
          ),
        )
      : '')
  )
}
function cartons(step) {
  const pallet = crate(155, 278, 135, 130, 12, 0) + crate(155, 261, 135, 130, 10, 1)
  const pile =
    crate(157, 202, 63, 61, 56, 0, step === 1) +
    crate(221, 226, 64, 63, 45) +
    crate(91, 226, 62, 62, 51, 0, step === 1) +
    crate(155, 249, 65, 62, 44, 0, step === 1) +
    (step === 2 ? '' : crate(192, 194, 75, 60, 48, 2, step === 1))
  const camera = at(
    145,
    36,
    0.96,
    box(-43, -16, 100, 39, sand, ink, 6) +
      box(-51, -12, 101, 40, deep, ink, 5) +
      box(-47, -9, 95, 33, cyan, deep, 4) +
      box(-44, -6, 88, 27, deep, ink, 12, 1) +
      [-30, 0, 30]
        .map(
          (i) =>
            dot(i, 7, i === 0 ? 12 : 9, i === 0 ? gold : mint, ink) +
            dot(i, 7, i === 0 ? 8 : 6, pine) +
            dot(i - 2, 4, 2, light),
        )
        .join('') +
      screw(-47, -6, 1.5) +
      screw(45, 20, 1.5),
    -8,
  )
  const feed =
    line('M110 57L49 158L158 213L257 153L185 49Z', '#72b7a32b', none) +
    etch('M110 57L49 158M185 49L257 153M143 60L158 213', pine, 1.5)
  const aim = at(
    200,
    119,
    1,
    oval(0, 0, 24, 10, none, red, 2.5) +
      dot(0, 0, 4, red) +
      etch('M-34 0H-15 M15 0H34 M0-16V-6 M0 6V16', red, 2.7),
  )
  const big =
    oval(401, 142, 96, 93, paper, walnut, 1.5) +
    oval(401, 142, 90, 87, grain, walnut, 1.1) +
    crate(403, 193, 72, 72, 49, 2, step === 1)
  const zoom =
    etch('M215 108L340 70M222 130L322 195', walnut, 1.4) + big + glint(481, 63, 1.2) + glint(497, 77, 0.65)
  const lid =
    box(0, 0, 176, 224, sand, ink, 3) +
    repeat(9, (i) => box(6, 4 + i * 24, 164, 19, paper, walnut, 1, 1.3)) +
    box(7, 6, 89, 106, sage) +
    box(7, 114, 164, 50, cyan) +
    box(7, 166, 164, 52, mint) +
    box(99, 7, 71, 104, gold, red, 2, 2.5) +
    line('M128 8h14v101h-14Z', paper, walnut, 1.3) +
    repeat(4, (i) => screw(11 + 153 * (i % 2), 11 + 201 * Math.floor(i / 2)))
  const turned = at(319, 39, 1, lid) + arrow('M274 111Q339 39 427 73') + line('M455 91l8 9 15-20', none, deep, 4)
  return (
    wash(158, 231, 145, 50) +
    pallet +
    pile +
    (step === 2
      ? at(173, 125, 1, crate(0, 0, 99, 61, 41, 2), 8) + turned
      : feed +
        camera +
        zoom +
        aim +
        (step
          ? at(403, 118, 1.4, oval(0, 0, 17, 9, none, red, 2) + dot(0, 0, 4, red))
          : at(
              399,
              120,
              0.92,
              oval(0, 0, 23, 11, none, red, 2.6) + etch('M-40 0H-15 M15 0H40 M0-19V-6 M0 6V19', red, 2.1),
            )))
  )
}
for (let i = 0; i < 3; i++) await print('parcel-' + i, cartons(i))

// The library, from the footpath and the reading table. Architectural
// silhouettes follow the glass roof, round window and offset timber door.
const pineTree = (x, y, s, color = pine) =>
  at(
    x,
    y,
    s,
    box(-3, -46, 6, 46, walnut) +
      line('M0-134L-22-89L-12-92L-32-52L-18-57L-40-13L0-26L40-13L16-58L29-53L13-92L21-88Z', color) +
      line('M0-126L-19-91L-10-96L-26-56L-13-60L-34-17L0-30Z', hatch, none) +
      etch('M0-110V-16M0-42L-19-33M0-60L14-52M0-86L-9-79', deep, 2),
  )
const grass = (x, y, s = 1) =>
  at(x, y, s, line('M0 0Q-9-10-21-11Q-12-15-4-8Q-8-21-6-26Q-1-21 2-9Q7-19 19-17Q9-13 6-1Z', sage, pine, 1.4))
function house() {
  const sun = dot(144, 76, 45, gold, walnut, 1.2) + dot(144, 76, 51, none, walnut, 1) + glint(201, 38, 1.2)
  const wood =
    pineTree(61, 213, 1.13, sage) +
    pineTree(108, 206, 1.36, pine) +
    pineTree(413, 192, 1.15, sage) +
    pineTree(451, 208, 1.34, pine) +
    pineTree(478, 212, 0.72, cyan)
  const roof =
    line('M175 138L268 32L366 53L418 129Z', cyan) +
    repeat(5, (i) => etch('M' + (281 + i * 18) + ' ' + (35 + i * 3.9) + 'l64 95', deep, 3)) +
    line('M269 34L365 53L418 128L394 130Z', hatch, none) +
    line('M178 220V131L268 32L357 131V220Z', mint) +
    line('M358 221V128H416V210Z', cyan) +
    repeat(5, (i) => etch('M' + (196 + i * 35) + ' 128V218', deep, 5)) +
    repeat(3, (i) => etch('M' + (367 + i * 18) + ' 129V212', deep, 3)) +
    line(
      'M180 170L197 133L214 170L231 133L249 170L266 133L283 170L301 133L318 170L336 133L352 170',
      none,
      walnut,
      2.6,
    ) +
    etch('M180 130H416M178 170H416M269 131V42M181 215H361', deep, 5) +
    line('M164 133L268 25L366 133H355L268 40L179 133Z', pine, deep, 3) +
    line('M267 28L261 17L267 4L275 17Z', gold) +
    dot(268, 95, 32, gold, deep, 3) +
    dot(268, 95, 27, sage, walnut, 2) +
    repeat(8, (i) => at(268, 95, 1, line('M0 0Q-9-14 0-26Q9-14 0 0', paper, walnut, 1.5), i * 45)) +
    dot(268, 95, 6, rust, ink)
  const porch =
    line('M104 221V146C104 58 235 64 235 146V221Z', paper, ink, 3) +
    line('M91 148C91 44 240 43 250 148L226 152C221 71 117 82 111 152Z', walnut) +
    line(
      'M88 128Q91 84 130 81Q129 59 155 68Q169 43 195 70Q222 56 224 88Q253 96 247 132Q223 112 175 103Q154 100 88 128Z',
      pine,
    ) +
    line('M104 103Q119 76 145 87Q167 57 185 78Q216 62 225 96Q181 75 158 98Z', sage, none) +
    line('M148 220V150A30 30 0 0 1 208 150V220Z', sand) +
    line('M155 220V151A23 23 0 0 1 201 151V220Z', rust) +
    etch('M166 132V220M179 130V220M191 135V219', walnut, 1.75) +
    line('M179 143L189 161L179 179L168 161Z', gold) +
    dot(194, 185, 4.6, gold, ink) +
    box(112, 144, 25, 50, gold, deep, 12) +
    etch('M125 144V194M113 166H137', deep, 2.6) +
    repeat(3, (i) => box(143 - i * 8, 218 + i * 6, 70 + i * 16, 7, sand))
  return (
    sun +
    wood +
    wash(267, 222, 246, 32) +
    roof +
    porch +
    fern(80, 233, 0.96, -36) +
    fern(78, 233, 0.8, 14) +
    fern(430, 225, 1.02, 27) +
    repeat(6, (i) => grass(249 + i * 28, 227 - i * 1.1, 0.6 + (i % 3) * 0.21)) +
    line('M258 293Q450 250 207 231Q365 246 181 292Z', mint, none) +
    etch('M242 291Q424 254 220 234M292 275q64-16-13-27M290 284l-33 7M297 258l-22 7', pine, 1.7) +
    line('M269 262Q289 235 336 247L343 257Q301 248 273 274Z', sand, walnut, 1.6) +
    etch('M274 261l6 7M287 251l4 9M300 247l3 10M313 246l3 9M326 246l3 9', walnut, 1.4) +
    trail('M63 279C133 258 110 228 162 237') +
    pin(172, 237) +
    glint(396, 55, 0.8) +
    glint(91, 61, 0.89)
  )
}
const bookLeaf = (side, pigment) =>
  group('scale(' + side + ' 1)', line('M1 75Q65 49 165 66L148-73Q63-82 1-53Z', pigment, ink, 2.3))
function binding() {
  return at(
    249,
    179,
    1.14,
    wash(0, 71, 191, 23) +
      line('M-9 79L-177 78L-154-68H155L177 78L11 79Q0 88-9 79Z', pine, deep, 3) +
      line('M-164 65H164V73H-164Z', sand) +
      bookLeaf(-1, paper) +
      bookLeaf(1, light) +
      repeat(7, (i) =>
        etch('M-134 ' + (-40 + 13 * i) + 'q61-7 110 9M31 ' + (-28 + 13 * i) + 'q50-13 100-6', walnut, 1.6),
      ) +
      line('M-7 69L-10 101L-3 96L5 102L8 70Z', rust) +
      line('M1 75Q-22 10-87-48Q-85-81-66-121Q-35-105 0-53Z', mint) +
      line('M0 75C-3 31 12-46 101-54Q92-113 53-143Q9-133 0-53Z', paper) +
      line('M0 75C-3 31 12-46 101-54Q93-50 82-42Q28-21 0 75Z', hatch, walnut, 1.3) +
      repeat(5, (i) => etch('M12 ' + (-51 + 12 * i) + 'q8-62 ' + (41 + i * 7) + '-61', pine, 1.3)) +
      arrow('M136-75Q27-186-106-95') +
      glint(-92, -96, 1.2) +
      glint(88, -129, 0.89),
  )
}
function lake() {
  const cap = (x, y, s) =>
    at(
      x,
      y,
      s,
      line('M-21 0Q-7-23-5-82H5Q8-23 25 0Z', paper) +
        line('M-4-82Q10-34-1-3L21-3Q7-12 5-82Z', hatch, none) +
        line('M-67-82Q-14-57 67-82Q28-94-67-82Z', sand) +
        line('M-67-82Q-53-137-4-132Q44-132 67-82Q0-91-67-82Z', rust) +
        repeat(4, (i) => oval(-36 + i * 23, -100 - 15 * Math.sin(i), 7, 3.6, light)),
    )
  const animal = at(
    260,
    150,
    1.2,
    repeat(2, (i) =>
      group(
        'scale(' + (i === 0 ? -1 : 1) + ' 1)',
        repeat(3, (j) =>
          at(
            57,
            -15,
            0.83,
            line('M0 0Q10-37 21-77Q42-55 23-32Q27-15 0 0Z', '#ed9a70', walnut, 2) +
              repeat(7, (k) =>
                etch(
                  'M' + (4 + k * 3) + ' ' + (-7 - k * 9) + 'l-6-12 M' + (5 + k * 3) + ' ' + (-7 - k * 9) + 'l12-5',
                  red,
                  2.8,
                ),
              ),
            14 + j * 35,
          ),
        ),
      ),
    ) +
      line('M-83 11C-84-72 76-78 82 8Q78 54 0 55Q-80 53-83 11Z', sand, ink, 2.6) +
      oval(0, 21, 67, 31, paper) +
      repeat(2, (i) =>
        at(i === 0 ? -46 : 46, -7, 1, dot(0, 0, 10, deep) + dot(-3, -3, 3, light) + oval(4, 13, 10, 4, '#ed9a70')),
      ) +
      line('M-17 12Q0 25 17 12', none, ink, 2.4) +
      dot(-6, 1, 1.5, ink) +
      dot(6, 1, 1.5, ink) +
      repeat(4, (i) => dot(-23 + i * 14, -28 - (i % 2) * 4, 3, paper)),
  )
  return (
    cap(89, 179, 1.15) +
    cap(441, 168, 0.97) +
    cap(409, 189, 0.68) +
    oval(256, 218, 233, 59, mint) +
    repeat(4, (i) => oval(260, 206, 118 + i * 31, 18 + i * 10, none, pine, 1.5)) +
    animal +
    etch('M139 200q101 26 239 1M162 211q25 8 40 6M311 214q22 1 58-7', pine, 3) +
    glint(194, 37, 1.3) +
    glint(281, 65, 0.9) +
    glint(405, 230, 1.3) +
    glint(128, 213, 0.8) +
    fern(66, 237, 0.7, -31) +
    fern(461, 230, 0.86, 29)
  )
}
for (const [i, fn] of [house, binding, lake].entries()) await print('brook-' + i, fn())

// Fictional rows, repeated verbatim as we go from page coordinates to cells.
function folio(step) {
  const record = [
    ['A', '7.2%'],
    ['B', '4.0%'],
    ['C', '5.1%'],
  ]
  const title =
    box(29, 21, 49, 28, rust, red, 1) +
    type(53, 41, 'PDF', 18, light) +
    etch('M92 28H164M92 38H153M92 47H161', deep, 2.4)
  const names = record
    .map(([name, n], i) =>
      at(
        0,
        89 + i * 36,
        1,
        type(48, 5, name, 21, ink) +
          type(136, 5, n, 21, ink) +
          (step === 1 ? box(33, -15, 30, 27, none, rust, 1, 2) + box(103, -15, 64, 27, none, rust, 1, 2) : ''),
      ),
    )
    .join('')
  const chart =
    box(0, 0, 198, 238, paper, deep, 4) +
    line('M161 0L198 36H161Z', sand) +
    title +
    box(21, 68, 154, 110, step === 0 ? mint : none, deep, 0, 1.5) +
    etch('M21 105H175M21 141H175M84 68V178', pine, 1.3) +
    names +
    etch('M23 192h116M23 201H172M23 211h131M23 219h54', walnut, 1.8)
  const stack =
    wash(149, 266, 123, 15) +
    at(27, 45, 0.97, box(0, 0, 198, 235, sand), -10) +
    at(47, 29, 0.99, box(0, 0, 198, 236, mint), -3) +
    at(66, 17, 1, chart, 3)
  const spy = at(
    372,
    115,
    1,
    line('M38 43L63 31L124 129Q130 145 108 152L94 141Z', walnut, ink, 3) +
      line('M41 57L68 39L81 61L54 78Z', gold, ink, 2.6) +
      dot(0, 0, 90, sand, ink, 3) +
      dot(0, 0, 83, pine, ink, 1.5) +
      dot(0, 0, 76, light, ink) +
      box(-64, -26, 128, 52, mint, pine, 2, 1.5) +
      type(-45, 10, 'A', 30) +
      type(21, 10, '7.2%', 30) +
      etch('M-24-42V42M-47-41H45M-47 41H45', pine, 1.6) +
      glint(-46, -50, 0.95) +
      glint(-24, -56, 0.61),
  )
  const words = at(
    291,
    48,
    1,
    box(0, 0, 201, 199, grain, walnut, 2) +
      [25, 66, 134, 179]
        .map((x) => line('M' + x + ' -14v224', none, pine, 1.5, 'stroke-dasharray="5 4"'))
        .join('') +
      record
        .map(([name, value], i) =>
          at(
            0,
            32 + i * 67,
            1,
            etch('M-6 0H203', walnut, 1.5) +
              box(22, -20, 47, 38, paper, red, 3) +
              box(102, -20, 77, 38, mint, red, 3) +
              type(46, 8, name, 25) +
              type(141, 8, value, 23),
          ),
        )
        .join('') +
      type(44, -18, 'x₁', 20, rust) +
      type(151, -18, 'x₂', 20, rust),
  )
  const sheet = at(
    305,
    50,
    1,
    box(0, 0, 176, 198, pine, deep, 7, 3) +
      box(10, -8, 173, 197, light, deep, 3) +
      box(21, -14, 171, 197, light, deep, 3) +
      box(21, -14, 171, 44, pine) +
      type(103, 15, '≥ 5%', 28, light) +
      box(21, 31, 171, 105, mint, pine, 0, 1.5) +
      etch('M86 31V181M21 81H192M21 135H192', pine, 1.6) +
      [0, 2]
        .map((j, i) => type(55, 65 + 51 * i, record[j][0], 26) + type(137, 65 + 51 * i, record[j][1], 26))
        .join('') +
      at(163, 170, 1, dot(0, 0, 28, gold, deep, 2.7) + etch('M-12 0L-3 10L14-12', deep, 5)),
  )
  return (
    stack +
    [
      etch('M232 81L329 47M181 116L295 165', walnut, 1.7) + spy + glint(268, 215, 1.45),
      arrow('M240 94Q276 70 304 78') + arrow('M240 171Q286 171 304 209') + words,
      sheet + arrow('M238 101L311 104') + arrow('M237 178L312 161') + etch('M240 132l13 13M240 145l13-13', red, 3),
    ][step]
  )
}
const bars = (x, y, hues, scale = 1) =>
  at(
    x,
    y,
    scale,
    hues
      .map(
        ([low, high, up], i) =>
          etch('M' + i * 17 + ' ' + (-low + 8) + 'V' + (-high - 9), ink, 1.7) +
          box(i * 17 - 5, -high, 10, high - low, up ? pine : rust, ink, 1.4, 1.45),
      )
      .join(''),
  )
const trace = [
  [7, 29, 1],
  [22, 47, 1],
  [14, 31, 0],
  [24, 56, 1],
  [37, 49, 0],
  [30, 40, 0],
  [38, 66, 1],
  [63, 73, 0],
  [57, 87, 1],
]
function terminal(step) {
  const frame =
    line('M-23 24H23L33 70H-33Z', sand) +
    box(-50, 65, 100, 11, paper, deep, 3) +
    box(-109, -88, 223, 152, walnut, ink, 13, 3) +
    box(-115, -93, 223, 149, sand, deep, 12, 2.6) +
    box(-107, -85, 206, 132, light, deep, 8, 1.7) +
    box(-98, -77, 188, 103, mint, deep, 7) +
    dot(73, 37, 4, rust, ink) +
    repeat(8, (i) => box(-88 + i * 9, 33, 3, 9, deep, none))
  const ask =
    line('M-67-58H57V-11H-25L-46 6V-11H-67Z', paper, pine, 2) +
    type(-32, -25, '&gt;_', 26, red, 'monospace') +
    type(21, -24, '?', 28, pine)
  const display =
    at(
      -68,
      19,
      0.93,
      repeat(4, (i) => etch('M-23 ' + -20 * i + 'h191', sage, 1.1)),
    ) + bars(-74, 13, trace, 0.9)
  const ledger = at(
    345,
    38,
    1,
    box(0, 0, 145, 207, pine, deep, 6, 2.7) +
      box(11, -6, 145, 205, sand, deep, 5) +
      box(17, -1, 134, 194, paper, deep, 4) +
      box(11, -6, 14, 205, walnut) +
      box(26, 32, 125, 27, mint, none) +
      type(88, 23, '±', 25, ink) +
      [0, 1, 2, 3, 4]
        .map(
          (i) =>
            box(88 - [36, 47, 27, 52, 31][i], 41 + i * 24, [36, 47, 27, 52, 31][i], 14, cyan, pine, 1) +
            box(88, 41 + i * 24, [51, 29, 42, 24, 32][i], 14, gold, red, 1),
        )
        .join('') +
      etch('M88 33V161H36M88 161H141M37 172H116M37 180H95', walnut, 1.4) +
      line('M109 175H128V217L118 207L109 217Z', rust),
  )
  const plug = at(
    286,
    125,
    0.94,
    dot(0, 0, 43, paper, deep, 2.3) +
      dot(0, 0, 36, sage, deep, 1.6) +
      type(0, 7, 'MCP', 22, deep) +
      screw(0, 24, 4) +
      screw(0, -24, 4),
  )
  const run =
    step !== 2
      ? ledger
      : at(
          378,
          140,
          1,
          dot(10, -9, 95, grain, walnut, 1.4) +
            dot(10, -9, 86, none, sand, 1.3) +
            at(
              6,
              -6,
              1,
              box(-62, -79, 124, 157, light, ink, 3) +
                box(-49, -62, 100, 23, mint, pine) +
                repeat(4, (i) => etch('M-47 ' + (-17 + i * 17) + 'h94', walnut, 1.5)) +
                type(0, -46, '+ 100', 17, pine, 'monospace') +
                type(-13, -19, '− 100', 17, rust, 'monospace'),
              -10,
            ) +
            at(
              5,
              13,
              1,
              dot(0, 0, 36, paper, red, 3.4) + dot(0, 0, 29, none, red, 1.5) + type(0, 8, 'SIM', 23, red),
              -17,
            ) +
            at(
              66,
              2,
              1,
              box(-7, -61, 14, 121, gold, deep, 1) +
                line('M-7 60L0 83L7 60Z', sand) +
                line('M-2 77L0 83L2 77Z', ink) +
                box(-7, -59, 14, 17, rust, deep, 1) +
                box(-8, -46, 16, 7, cyan, ink, 1),
              23,
            ) +
            glint(-54, -74) +
            glint(-56, 58, 1.12),
        )
  return (
    wash(136, 242, 117, 19) +
    at(130, 162, 0.96, frame + (step === 0 ? ask : display)) +
    (step === 2
      ? trail('M247 156Q265 201 322 167') + glint(268, 102, 1.56) + glint(285, 125, 0.75)
      : step === 0
        ? arrow('M181 64Q244 9 343 51') + trail('M226 134L354 134') + plug
        : arrow('M343 55Q260 10 174 65') + trail('M234 134L354 134') + plug) +
    run
  )
}
for (let i = 0; i < 3; i++) {
  await print('rows-' + i, folio(i))
  await print('market-' + i, terminal(i))
}

// Two flips restore the drawing. Only the identity attached to each ear
// changes in the faulty result. Letters make this readable without colour.
const moth = (swapped) => {
  const face =
    'M-72 16 Q-82-5-72-26 L-70-77 Q-43-67-26-44 Q-6-50 23-44 Q44-67 70-77 L71-24 Q85 7 66 32 Q46 61 0 61 Q-60 61-72 16Z'
  const ear = (x, y, a) =>
    at(x, y, 1, dot(0, 0, 16, a ? gold : mint, ink, 2.6) + type(0, 8, a ? 'A' : 'B', 21, ink))
  return (
    wash(0, 64, 72, 8) +
    line(face, '#37323b', ink, 3) +
    line('M-65-66L-40-40L-62-27Z', rust) +
    line('M66-66L41-40L64-27Z', rust) +
    line('M-26 31Q0 11 27 31L21 41Q-4 57-26 31Z', hatch, none) +
    repeat(2, (i) =>
      group(
        'scale(' + (i ? -1 : 1) + ' 1)',
        oval(36, -2, 19, 22, gold, ink, 2.7) +
          oval(33, -2, 7, 19, deep) +
          dot(28, -12, 5, light) +
          dot(43, 6, 2.4, paper) +
          etch('M49 22l39-11M48 27l42 4M43 32l38 12', walnut, 2.3),
      ),
    ) +
    line('M-9 19Q0 13 9 19L0 26Z', '#eb9072', ink, 1.5) +
    etch('M0 26Q-6 34-15 29M0 26Q6 34 15 29', light, 1.9) +
    ear(-72, -76, !swapped) +
    ear(72, -76, swapped)
  )
}
const flip =
  at(110, 105, 0.91, moth(true)) +
  at(406, 105, 0.91, moth(false)) +
  arrow('M237 108Q215 60 260 59Q295 57 289 91') +
  arrow('M281 71Q306 119 258 121Q229 122 229 94') +
  type(259, 99, '2×', 23, red) +
  dot(183, 140, 16, paper, red, 2.4) +
  etch('M176 133l14 14M176 147l14-14', red, 3.5) +
  dot(481, 140, 16, paper, pine, 2.4) +
  etch('M473 139l6 7 11-13', pine, 3.5)
await print('landmarks', flip, '0 0 520 180')

// Small margin cuts on the timeline. Their dates and names remain HTML.
const diploma = at(
  64,
  68,
  0.79,
  wash(4, 49, 55, 10) +
    fern(-26, 40, 0.74, -21) +
    fern(32, 36, 0.61, 20) +
    at(
      0,
      0,
      1,
      box(-36, -51, 72, 89, light, deep, 3, 2.8) +
        box(-30, -46, 60, 77, none, walnut, 2, 1.7) +
        etch('M-20-12H20M-20-3H20M-10 6H10', walnut, 2.4) +
        glint(0, -31, 1.34) +
        line('M0 17L-6 54L4 49L12 56L15 21L23 52L31 44L42 48L28 15Z', red, ink, 2) +
        dot(15, 21, 18, gold, ink, 2.5) +
        dot(15, 21, 13, sand, walnut, 1.5) +
        glint(15, 21, 1.03, paper),
      -12,
    ),
)
const award = at(
  64,
  62,
  0.84,
  wash(0, 52, 46, 8) +
    fern(-12, 41, 0.81, -46) +
    fern(17, 40, 0.78, 44) +
    line('M-30-51L-6-3H9L-6-51ZM7-51L-8-7H10L34-51Z', rust) +
    dot(0, 15, 34, gold, ink, 3) +
    dot(0, 15, 27, sand, walnut, 1.7) +
    glint(0, 15, 2.18, light),
)
const robot = at(
  66,
  66,
  1,
  wash(3, 47, 51, 7) +
    box(-23, 3, 46, 43, light, deep, 6, 3) +
    box(-16, 13, 32, 24, pine, deep, 3) +
    repeat(2, (i) =>
      at(i === 0 ? -28 : 28, 41, 1, box(-8, -12, 16, 22, ink, deep, 3) + box(-9, -25, 18, 12, gold, ink, 5)),
    ) +
    etch('M0-31V-45', deep, 5) +
    dot(0, -48, 7, rust, ink, 2.7) +
    box(-41, -35, 82, 44, sand, ink, 12, 3) +
    box(-34, -30, 68, 31, pine, deep, 11, 3) +
    dot(-18, -15, 8, light, ink) +
    dot(18, -15, 8, light, ink) +
    etch('M-5-11Q0-4 5-11', light, 2.7) +
    screw(-5, 24, 4.5) +
    screw(5, 24, 4.5),
)
const bell = at(
  64,
  68,
  1,
  wash(3, 37, 57, 10) +
    box(-51, 23, 102, 11, walnut, ink, 4, 3) +
    box(-44, 15, 88, 9, deep, ink, 3, 2) +
    line('M-43 15Q-36-30 0-30Q34-30 43 15Z', gold, ink, 3) +
    line('M9-27Q23-13 20 13H41Q36-19 9-27Z', hatch, none) +
    etch('M-28 4Q-23-9-11-15', paper, 7) +
    box(-6, -39, 12, 9, walnut) +
    box(-14, -45, 28, 8, gold, ink, 4) +
    glint(40, -26, 1.3),
)
const books = at(
  66,
  68,
  1,
  wash(2, 38, 59, 10) +
    [pine, rust, cyan]
      .map((fill, i) =>
        at(
          i % 2 ? 2 : -5,
          22 - i * 26,
          0.96,
          box(-47, -12, 97, 26, fill, ink, 9, 2.8) +
            box(-29, -8, 80, 17, paper, ink, 2) +
            etch('M-25-2H44M-18 3H41', walnut, 1.3) +
            line('M13 1h11v24l-6-5-5 5Z', gold, walnut),
          i === 2 ? -11 : 0,
        ),
      )
      .join(''),
)
const games = at(
  64,
  62,
  1,
  wash(-4, 50, 53, 9) +
    dot(0, 2, 47, paper, deep, 3) +
    line('M-2 0Q-8-27-29-35Q-6-54 16-40L21-4Z', gold) +
    line('M0 0Q36-10 46-6Q46 19 28 40L3 31Z', rust) +
    line('M0 0Q-37 7-45-9Q-53 17-25 42L4 15Z', cyan) +
    etch('M3-43Q16-31 20-10M-44 13Q-28 28-2 19M15 45Q30 26 25-4', ink, 2.3),
)
const marks = {
  diploma,
  award,
  robot,
  bell,
  books,
  games,
  box: crate(62, 111, 51, 51, 51, 2),
  cap: at(
    64,
    64,
    1.13,
    box(-30, -4, 60, 39, cyan, deep, 10) +
      line('M-55-11L0-37L54-11L1 15Z', pine, ink, 3) +
      etch('M0-11L42 3V31', gold, 4) +
      dot(0, -11, 4, gold) +
      box(37, 19, 11, 19, gold, ink, 5),
  ),
}
for (const [name, art] of Object.entries(marks)) await print(name, art, '0 0 128 128')

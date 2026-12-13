import { type Species, charts, locketTune } from './model'

const engravings = ['#74442a', '#284945', '#824920', '#4a536f']
const bodies = [
  'M83 82Q123 74 159 62C202 45 280 52 314 77L329 86Q322 110 289 117C238 135 182 116 145 102Q102 90 83 92Z',
  'M73 76Q116 73 135 63Q228 33 284 60L320 72L335 87L328 92L336 94Q315 116 272 120C203 131 150 111 116 100L73 94Z',
  'M85 81C126 73 140 48 186 43Q256 24 304 65L327 89L320 95L324 103Q299 105 291 120Q247 151 183 134C135 120 113 92 85 95Z',
  'M88 82Q140 61 166 52C221 28 284 42 319 75L335 86Q329 113 280 119Q217 145 144 112Q111 90 88 94Z',
]
const tails = [
  'M89 83C58 77 45 44 15 47Q28 63 45 85Q17 101 11 125C40 117 55 106 89 92Z',
  'M81 76Q45 53 16 52L25 84Q14 104 17 122Q41 121 81 94Z',
  'M94 81Q71 78 55 49Q21 32 14 40Q41 69 41 86Q33 108 14 130Q45 142 72 109L94 94Z',
  'M95 82C50 84 46 18 10 32C30 31 22 60 42 76Q51 87 58 87C28 96 35 126 5 137Q31 154 64 122Q73 104 95 93Z',
]
const dorsals = [
  'M146 72Q135 44 129 32Q164 32 207 59Z',
  'M148 63Q139 48 141 30Q177 29 202 57ZM93 76Q86 64 90 57Q102 63 110 74Z',
  'M101 81Q119 74 120 62Q128 66 134 54Q144 53 150 40Q160 43 170 28Q181 34 196 20Q214 15 221 11Q214 30 244 44Z',
  'M110 76Q148 32 160 35Q185 10 222 15Q219 31 254 48Z',
]
const fins = [
  'M134 95Q117 103 115 124Q143 124 172 109M195 115L169 139Q209 141 233 120Z',
  'M130 97Q121 108 106 124Q140 134 159 110M200 114Q186 123 168 136Q212 139 221 120Z',
  'M122 98L105 120Q134 127 156 120M181 123Q177 134 167 149Q198 153 219 135Z',
  'M134 110Q122 131 87 143Q122 151 169 116M170 120Q178 147 140 153Q190 160 213 131Z',
]
const pectoral = [
  'M240 90Q210 89 188 113Q209 126 245 98Z',
  'M253 94Q229 86 203 122Q229 130 256 103Z',
  'M254 92Q233 86 191 129C208 138 235 124 259 102Z',
  'M249 89C214 90 214 143 186 150Q236 153 259 98Z',
]
const back = ['#b5653b', '#456e65', '#bd662b', '#8a9ec1']
const sides = ['#dc8c43', '#87a392', '#e9a23a', '#dbe2ef']
const bellies = ['#f7d89b', '#ece4c2', '#f8db83', '#fffef2']
const finsInk = ['#b6633c', '#496858', '#bf692c', '#97a5c8']
const shine = ['#f6c873', '#d9e09c', '#ffe490', '#f6ffff']

const star = (x: number, y: number, r: number) =>
  `<path d="M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10Z" transform="translate(${x} ${y})scale(${r})" fill="#fff4c7" stroke="none"/>`
const series = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('')
let plateId = 0
// Each species gets a cut outline, underpainting, marks, a gill line and its own fin shape.
export function fishPlate(id: Species, unknown = false) {
  const stroke = engravings[id]
  const code = 'wbp-f' + ++plateId
  const dorsalTone = id === 1 ? '#3c554f' : finsInk[id]
  const faceX = id === 0 ? 297 : 300,
    faceY = id === 2 ? 80 : 78
  const marks = (() => {
    if (id === 1)
      return series(42, (i) => {
        const x = 108 + ((i * 53) % 157),
          y = 54 + ((i * 31) % 43)
        const red = i % 4 === 1
        return `<circle cx="${x}" cy="${y}" r="${red ? 3.6 : 1.8 + (i % 3) * 0.5}" fill="${red ? '#be5339' : '#254446'}" stroke="${red ? '#ead499' : '#a1b99d'}" stroke-width="${red ? 1.7 : 0.45}"/>`
      })
    if (id === 3)
      return `<path fill="#627daa" opacity=".86" d="M62 71Q80 90 103 70Q97 98 119 101Q88 110 80 94ZM122 38Q178 44 180 57Q175 76 142 77Q114 71 121 57ZM159 97Q179 67 201 85Q224 101 243 88Q245 119 212 117Q164 110 159 97ZM232 31Q273 54 272 76C254 90 236 62 217 64Q188 58 212 33Z"/><path fill="#dcc383" d="M269 49Q314 57 310 74Q301 65 279 70Z"/>${star(232, 53, 0.76) + star(176, 97, 0.7) + star(136, 66, 0.53) + star(204, 107, 0.45) + star(111, 85, 0.52)}`
    const radius = id === 2 ? 7.4 : 4.2
    return `<g fill="none" stroke-linecap="round">${series(7, (j) =>
      series(id === 2 ? 15 : 24, (i) => {
        const x = Math.round(92 + radius * (i * 1.52 + (j % 2) * 0.7)),
          y = Math.round(48 + j * radius * 1.8 + (id ? 0 : 15) + Math.pow((x - 215) / 34, 2))
        return `<path d="M${x} ${y}q${-radius} ${radius * 0.7} 0 ${radius * 1.7}" stroke="${(i * 3 + j) % 5 === 0 ? '#a56a35' : shine[id]}" stroke-width="${id === 2 ? 1.6 : 0.86}" opacity="${(i + j) % 4 ? 0.5 : 0.85}"/>`
      }),
    )}</g>`
  })()
  const engraved = `<path d="${tails[id]}${dorsals[id]}${fins[id]}"/><path d="${bodies[id]}"/><path d="${pectoral[id]}"/>`
  const start = `<svg viewBox="0 0 350 170" role="presentation" class="wbp-fish-plate" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">`
  if (unknown)
    return `${start}<g fill="#bac0ae" opacity=".76">${engraved}</g><g fill="none" stroke="#6f826c" stroke-width="1.4" stroke-dasharray="4 7">${engraved}</g></svg>`
  return `${start}<defs>
 <linearGradient id="${code}" x1="0%" y1="0%" x2="4%" y2="100%">
 <stop offset="0" stop-color="${back[id]}"/><stop offset=".46" stop-color="${sides[id]}"/><stop offset=".85" stop-color="${bellies[id]}"/><stop offset="1" stop-color="${shine[id]}"/>
 </linearGradient><clipPath id="${code}c"><path d="${bodies[id]}"/></clipPath><clipPath id="${code}t"><path d="${tails[id]}${dorsals[id]}${fins[id]}"/></clipPath>
 </defs>
 <g stroke="${stroke}" stroke-width="1.85" fill="${dorsalTone}">
 <path d="${tails[id]}${dorsals[id]}${fins[id]}"/>
 <g clip-path="url(#${code}t)" stroke-width="1.1" fill="none">
 ${series(12, (i) => `<path d="M89 ${80 + i}Q${46 + 6 * (i % 2)} ${74 + i * 2} 8 ${27 + i * 11}M${136 + i * 7} 17q-2 31 24 48M${107 + i * 7} 149l33-54" stroke="${i % 3 === 0 ? stroke : shine[id]}" opacity="${0.32 + (i % 3) * 0.11}"/>`)}
 </g>
 <path fill="url(#${code})" d="${bodies[id]}"/>
 <g clip-path="url(#${code}c)" stroke="none">
 <path fill="${back[id]}" d="M57 89Q121 80 175 68Q268 45 321 81L311 23H53Z" opacity=".48"/>
 <path d="M45 92Q122 71 197 92T322 93" fill="none" stroke="${id === 1 ? '#dd8a71' : shine[id]}" opacity=".68" stroke-width="${id === 1 ? 8 : 2.5}"/>
 <path d="M92 90Q154 91 190 106Q267 124 323 94Q302 135 248 151L68 112Z" fill="${bellies[id]}" opacity=".76"/>
 ${marks}
 <path d="M286 50Q254 101 281 115L322 131L367 70Z" fill="url(#${code})"/>
 <path d="M270 64Q245 112 286 113M261 72Q250 95 263 104M310 99l26-9" stroke="${stroke}" fill="none" stroke-width="1.8"/>
 <path d="M275 69Q267 87 275 100M281 73Q277 83 280 87M295 95Q297 99 303 98" stroke="${shine[id]}" fill="none" stroke-width="2.5"/>
 </g>
 <path d="${pectoral[id]}" fill="${finsInk[id]}"/>
 <g stroke-width="1" opacity=".6" fill="none">
 ${series(4, (i) => `<path d="M${239 + id * 4 + i * 2} ${94 + i * 2}Q${220 + id * 3} ${99 + id * 2 + i * 3} ${[200, 214, 204, 214][id] + i * 4} ${[110, 116, 122, 131][id] - i * 3}" stroke="${shine[id]}"/>`)}
 </g>
 <circle cx="${faceX}" cy="${faceY}" r="10" fill="${shine[id]}"/>
 <circle cx="${faceX + 1}" cy="${faceY}" r="7.4" fill="#1a3634" stroke="none"/>
 <circle cx="${faceX + 4}" cy="${faceY - 3}" r="2.7" fill="#fffcde" stroke="none"/>
 ${id === 2 || id === 3 ? '<path d="M319 97q-1 15 19 16M316 98q1 15 14 22" fill="none"/>' : ''}
 </g></svg>`
}

export function catPlate() {
  return `<svg class="wbp-cat" viewBox="0 0 166 155" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
 <ellipse cx="77" cy="141" rx="70" ry="9" fill="#5a6843" opacity=".17"/>
 <path class="wbp-tail" stroke-width="12" stroke="#292939" fill="none" d="M81 137C140 153 154 129 145 93Q139 79 155 74"/>
 <path fill="#30303e" stroke="#262533" stroke-width="2" d="M53 57Q34 88 41 120Q26 142 53 141H119Q127 118 108 86L91 61Z"/>
 <path fill="#262534" d="M70 105Q99 93 111 141H74Q67 132 70 105ZM58 86Q50 110 58 139H48Q45 104 58 86Z"/>
 <path d="M62 96Q52 132 60 141M85 100Q72 115 87 140M38 135Q45 123 51 130M53 138Q67 120 74 136M91 141Q85 125 102 116Q118 109 120 128" stroke="#555362" stroke-width="1.8" fill="none"/>
 <path d="M43 140Q42 126 54 127Q65 129 62 141Z" fill="#f9dfb3"/><path d="M49 136L48 141M56 136L55 141" stroke="#ae835a"/>
 <path d="M49 70L73 80L100 68" stroke="#b34c30" stroke-width="7" fill="none"/>
 <g class="wbp-bell"><circle cx="72" cy="85" r="7.6" fill="#d59843" stroke="#965334"/><circle cx="72" cy="87" r="2.4" fill="#72482c"/><path d="M67 83Q68 80 72 80" stroke="#fae0a2" stroke-width="2" fill="none"/></g>
 <g class="wbp-cat-head">
 <path fill="#292939" stroke="#222532" stroke-width="2" d="M37 36Q34 27 36 4Q47 9 61 22Q75 19 86 24Q99 10 109 6Q114 19 112 40Q125 81 75 77Q26 79 37 36Z"/>
 <path fill="#bc7c74" d="M42 30L40 11L55 26ZM95 26L106 12L108 33Z"/>
 <path fill="#3e3e4e" d="M38 35L43 15L45 31L60 24Q85 18 105 38Q66 20 38 35M38 40Q41 65 70 76Q39 73 39 62Z"/>
 <g class="wbp-eyes"><path fill="#e9af52" d="M50 44Q62 39 63 50Q49 55 50 44ZM84 50Q85 39 98 44Q97 55 84 50Z"/>
 <g fill="#222433"><ellipse rx="2" ry="4" cx="57" cy="47"/><ellipse rx="2" ry="4" cx="90" cy="47"/></g>
 <g fill="#fff1c1"><circle cx="54" cy="45" r="1.6"/><circle cx="87" cy="45" r="1.6"/></g></g>
 <path d="M69 54q5-2 10 0l-5 4Z" fill="#e8b3a2"/>
 <path d="M74 57Q74 63 68 62M74 57Q74 63 80 62M53 57L19 51M51 60L17 62M52 63L27 71M96 56L128 50M96 59L131 62M95 62L120 70" fill="none" stroke="#998882" stroke-width="1.3"/>
 </g>
 </svg>`
}
export function sprig() {
  return `<svg class="wbp-sprig" viewBox="0 0 142 65" fill="none" stroke="#486344" stroke-width="1.2" aria-hidden="true">
 <path d="M0 61Q45 18 125 14M57 29Q98 28 124 52"/>
 <path fill="#7f9454" d="M26 42Q18 24 38 2Q46 22 26 42M50 30Q56 8 78 6Q68 27 50 30M91 19Q97-1 120 3Q108 17 91 19M118 14Q131 7 141 21Q125 24 118 14Z"/>
 <path fill="#a2ac6a" d="M40 35Q63 31 75 49Q52 50 40 35M17 50Q41 44 52 64Q32 63 17 50M81 34Q105 27 108 55Q94 50 81 34Z"/>
 <path d="M26 42L36 15M50 30L67 13M91 19L112 6M40 35L66 44M17 50L42 58M81 34L104 49"/>
 <g fill="#b56442" stroke="#92502e"><circle cx="76" cy="22" r="4"/><circle cx="86" cy="28" r="5"/><circle cx="97" cy="25" r="3"/></g>
 </svg>`
}

// The notebook uses the very same points and note indices as the telescope
// and the locket. Interrupted traces leave the rest of the sketch in pencil.
export function skyStudy(index: number, count: number) {
  const chart = charts[index]
  const traced = chart.points.slice(0, count)
  return `<svg class="wbp-observation" viewBox="0 0 149 100" aria-hidden="true">
   <g stroke="#3d5862" stroke-width="1.45" stroke-linecap="round" fill="none">
    <polyline points="${traced.join(' ')}"/>
    ${count === chart.points.length ? chart.joins.map(([a, b]) => `<path d="M${chart.points[a]}L${chart.points[b]}"/>`).join('') : ''}
   </g>
   ${chart.points.map(([x, y], i) => (i < count ? `<path transform="translate(${x} ${y})" d="M-6 0Q0-1 0-8Q1 0 6 0Q0 0 0 8Q-1 0-6 0Z" stroke="#77512e" stroke-width="1.1" fill="#e6ac4c"/>` : `<circle cx="${x}" cy="${y}" r="1.8" fill="#88867c"/>`)).join('')}
 </svg>`
}
export function music() {
  const x = [12, 44, 73, 102, 141, 180, 222, 270]
  return `<svg class="wbp-score" viewBox="0 0 296 59" aria-hidden="true" stroke="#253f40" stroke-linejoin="round" stroke-linecap="round">
  <g stroke-width=".64">${series(5, (i) => `<path d="M2 ${17 + 7 * i}l292 -.6"/>`)}</g>
  ${locketTune
    .map((n, i) => {
      // D major pentatonic scale, as voiced in music/score.
      const degree = [0, 1, 2, 4, 5][n % 5] + 7 * Math.floor(n / 5)
      const y = 48.5 - 3.5 * degree
      return `<g transform="translate(${x[i]} ${y})"><ellipse rx="4.9" ry="3.3" fill="${i === 7 ? '#faf1dc' : '#233f41'}" stroke-width="1.4" transform="rotate(-19)"/><path stroke-width="1.6" d="${n > 4 ? 'M-4.3 1v24' : 'M4.3-1v-24'}"/></g>`
    })
    .join('')}
  <path d="M48 16.5L77 6L77 10L48 20.5Z" fill="#253f40"/>
  <path d="M286 17v27m3-27v27" stroke-width="1.3"/>
 </svg>`
}

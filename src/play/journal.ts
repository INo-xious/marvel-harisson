import {takePage,turnPage,finishTurn,engraveJournal} from '../ui/turn'
import { find, focus, type PlayContext } from './context'
import { fishPlate, catPlate, sprig, skyStudy, music } from './plates'
import { species, seeds, charts, blends, type Progress, type Species, type Seed } from './model'

const folios = ['fish', 'path', 'stars', 'notes'] as const
type Folio = (typeof folios)[number]
const join = (words: string[]) => new Intl.ListFormat('en').format(words)

function catches(s: Progress, animated: boolean) {
  const hints = [
    'Try the middle pool at Lantern Bridge.',
    'Spots give it away. Cast left at the bridge, or into the middle of Hidden Lake.',
    'Watch the right pool at the bridge in daylight, or the shallows on the left at the lake.',
    s.stars
      ? 'After dark, cast into the silver wake on the right.'
      : 'Find the River Fish through the telescope. Then look in the water after dark.',
  ]
  return (
    '<ol>' +
    ([0, 1, 2, 3] as const)
      .map((id) => {
        const f = s.fish[id]
        const title = f
          ? species[id].name
          : ['A copper glint', 'In the shade', 'A flash of gold', 'A silver wake'][id]
        const lengths = f
          ? `<p class="wbp-measure">${f.caught} caught. Best ${f.best} cm.${f.last ? ' Last ' + f.last + ' cm.' : ''}</p>`
          : ''
        const drawing = fishPlate(id, !f)
        const plate =
          f && animated
            ? `<button type="button" class="wbp-inspect" data-inspect="${id}" title="Look closer" aria-label="Look closer at the ${title.toLowerCase()}">${drawing}<svg class="wbp-lens" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M13 13 21 22M6 9 Q6 6 9 6"/></svg></button>`
            : drawing
        return `<li>${plate}
      <div><h3>${title}</h3>${lengths}<p>${f ? species[id].note : hints[id]}</p></div>
    </li>`
      })
      .join('') +
    '</ol>'
  )
}

function pressing(animated: boolean, seed?: Seed) {
  if (!animated || seed === undefined) return ''
  const flower = seeds[seed].toLowerCase()
  return `<button type="button" class="wbp-inspect wbp-press" data-bloom="${seed}" title="Open the pressed flowers" aria-label="Look closer at the pressed ${flower}">
    <img alt="" width="310" height="288" src="/flowers/${flower}.webp">
    <svg class="wbp-lens" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M13 13 21 22M6 9 Q6 6 9 6"/></svg>
   </button>`
}

function pathway(s: Progress, animated: boolean, chosen?: Seed) {
  const page = chosen ?? ([0, 1, 2] as const).find((id) => s.blooms[id])
  const cat = [
    'A little black cat watches the water beside Lantern Bridge. Hold out a hand.',
    'Moth likes a scratch between the ears. Try sharing a copper dace or trout.',
    'Moth left a packet of moonflower seeds in the garden after a meal of fish.',
    'Moth knows my footsteps now. A white petal still clings to the collar.',
  ][s.trust]
  const gifts = s.fed === 1 ? 'One fish shared.' : s.fed ? s.fed + ' fish shared.' : ''
  const wheel = s.mill
    ? 'The wheel carries water to the garden. Even the far pot gets a drink.'
    : 'The mill channel is dry. Turn the brass pipes to carry water from left to right.'
  const ripe = s.plots.some((p) => p?.stage === 3)
  const growing = s.plots.filter(Boolean).length
  const flower = ripe
    ? 'An open flower is ready to pick.'
    : s.plots.some((p) => p?.seed === 2 && p.stage === 2)
      ? 'The moonflower bud needs its last drink by moonlight.'
      : growing
        ? s.mill
          ? 'The wheel will water the sprouts while I sit by the pots.'
          : 'Give each sprout two drinks.'
        : s.blooms.some(Boolean)
          ? 'I pressed a cutting between these pages. It still opens in the light.'
          : s.fed
            ? 'One last drink by moonlight will coax a moonflower open.'
            : 'The empty pots by the library are just the right size for marigolds.'
  const pressed = seeds.flatMap((name, i) => {
    const n = s.blooms[i]
    if (!n) return []
    const kind = name.toLowerCase()
    return n === 1 ? [(i === 1 ? 'an ' : 'a ') + kind] : [n + ' ' + kind + 's']
  })
  const basket = pressed.length
    ? 'Picked ' + join(pressed) + '.'
    : s.flowers
      ? s.flowers + ' flowers picked.'
      : ''
  const trail = !s.flowers
    ? 'Pick an open flower. The butterflies know a path into the woods.'
    : s.shrine
      ? 'A butterfly rests on the stone guardian. Its eyes are bright again.'
      : !s.mill
        ? 'Follow the butterflies to the forest shrine. The mill supplies water to its basin.'
        : [
            'Follow the butterflies to the three stones. Water comes first.',
            'The basin is full. Which stone shows what grows after rain?',
            'One last stone. Look for wings.',
          ][s.signs]
  return `
    <div class="wbp-moth-entry">${catPlate()}<p>${cat}</p>${gifts ? '<p class="wbp-measure">' + gifts + '</p>' : ''}</div>
    <div><h3>Water from the mill</h3><p>${wheel}</p></div>
    <div>${pressing(animated, page)}<h3>Library garden</h3><p>${flower}</p>${basket ? '<p class="wbp-measure">' + basket + '</p>' : ''}</div>
    <div><h3>Beyond the garden</h3><p>${trail}</p></div>`
}

function skyNotes(s: Progress) {
  const clues = [
    'A drawing in the cottage shows a shape with a forked tail. Look east through the telescope.',
    'A second shape drifts west of the River Fish. Follow the bend in its tail.',
    'Above the tea house, nine stars hang together. Two form a spout.',
  ]
  const notes = [
    'The whole brook caught the light. A moon koi rose to the right of the bridge.',
    'Six bright points and a long crooked tail. A kite without a string.',
    'The last star closed the lid. From here the steam looks like a wisp of cloud.',
  ]
  return `<p>The copper dome catches the last of the sun. From the eyepiece the valley disappears.</p>
   <ol>${charts
     .map((chart, i) => {
       const count = s.stars > i ? chart.points.length : s.stars === i ? s.trace : 0
       const done = count === chart.points.length
       return `<li>${skyStudy(i, count)}
       <div><h3>${done ? chart.name : ['Over the brook', 'West of the dome', 'By the pond'][i]}</h3>
        <p>${done ? notes[i] : clues[i]}</p>${!done && count ? '<p class="wbp-measure">' + count + ' of ' + chart.points.length + ' stars joined.</p>' : ''}
       </div></li>`
     })
     .join('')}</ol>`
}

function noteFor(seed: Seed) {
  return [
    'A marigold from the library sill. The petals smell of orange peel.',
    'Even under the brass leaves, the tips of the aster’s petals still curl.',
    'Even in daylight the edges of the moonflower look silver.',
  ][seed]
}

function keepsakes(s: Progress, animated: boolean, chosen?: Seed) {
  const page = chosen ?? ([2, 1, 0] as const).find((id) => s.blooms[id])
  const worn = s.brews ? blends.flatMap((name, i) => (s.brews & (1 << i) ? [name.toLowerCase()] : [])) : []
  const tasting = worn.length
    ? 'I tried ' +
      join(worn) +
      '. ' +
      [
        'Mint leaves a cool tingle.',
        'One jasmine petal stayed in the cup.',
        'The peach smells faintly of honey.',
      ][Math.floor(Math.log2(s.brews))]
    : s.tea
      ? 'The pot was still warm when I left.'
      : 'Three tins sit beside the pot. Lift a lid and wait for the little scoop.'
  const locket = s.tree
    ? 'A willow and a cottage are set into the back of the locket. Eight pins play a tune when I turn it over.'
    : s.shrine
      ? 'The tree door gave way to a spiral stair. Something glints among the leaves inside.'
      : 'The oldest tree has a door among its roots. The carving on it looks like the sleeping guardian at the forest shrine.'
  return `
 <div class="wbp-herb-entry">${sprig()}<h3>Tea by the pond</h3>
  <p>${tasting}</p>
 </div>
 <div><h3>${s.tree ? 'The butterfly locket' : 'A door in the bark'}</h3>
  <p>${locket}</p>${s.tree ? music() : ''}
 </div>
 <div>${pressing(animated, page)}<h3>${page !== undefined ? 'Pressed flowers' : 'A pale bud'}</h3>
   <p data-petal-note>${page !== undefined ? noteFor(page) : s.fed ? 'Moth left seeds for a flower that opens after dark. I’ll press the first one here.' : 'The village cat has a curious habit of trading fish for seeds.'}</p>
 </div>`
}

export function openJournal(
  ctx: PlayContext, mount: HTMLElement, back: () => void, nested: boolean,
  bookmark: { flower?: Seed; fresh?: boolean }, showCutting: boolean,
) {
  const s = ctx.records.state
  const layer = document.createElement('div')
  layer.className = 'wbp-journal-layer'
  const chapters = ['Fish of the brook', 'Along the path', 'Night sky', 'Keepsakes']
  const animated = !!ctx.views?.()
  const chosen = bookmark.flower !== undefined && s.blooms[bookmark.flower] ? bookmark.flower : undefined
  const recent = showCutting ? chosen : undefined
  const contents = [catches(s, animated), pathway(s, animated, chosen), skyNotes(s), keepsakes(s, animated, chosen)]
  const spread = ['Fish & garden', 'Stars & keepsakes']
  const index = ['Fish', 'Path', 'Stars', 'Notes']
  layer.innerHTML = `<div class="wbp-journal">
  <div class="wbp-bookbar"><span>Field journal</span>
    <button type="button" class="wbp-back">${nested ? 'Return' : 'Close'}</button>
  </div>
  <div class="wbp-binding" tabindex="0" role="region" aria-label="Journal pages">
    <div class="wbp-pages">${folios
      .map(
        (id, i) => `
      <section class="wbp-${i === 0 ? 'left' : i === 1 ? 'right' : id} wbp-${i % 2 ? 'recto' : 'verso'}" data-folio="${id}" aria-labelledby="wbp-title-${id}">
       <h2 id="wbp-title-${id}">${chapters[i]}</h2>
       ${contents[i]}
       <span aria-hidden="true" class="wbp-folio">${i + 1}</span>
      </section>`,
      )
      .join('')}
    </div>
  </div>
  <div class="wbp-bookfoot">
   <div role="group" aria-label="Journal sections" class="wbp-index">
    ${folios.map((id, i) => `<button type="button" data-page="${id}"><span>${index[i]}</span>${i % 2 ? '' : '<span>' + spread[i / 2] + '</span>'}</button>`).join('')}
   </div>
   ${ctx.records.saved ? '' : '<span role="status">Saving is unavailable. Discoveries last until this page closes.</span>'}
  </div>
 </div>`
  mount.append(layer)
  if(!ctx.reduced())engraveJournal(layer)
  const closer = find(layer, '.wbp-back')
  const binding = find<HTMLElement>(layer, '.wbp-binding')
  const controls = layer.querySelectorAll<HTMLButtonElement>('[data-page]')
  const pages = layer.querySelectorAll<HTMLElement>('[data-folio]')
  const portrait = matchMedia('(max-width: 780px)')
  const book = find<HTMLElement>(layer, '.wbp-journal')
  let looking: ReturnType<typeof import('./study').openStudy> | undefined
  let request = 0
  let opening: HTMLButtonElement | undefined
  // Update both illustrations in place. Restoring the original element
  // matters if the reader used Tab or scrolled to the end of the notes.
  function mark(page: Seed) {
    bookmark.flower = page
    bookmark.fresh = false
    const name = seeds[page].toLowerCase()
    for (const stamp of layer.querySelectorAll<HTMLButtonElement>('[data-bloom]')) {
      if (stamp.dataset.bloom === String(page)) continue
      stamp.dataset.bloom = String(page)
      stamp.setAttribute('aria-label', 'Look closer at the pressed ' + name)
      const print = stamp.querySelector('img')!
      print.src = '/flowers/' + name + '.webp'
      // A fast second turn can replace the image before decode completes.
      void print.decode().catch(() => {})
    }
    find<HTMLElement>(layer, '[data-petal-note]').textContent = noteFor(page)
  }
  function cancel() {
    request++
    opening?.removeAttribute('aria-busy')
    opening = undefined
  }
  for (const button of layer.querySelectorAll<HTMLButtonElement>('.wbp-inspect')) {
    button.onclick = async () => {
      const id = Number(button.dataset.inspect) as Species
      const record = s.fish[id]
      const seed = Number(button.dataset.bloom) as Seed
      const views = ctx.views?.()
      if ((!record && !s.blooms[seed]) || !views || looking) return
      cancel()
      opening = button
      const tick = request
      button.setAttribute('aria-busy', 'true')
      try {
        current = button.closest<HTMLElement>('[data-folio]')!.dataset.folio as Folio
        const scroll = binding.scrollTop
        const done = () => {
          looking = undefined
          binding.scrollTop = scroll
          focus(button)
          // Preserve the original line unless a change of orientation
          // would put the selected illustration outside the binding.
          const frame = binding.getBoundingClientRect(),
            row = button.getBoundingClientRect()
          if (row.top < frame.top) binding.scrollTop += row.top - frame.top - 5
          else if (row.bottom > frame.bottom) binding.scrollTop += row.bottom - frame.bottom + 5
          ctx.sound('turn')
        }
        if (record) {
          const { openStudy } = await import('./study')
          if (tick !== request || !layer.isConnected || ctx.signal.aborted) return
          looking = openStudy(views, layer, book, id, record.best, done)
        } else {
          const { openPress } = await import('./press')
          if (tick !== request || !layer.isConnected || ctx.signal.aborted) return
          looking = openPress(views, layer, book, seed, s.blooms, done, mark, ctx.reduced)
        }
        ctx.sound('turn')
      } catch {
        if (tick !== request) return
        const note = layer.querySelector('.wbp-bookfoot')!
        if (!note.querySelector('[data-unavailable]'))
          note.insertAdjacentHTML(
            'beforeend',
            '<span role="status" data-unavailable>The close view could not load. Reload the site to try again.</span>',
          )
        focus(button)
      } finally {
        if (tick === request) cancel()
      }
    }
  }
  let current: Folio = 'fish'
  function read(page: Folio, announce = true) {
    cancel()
    const selected = folios.indexOf(page)
    const spread = portrait.matches ? 1 : 2
    const first = selected - (selected % spread)
    const prior = Math.floor(folios.indexOf(current) / spread) * spread
    const turn = announce && first !== prior && !ctx.reduced()
      ? takePage(layer, binding, first < prior, spread === 2) : undefined
    current = page
    const active = document.activeElement
    for (const [i, p] of pages.entries()) p.hidden = i < first || i >= first + spread
    for (const [i, b] of controls.entries()) {
      b.hidden = spread === 2 && i % 2 === 1
      b.setAttribute('aria-pressed', String(i === first))
    }
    // Rotation can hide the focused single-page tab or half of a spread.
    if (active instanceof HTMLElement && book.contains(active) && active.closest('[hidden]'))
      focus(controls[first])
    if (!announce) return
    binding.scrollTop = 0
    if(turn)turnPage(layer,turn,binding)
    if(first!==prior)ctx.sound('turn')
  }
  for (const [i, b] of controls.entries()) b.onclick = () => {
    // WebKit leaves a tapped button unfocused. Keep the arrow keys in the book.
    focus(b)
    read(folios[i])
  }
  layer.onkeydown = (e) => {
    // Enter may still be down when a lens hands focus to its return button.
    if (e.repeat && e.key === 'Enter' && e.target instanceof HTMLButtonElement) {
      e.preventDefault()
      return
    }
    if (looking) return
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const choices = Array.from(controls).filter((b) => !b.hidden)
    const index = choices.findIndex((b) => b.getAttribute('aria-pressed') === 'true')
    const next = choices[index + (e.key === 'ArrowRight' ? 1 : -1)]
    if (!next) return
    e.preventDefault()
    next.click()
    if (e.target instanceof HTMLButtonElement && (e.target.dataset.page || e.target.closest('[hidden]')))
      focus(next)
  }
  const resize = () => read(current, false)
  portrait.addEventListener('change', resize)
  const detach = () => {
    finishTurn(layer)
    cancel()
    looking?.dispose()
    looking = undefined
    portrait.removeEventListener('change', resize)
    ctx.signal.removeEventListener('abort', detach)
  }
  ctx.signal.addEventListener('abort', detach, { once: true })
  closer.onclick = back
  read(recent === undefined ? 'fish' : 'path', false)
  focus(closer)
  if (recent !== undefined) {
    const cutting = layer.querySelector<HTMLElement>('[data-folio=path] [data-bloom]')
    if (cutting) {
      if (cutting.getBoundingClientRect().bottom > binding.getBoundingClientRect().bottom - 10)
        cutting.scrollIntoView({ block: 'center' })
      if (document.documentElement.dataset.input === 'keyboard') focus(cutting)
    }
  }
  return {
    element: layer,
    detach,
    escape() {
      if (looking) {
        looking.escape()
        return true
      }
      if (opening) {
        cancel()
        return true
      }
      return false
    },
  }
}

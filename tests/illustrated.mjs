// The sheet, its printed picture and the 3D pop-up must point to the same
// study, on a fresh arrival and after a history or language change.
import { chromium, webkit } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { shelf } from '../src/folio/drawings.ts'

const base = (process.env.WILLOW_URL || 'http://127.0.0.1:4173').replace(/\/$/, '')
const wk = process.argv.includes('--webkit'),
  engine = wk ? 'webkit' : 'chrome'
const browser = await (wk ? webkit.launch() : chromium.launch({ channel: 'chrome' }))
const reports = [],
  errors = []
const folder = '.cache/illustrated/' + new URL(base).hostname + '-' + engine
await mkdir(folder, { recursive: true })
const models = ['Paper parcel', 'Knight b5 to c7', 'Paper sailboat', 'Brass loupe', 'Order history']
const names = ['parcel', 'fork', 'brook', 'rows', 'market']
const layouts = [
  [1440, 900],
  [390, 844],
  [320, 568],
  [844, 390],
]
async function readable(p) {
  await p.evaluate(() => document.fonts.ready)
  const bad = await p.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        '.folio,.folio-reading,.folio-pages,.folio article,.folio-study,.folio-index,.folio-steps button,.folio-views,.folio-spine,.folio-cut',
      ),
    )
      .filter((n) => n.scrollWidth > n.clientWidth + 1)
      .map((n) => [n.className, n.clientWidth, n.scrollWidth]),
  )
  assert.deepEqual(bad, [], p.url() + ' ' + JSON.stringify(bad))
}
async function check(width, height) {
  const touch = width < 900,
    still = width === 320 || width === 844
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: still ? 'reduce' : 'no-preference',
  })
  p.setDefaultTimeout(20000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 110))
  })
  const report = { width, height, touch, still, panels: 0, models: [], captions: [], chapters: [] }
  const save = async (name) => {
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await p.screenshot({ path: folder + '/' + width + '-' + name + '.jpg', quality: 94 })
  }
  // Screenshots include the full shelf and chapter margins, even beyond the
  // browser's lazy-load distance. The reader suite also tests lazy loading.
  const decode = (locator) =>
    locator.evaluateAll((images) =>
      Promise.all(
        images.map((image) => {
          image.loading = 'eager'
          return image.decode()
        }),
      ),
    )
  const hit = async (target) => {
    const node = typeof target === 'string' ? p.locator(target) : target
    await (touch ? node.tap() : node.click())
  }
  const wait = async (id) => {
    await p.locator('.folio[data-live][data-paper][data-page="' + id + '"]').waitFor()
    await p.waitForFunction(() => {
      const s = brook.binding.shot
      return s && s.f >= s.until && !s.leaf?.moving
    })
    await readable(p)
  }
  const language = async (lang) => {
    await hit('.folio-language')
    await p.locator('.folio[lang="' + lang + '"]').waitFor()
  }
  const chapter = async (id) => {
    await hit('.folio-toggle')
    await hit('.folio-spine nav a[href="#' + id + '"]')
    await wait(id)
  }
  try {
    await p.goto(base + '/?review#projects')
    await wait('projects')
    const list = p.locator('[data-project]')
    assert.deepEqual(await list.evaluateAll((as) => as.map((a) => a.dataset.project)), shelf)
    await decode(list.locator('img'))
    await save('shelf')
    const initial = await p.evaluate(() => [brook.travel.current, brook.travel.room, brook.player.state])
    for (const [n, slug] of shelf.entries()) {
      const item = list.nth(n),
        name = names[n]
      if (touch) await item.focus()
      else await item.hover()
      await p.waitForFunction((model) => !!brook.world.scene.getObjectByName(model), models[n])
      await wait('projects')
      assert.equal(await p.locator('[data-previewed]').getAttribute('data-project'), slug)
      report.models.push(models[n])
      if (width === 1440) await save('book-' + name)
      await hit(item)
      await wait('projects/' + slug)
      await p.locator('[data-frame="0"] img').evaluate((i) => i.decode())
      await save(name + '-top')
      for (const lang of ['en', 'ja']) {
        if (lang === 'ja') await language('ja')
        const buttons = p.locator('.folio-steps button')
        assert.equal(await buttons.count(), 3)
        if (lang === 'ja') assert.equal(await p.locator('[data-frame]:visible').getAttribute('data-frame'), '2')
        for (let i = 0; i < 3; i++) {
          const button = buttons.nth(i)
          if (touch || !i) await hit(button)
          else await buttons.nth(i - 1).press('ArrowRight')
          const panel = p.locator('[data-frame]:visible')
          assert.equal(await panel.getAttribute('data-frame'), String(i))
          assert.equal(await button.getAttribute('aria-pressed'), 'true')
          assert.equal(await panel.locator('img').getAttribute('src'), '/folio/plates/' + name + '-' + i + '.svg')
          await panel.locator('img').evaluate((im) => im.decode())
          assert((await panel.locator('img').getAttribute('alt')).length >= 8)
          const caption = (await panel.innerText()).trim()
          assert(caption.length >= 15)
          report.captions.push(caption)
          report.panels++
          await wait('projects/' + slug)
          if (n === 1) {
            const pose = await p.evaluate(() => {
              const get = (id) => brook.world.scene.getObjectByName(id)
              const knight = get('Knight b5 to c7')
              return [knight.position.x, knight.position.z, get('King e8').position.x, get('Rook a8').visible]
            })
            assert.deepEqual(
              pose,
              [
                [-85, -17, 17, true],
                [-51, -85, 17, true],
                [-119, -119, -17, false],
              ][i],
            )
          }
          if (lang === 'en' || i === 1) {
            await p.locator('.folio-study').evaluate((el) => el.scrollIntoView({ block: 'center' }))
            await save(name + '-' + i + '-' + lang)
          }
        }
      }
      await language('en')
      await p.goBack()
      await wait('projects')
      assert.equal(await p.locator('[data-previewed]').getAttribute('data-project'), slug)
      assert.deepEqual(
        await p.evaluate(() => [brook.travel.current, brook.travel.room, brook.player.state]),
        initial,
      )
    }
    for (const id of ['about', 'timeline', 'lab', 'awards', 'resume', 'contributions', 'contact']) {
      await chapter(id)
      for (const lang of ['en', 'ja']) {
        if (lang === 'ja') await language(lang)
        await readable(p)
        await decode(p.locator('article img'))
        if (id === 'awards' || id === 'resume') {
          const links = await p.locator('.folio-badges a').evaluateAll((nodes) => nodes.map((n) => n.href))
          assert.equal(new Set(links).size, 6)
          assert(links.every((l) => l.startsWith('https://www.credly.com/badges/')))
          assert.match(
            await p.locator('.folio article').innerText(),
            lang === 'ja' ? /西園寺奨学金/ : /Saionji Memorial Scholarship/,
          )
        }
        await save(id + '-' + lang)
        report.chapters.push(id + '-' + lang)
      }
      await language('en')
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS',
      engine,
      width,
      report.models.length,
      'pop-ups,',
      report.panels,
      'panels,',
      report.chapters.length,
      'chapters, stable pose',
    )
    reports.push(report)
  } catch (e) {
    await save('error')
    console.log(p.url(), errors)
    throw e
  } finally {
    await p.close()
  }
}
try {
  const widths = process.argv.slice(2).map(Number).filter(Boolean)
  for (const [w, h] of layouts) if (!widths.length || widths.includes(w)) await check(w, h)
  assert(reports.length)
  await writeFile(
    folder + '/result.json',
    JSON.stringify({ engine, browser: browser.version(), reports, errors }, null, 2) + '\n',
  )
} finally {
  await browser.close()
}

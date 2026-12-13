// Build the real library fixture as a static Vite page. The test browser sees
// a website origin (no loopback exception or native endpoint). Playwright
// answers requests with these local build files. Nothing leaves this machine.
import { chromium, webkit } from '@playwright/test'
import { build } from 'vite'
import { basename, dirname, resolve, extname, sep, join } from 'node:path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import AxeBuilder from '@axe-core/playwright'
import { Chess } from 'chess.js'

const wk = process.argv.includes('--webkit')
const engine = wk ? 'webkit' : 'chrome'
const site = process.env.WILLOW_PUBLIC_DIR || (process.argv.includes('--site') ? 'dist' : '')
const out = resolve('.cache/chess-lab/' + (site ? 'site-' : '') + engine)
const dist = site ? resolve(site) : resolve(out, 'dist')
const gallery = process.argv.includes('--gallery')
mkdirSync(out, { recursive: true })
const pageName = site ? '?review#chess' : 'tests/chess/table.html'
const root = 'https://library.test/'
if (!site && !process.argv.includes('--reuse')) {
  await build({
    configFile: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'standalone-library',
        transformIndexHtml(html) {
          // This isolated room does not run the full village loading sequence.
          return html.replace('<main id="world">', '<main id="world" data-status="ready">')
        },
      },
    ],
    build: { outDir: dist, emptyOutDir: true, rolldownOptions: { input: pageName } },
  })
}
const exe = webkit.executablePath(),
  local = join('.cache/browser-engines', basename(dirname(exe)), basename(exe))
const b = wk
  ? await webkit.launch({ executablePath: existsSync(local) ? local : exe })
  : await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const problems = JSON.parse(readFileSync('src/chess/gazette.json', 'utf8'))
const errors = []
const data = { browser: b.version(), runs: [] }
const types = {
  '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
}
function inspect() {
  const misses = []
  for (const el of document.querySelectorAll('.wbc-layout button,.wbc [role=gridcell]')) {
    if (el.closest('[hidden],[inert]') || el.disabled) continue
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    if (
      !el.contains(top) ||
      r.top < -0.5 ||
      r.left < -0.5 ||
      r.right > innerWidth + 0.5 ||
      r.bottom > innerHeight + 0.5
    )
      misses.push([
        el.dataset.ch ?? el.dataset.square,
        top?.dataset.ch ?? top?.className,
        Math.round(r.x),
        Math.round(r.y),
      ])
  }
  return misses
}
async function visit(width, height, mobile, label) {
  const context = await b.newContext({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: label === 'small' ? 'reduce' : 'no-preference',
  })
  const requests = []
  const p = await context.newPage()
  const run = { label, width, height, tests: [] }
  data.runs.push(run)
  const log = (name) => {
    console.log('PASS', engine, label, name)
    run.tests.push(name)
  }
  let fail = false,
    release
  await context.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== new URL(root).origin) return route.abort()
    const path = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html'
    requests.push(path)
    const file = resolve(dist, path)
    if (!file.startsWith(dist + sep) || !existsSync(file)) {
      errors.push('Missing ' + path)
      return route.fulfill({ status: 404 })
    }
    if (fail && path.endsWith('.bin'))
      return route.fulfill({ contentType: types['.bin'], body: 'interrupted' })
    if (label === 'interrupt' && path.endsWith('.bin') && !release) {
      await new Promise((done) => {
        release = done
      })
      return route.fulfill({ path: file, contentType: types['.bin'] }).catch(() => {})
    }
    return route.fulfill({ path: file, contentType: types[extname(file)] })
  })
  p.setDefaultTimeout(12500)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 190))
  })
  const wait = (ms) => p.waitForTimeout(ms)
  const tap = (s) => (mobile ? p.tap(s) : p.click(s))
  const act = (name) => tap('[data-ch="' + name + '"]')
  const step = (spot) => tap('[data-square="' + spot + '"]')
  const move = async (turn) => {
    await step(turn.slice(0, 2))
    await step(turn.slice(2, 4))
    if (turn[4]) await tap('[data-type="' + turn[4] + '"]')
  }
  const shot = async (name, ms = 100) => {
    await wait(ms)
    await p.screenshot({ path: resolve(out, label + '-' + name + '.jpg'), quality: 92 })
  }
  const saved = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('willow.brook.chess.1') || 'null'))
  const after = (n) =>
    p.waitForFunction(
      (n) => JSON.parse(localStorage.getItem('willow.brook.chess.1') || '{}').moves?.length === n,
      n,
    )
  const key = (k) => p.keyboard.press(k)
  const escaped = () => key('Escape')
  const clear = async (where) => {
    const misses = await p.evaluate(inspect)
    if (misses.length) console.log('Check', where, JSON.stringify(misses.slice(0, 4)))
    assert.deepEqual(misses, [], where)
  }
  const audit = async (where) => {
    if (wk || gallery || label !== 'desktop') return
    const a = await new AxeBuilder({ page: p }).include('.wbc').analyze()
    assert.deepEqual(
      a.violations.map((v) => [v.id, v.nodes[0].failureSummary]),
      [],
      where,
    )
  }
  try {
    await p.goto(root + pageName)
    await p.waitForSelector('[data-square=e2]')
    await p.waitForSelector('#landscape')
    await p.evaluate(() => document.fonts.ready)
    await wait(235)
    assert(
      !requests.some((s) => s.endsWith('.bin') || s.endsWith('.wasm') || s.includes('__willow')),
    )
    await clear('opening')
    const boardWidth = () =>
      p.locator('.wbc-grid').evaluate((grid) => grid.getBoundingClientRect().width)
    const startWidth = await boardWidth()
    await shot('opening')
    log('No model, engine or API until a browser move')
    if (label === 'interrupt') {
      const loading = context.waitForEvent('request', (r) => r.url().endsWith('.bin'))
      await move('e2e4')
      await loading
      await act('options')
      release()
      await wait(820)
      assert.deepEqual((await saved()).moves, ['e2e4'])
      if (!wk) assert.equal(p.workers().filter((w) => w.url().includes('engine.worker')).length, 0)
      await p.selectOption('[name=opponent]', 'both')
      await act('dismiss')
      await move('c7c5')
      const game = await saved()
      assert.deepEqual(game.moves, ['e2e4', 'c7c5'])
      await p.evaluate((game) => {
        localStorage.setItem(
          'willow.brook.chess.pages.1',
          JSON.stringify([
            { stamp: 1, game: { ...game, moves: ['e2e6'] } },
            { stamp: 1, game: { ...game, moves: ['<option>'] } },
          ]),
        )
      }, game)
      await act('options')
      await act('record')
      assert.equal(await p.locator('[name=sheet] option').count(), 2)
      await p.selectOption('[name=sheet]', '0')
      assert.match(await p.innerText('.wbc-running'), /damaged/)
      assert.deepEqual(await saved(), game)
      log('Interrupted model fetch, two-player handoff and damaged archive')
      if (!site) {
        await p.evaluate(() =>
          Object.defineProperty(window, 'localStorage', {
            get() {
              throw Error('Denied')
            },
          }),
        )
        await act('keep')
        assert.match(await p.innerText('.wbc-note[role=status]'), /this visit/)
        await escaped()
        await move('g1f3')
        await p.evaluate(() => {
          wbc.close()
          wbc.mount()
        })
        assert.equal(await p.getAttribute('[data-square=f3]', 'data-piece'), 'wn')
        await act('options')
        await act('record')
        await p.selectOption('[name=sheet]', '0')
        assert.equal(await p.innerText('[data-ply="2"]'), 'c5')
        assert.equal(await p.locator('[data-ply="3"]').count(), 0)
        log('Denied storage keeps the game and independent archive this visit')
      }
      return
    }
    await act('daily')
    await shot('gazette')
    await audit('newspaper')
    await act('solve')
    await shot('puzzle', 550)
    await clear('puzzle')
    await audit('puzzle board')
    const issue = await p.evaluate(() => {
      const d = new Date()
      return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) % 366
    })
    const [fen, line] = problems[issue].split('|')
    const puzzle = new Chess(fen)
    const turns = line.split(' ')
    const wrong = puzzle
      .moves({ verbose: true })
      .find((m) => m.lan !== turns[0] && m.lan.length === 4)
    if (wrong) {
      await move(wrong.lan)
      assert.match(await p.innerText('.wbc-status p'), /escape/)
    }
    await act('action')
    assert.equal(await p.getAttribute('[aria-selected=true]', 'data-square'), turns[0].slice(0, 2))
    await step(turns[0].slice(2, 4))
    if (turns[0][4]) await tap('[data-type="' + turns[0][4] + '"]')
    if (turns[1]) {
      await p.waitForSelector('.wbc-grid[aria-readonly=false]')
      await wait(365)
      await move(turns[2])
    }
    assert.equal(await p.innerText('.wbc-status h2'), 'Checkmate!')
    assert.equal(await saved(), null)
    if (site)
      assert.equal(
        await p.evaluate(
          () =>
            JSON.parse(localStorage.getItem('willow.brook.satchel.1.brass-knight') || '{}').label,
        ),
        'Brass knight',
      )
    await act('close')
    await wait(540)
    assert.equal(await p.getAttribute('[data-square=e2]', 'data-piece'), 'wp')
    log('Daily checkmate, retry, hint and safe return')
    if (label === 'fallback') fail = true
    if (mobile) await move('e2e4')
    else {
      await p.focus('[data-square=e2]')
      for (const code of ['Enter', 'ArrowUp', 'ArrowUp', 'Space']) await key(code)
    }
    if (fail) {
      await p.waitForSelector('.wbc-grid[aria-readonly=false]')
      assert.equal((await saved()).player, 'both')
      fail = false
      await act('options')
      await act('online')
      await act('dismiss')
    }
    await after(2)
    const game = await saved()
    const proof = new Chess()
    proof.move('e4')
    proof.move(game.moves[1])
    assert.equal(game.moves[1], 'e7e6')
    assert(!requests.some((f) => f.includes('__willow')))
    assert(requests.some((f) => f.endsWith('.wasm')))
    assert(requests.some((f) => f.endsWith('.bin')))
    if (label === 'fallback') {
      log('Broken model, preserved move, successful retry')
      return
    }
    await shot('reply', 435)
    await act('options')
    await shot('menu')
    await audit('menu')
    await act('record')
    await shot('scorebook')
    await audit('scorebook')
    await act('keep')
    await shot('saved')
    assert.equal(await p.locator('[name=sheet] option').count(), 2)
    await tap('[data-ch=rewind][data-ply="1"]')
    assert.equal(await p.getAttribute('[data-square=e6]', 'data-piece'), '')
    await act('later')
    await wait(400)
    assert.equal(await p.getAttribute('[data-square=e6]', 'data-piece'), 'bp')
    await act('action')
    await p.waitForSelector('[data-line="1"]')
    await shot('analysis')
    await clear('study')
    await audit('study')
    const ghost = () =>
      p.evaluate(
        () =>
          (window.wbc?.scene ?? window.brook?.world.scene)
            .getObjectByName('Playable chess set')
            .children.find((o) => o.name.startsWith('Marvelous considers'))?.name,
      )
    const previous = await ghost()
    await tap('[data-line="1"]')
    assert.notEqual(await ghost(), previous)
    assert.match(await ghost(), /Marvelous considers/)
    await shot('variation')
    if (label === 'desktop' && !site) {
      const buffers = () => p.evaluate(() => wbc.renderer.info.memory.geometries)
      const before = await buffers()
      for (let i = 0; i < 10; i++) await tap('[data-line="' + (i % 3) + '"]')
      await wait(160)
      assert.equal(await buffers(), before, 'Ghost previews should release old geometry')
      log('Stable GPU geometry count while comparing alternatives')
    }
    if (gallery) {
      for (const [width, height] of [
        [844, 390],
        [568, 320],
        [900, 900],
        [768, 1024],
        [320, 568],
        [1024, 768],
        [693, 574],
        [600, 670],
        [480, 650],
        [620, 768],
        [721, 540],
        [601, 462],
      ]) {
        await p.setViewportSize({ width, height })
        await shot('study-' + width, 440)
        await clear('study ' + width)
      }
      await p.setViewportSize({ width, height })
      await wait(425)
    }
    await act('try')
    await p.waitForSelector('[data-line="1"]')
    await wait(440)
    const trial = await p.innerText('.wbc-steps span')
    await act('later')
    assert.notEqual(await p.innerText('.wbc-steps span'), trial)
    await act('earlier')
    assert.equal(await p.innerText('.wbc-steps span'), trial)
    assert.deepEqual(await saved(), game)
    await escaped()
    assert.deepEqual(await saved(), game)
    assert(!(await ghost()))
    log('Marvelous reply, archive, replay, three real analysis moves, new line and return')
    await act('options')
    await act('watch')
    if (label === 'small') {
      assert.equal(await p.innerText('[data-ch=ideas]'), 'Show ideas')
      await act('ideas')
    }
    await p.waitForFunction(() =>
      document.querySelector('.wbc-status p')?.innerText.includes('considers'),
    )
    assert.match(await ghost(), /Marvelous considers/)
    await shot('idea', 20)
    await act('ideas')
    assert(!(await ghost()))
    await p.waitForFunction(() =>
      document.querySelector('.wbc-status p')?.innerText.includes('White played'),
    )
    await act('action')
    const first = await p.innerText('.wbc-status p')
    await wait(1600)
    assert.equal(await p.innerText('.wbc-status p'), first)
    await act('second')
    await p.waitForFunction(() =>
      document.querySelector('.wbc-status p')?.innerText.includes('Black played'),
    )
    await shot('watch', 415)
    await clear('watch')
    assert(Math.abs(startWidth - (await boardWidth())) < 2, 'Leaving study should restore the lens')
    await act('close')
    assert.deepEqual(await saved(), game)
    await act('options')
    await act('new')
    await act('reset')
    assert.deepEqual((await saved()).moves, [])
    await p.reload()
    await p.waitForSelector('[data-square=e2]')
    await act('daily')
    assert.match(await p.innerText('.wbc-dialog'), /solved this edition/)
    await escaped()
    await act('options')
    await act('record')
    await p.selectOption('[name=sheet]', '0')
    assert.equal(await p.innerText('[data-ply="2"]'), 'e6')
    await tap('[data-ply="2"]')
    await act('second')
    await act('commit')
    assert.deepEqual((await saved()).moves, game.moves)
    await act('close')
    assert.equal(await p.locator('.wbc').count(), 0)
    log('Self-play, pause, one step, reload, restore archive and close')
  } catch (error) {
    await shot('failure').catch(() => {})
    console.error(
      'STATUS',
      await p
        .locator('body')
        .innerText()
        .catch(() => ''),
      'ERRORS',
      errors.slice(-2),
    )
    throw error
  } finally {
    release?.()
    await context.close()
  }
}
try {
  if (process.argv.includes('--interrupt')) await visit(1024, 768, false, 'interrupt')
  else if (gallery) await visit(1440, 900, false, 'gallery')
  else {
    await visit(1440, 900, false, 'desktop')
    await visit(390, 844, true, 'phone')
    await visit(320, 568, true, 'small')
    await visit(1024, 768, false, 'fallback')
    await visit(1024, 768, false, 'interrupt')
  }
  assert.deepEqual(errors, [])
} finally {
  writeFileSync(resolve(out, 'report.json'), JSON.stringify({ ...data, errors }, null, 2))
  await b.close()
}

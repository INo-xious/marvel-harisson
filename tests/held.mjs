// A change of fingers, input method or destination shouldn't leave one
// gesture in charge of two different things.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join, basename, dirname } from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { evidence } from './output.mjs'

const wk = process.argv.includes('--webkit')
const exe = webkit.executablePath()
const local = join('.cache/browser-engines', basename(dirname(exe)), basename(exe))
const browser = wk
  ? await webkit.launch({ executablePath: existsSync(local) ? local : exe })
  : await chromium.launch({ channel: 'chrome' })
const site = (process.env.WILLOW_URL || 'http://127.0.0.1:4173').replace(/\/$/, '')
const engine = wk ? 'webkit' : 'chrome'
const report = { engine, version: browser.version(), checks: [], errors: [] }
const check = (condition, task) => {
  report.checks.push({ task, pass: !!condition })
  console.log(condition ? 'PASS' : 'FAIL', task)
}
const paint = (p) =>
  p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))
const portrait = { width: 390, height: 844 }
const wide = { width: 1366, height: 768 }
async function visit(viewport, touch = false) {
  const p = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch })
  p.setDefaultTimeout(7200)
  p.on('pageerror', (e) => report.errors.push(e.message))
  await p.addInitScript(() =>
    localStorage.setItem(
      'willow.brook.play.2',
      JSON.stringify({ fish: { 0: { caught: 1, best: 17, last: 17 } } }),
    ),
  )
  await p.goto(site + '/?place=library&review')
  await p.waitForFunction(() => window.brook?.world.structures.outside.size === 8 && !brook.travel.motion)
  return p
}
async function multiple() {
  const p = await visit(portrait, true),
    c = await p.context().newCDPSession(p)
  const touch = async (type, ...points) => {
    await c.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints: points })
    await paint(p)
  }
  const A = { id: 1, x: 188, y: 370 },
    B = { id: 2, x: 310, y: 441 },
    moved = { ...A, x: 141 }
  const side = () => p.evaluate(() => brook.travel.current.target[0] - brook.travel.current.eye[0])
  const thumb = () => p.evaluate(() => brook.travel.thumb)
  const b = await p.locator('#walkpad').boundingBox()
  const stick = { id: 3, x: Math.floor(b.x + b.width / 2), y: Math.floor(b.y + b.height / 2) - 28 }
  const edge = { id: 4, x: Math.floor(b.x + 13), y: Math.floor(b.y + b.height / 2) }
  await touch('Start', A)
  await touch('Move', moved)
  const target = await side()
  await touch('Start', moved, B)
  await touch('End', B)
  await touch('Move', { ...A, x: 224 })
  await touch('End')
  check(Math.abs((await side()) - target) > 0.045, 'Look around after a second finger taps the same surface')
  await touch('Start', stick)
  const initial = await thumb()
  await touch('Start', stick, edge)
  await touch('End', edge)
  check(initial[1] < -0.65 && (await thumb())[1] === initial[1], 'Walk after a second finger taps the pad')
  const before = await side()
  await touch('Start', stick, A)
  await touch('Move', stick, { ...A, x: 58 })
  await touch('End', { ...A, x: 58 })
  check(
    Math.abs((await side()) - before) > 0.045 && (await thumb())[1] < -0.65,
    'Turn while walking with the other thumb',
  )
  await touch('Cancel')
  check(
    (await thumb()).every((n) => n === 0),
    'Release on cancellation',
  )
  await touch('Start', stick)
  await p.keyboard.press('f')
  await touch('Move', { ...stick, x: stick.x - 22 })
  await touch('End')
  check(
    await p.evaluate(() => brook.travel.mode === 'tour' && brook.travel.thumb.every((n) => n === 0)),
    'Leave a captured pad on return to the tour',
  )
  await p.close()
}
async function travel() {
  const p = await visit(wide)
  const k = p.keyboard
  await p.mouse.move(650, 595)
  await p.mouse.down()
  await p.mouse.move(658, 589)
  await k.press('f')
  await p.mouse.move(684, 128)
  await p.mouse.up()
  check(
    await p.evaluate(() => brook.travel.mode === 'tour' && brook.travel.goal === 0),
    'An old drag cannot scroll a new tour',
  )
  for (const key of ['f', 'Escape']) {
    await k.down('w')
    await k.press(key)
    await k.down('w')
    check(
      await p.evaluate(() => brook.travel.mode === 'tour' && !brook.travel.keys.size),
      'Held W through ' + key,
    )
    await k.up('w')
  }
  await k.down('w')
  check(
    await p.evaluate(() => brook.travel.mode === 'walk' && brook.travel.keys.has('KeyW')),
    'Fresh W walks again',
  )
  await k.up('w')
  await p.close()
}
async function journal() {
  const p = await visit(portrait)
  const k = p.keyboard
  await k.press('j')
  await p.focus('[data-page=path]')
  await k.press('Enter')
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForSelector('[data-page=path]', { state: 'hidden' })
  await paint(p)
  check(
    await p.evaluate(() => document.activeElement.dataset.page === 'fish'),
    'Move focus with a chapter after rotation',
  )
  await k.press('ArrowRight')
  check(
    await p.evaluate(() => document.activeElement.dataset.page === 'stars'),
    'Turn a spread after rotation',
  )
  await p.setViewportSize({ width: 1024, height: 768 })
  await p.click('[data-page=fish]')
  await p.focus('[data-inspect="0"]')
  await k.down('Enter')
  await p.waitForSelector('[data-to-book]')
  await k.down('Enter')
  await k.up('Enter')
  const lens = await p.locator('[data-fin]').isVisible()
  check(lens, 'A single held Enter opens one close view')
  if (!lens) await p.click('[data-inspect="0"]')
  const angle = () => p.evaluate(() => brook.world.views.study.yaw)
  const initial = await angle()
  await p.click('[data-starboard]')
  const a = await angle()
  await k.press('ArrowRight')
  check(a > initial + 0.5 && (await angle()) > a + 0.5, 'Arrow key after pressing the fish control')
  await p.click('[data-fin]')
  await k.press('ArrowLeft')
  check((await angle()) < -0.5, 'Arrow key after pressing the fish')
  await k.press('Home')
  check((await angle()) === 0, 'Home recentres the fish')
  await k.press('Escape')
  await k.press('Escape')
  await p.goto(site + '/?place=library&play=garden&review')
  await p.focus('[data-journal]')
  await k.down('Enter')
  await p.waitForSelector('.wbp-bookbar')
  await k.down('Enter')
  await k.up('Enter')
  check(await p.locator('.wbp-bookbar').isVisible(), 'A held Enter keeps the journal open')
  await p.close()
}
try {
  if (!wk) await multiple()
  await travel()
  await journal()
  assert.deepEqual(report.errors, [])
  assert.deepEqual(
    report.checks.filter((c) => !c.pass),
    [],
  )
  await writeFile(evidence('checkpoints/held-' + engine + '.json'), JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser.close()
}

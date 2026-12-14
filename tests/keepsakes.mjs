// All chapter transitions below use links in the running site. The tests use
// the real camera and the real triangle positions to find the small hardware.
import { chromium, webkit } from '@playwright/test'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join, basename, dirname } from 'node:path'
import assert from 'node:assert/strict'
import { evidence } from './output.mjs'
const wk = process.argv.includes('--webkit')
const exe = webkit.executablePath(),
  build = join('.cache/browser-engines', basename(dirname(exe)), basename(exe))
const b = wk
  ? await webkit.launch({ executablePath: existsSync(build) ? build : exe })
  : await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const browser = wk ? 'webkit' : 'chrome',
  base = process.env.WILLOW_URL || 'http://127.0.0.1:4173'
const report = { browser: b.version(), visits: [], faults: [] }

function project([name, pos]) {
  const { scene, camera } = brook.world
  const o = scene.getObjectByName(name)
  const v = o.localToWorld(camera.position.clone().set(...pos)).project(camera)
  const x = Math.round(((v.x + 1) * innerWidth) / 2),
    y = Math.round(((1 - v.y) * innerHeight) / 2)
  return [x, y, !!document.elementFromPoint(x, y)?.closest('.folio-object')]
}
function hardware() {
  const { scene } = brook.world
  return ['Prize0', 'Prize1', 'Prize2', 'Orrery'].map((k) => {
    const o = scene.getObjectByName(k)
    return [...o.position.toArray(), ...o.quaternion.toArray()]
  })
}
function dial() {
  const w = brook.binding.paper
  const time = document.querySelector('time[data-osaka]')
  const mesh = w.stage.getObjectByName('Time in Osaka')
  if (!mesh) return null
  const now = Date.now()
  const hour = mesh.getObjectByName('Hour'),
    minute = mesh.getObjectByName('Minute')
  const face = mesh.getObjectByName('Enamel and brass').parent
  const sec = mesh.getObjectByName('Seconds')
  const end = (o, cycle) => ((face.rotation.z - o.rotation.z) * cycle) / (2 * Math.PI)
  const minutes = new Date(now).getUTCMinutes(),
    hours = (new Date(now).getUTCHours() + 9) % 12
  const dist = (a, b, n) => Math.min(Math.abs(a - b), Math.abs(a - b + n), Math.abs(a - b - n))
  const dial = w.board.uniforms.dial.value
  return {
    hourError: dist(end(hour, 12), hours + minutes / 60, 12),
    minuteError: dist(end(minute, 60), minutes, 60),
    second: sec.visible,
    stamp: time.dateTime,
    gap: innerHeight - w.canvas.position.y - dial.y - 1.64 * dial.z - time.getBoundingClientRect().bottom,
  }
}
function counts() {
  const mesh = brook.world.scene.getObjectByName('31 contributions')
  const entries = [...document.querySelectorAll('li[data-pr]:not([hidden])')]
  if (!mesh) return null
  const result = [0, 0, 0]
  let min = Infinity
  const m = mesh.matrix.clone()
  const rows = [0, 11, 22, 29, 31]
  for (let row = 0; row < 4; row++) {
    let last = -100
    for (let i = rows[row]; i < rows[row + 1]; i++) {
      mesh.getMatrixAt(i, m)
      const x = m.elements[12]
      min = Math.min(min, x - last)
      last = x
      const k = i - rows[row]
      if (Math.abs(x - (51 + k * 16.8)) < 0.04) result[Math.max(0, row - 1)]++
    }
  }
  return { result, visible: entries.length, gap: min - 15.5 }
}
function inside() {
  return !!(
    brook.binding.shot &&
    brook.binding.shot.f >= brook.binding.shot.until &&
    !brook.binding.shot.moving?.()
  )
}

async function visit(width, height, mobile, still) {
  const id = [browser, width, still ? 'still' : 'live'].join('-')
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: still ? 'reduce' : 'no-preference',
  })
  const log = { id, rods: [], medals: [] }
  p.setDefaultTimeout(9400)
  p.on('pageerror', (e) => report.faults.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') report.faults.push(m.text().slice(0, 160))
  })
  const wait = (t) => p.waitForTimeout(t)
  const key = (k) => p.keyboard.press(k)
  const hit = (target) => (mobile ? p.tap(target) : p.click(target))
  const act = '.folio-object'
  const tap = async (name, pos = [0, 0, 0]) => {
    const [x, y, clickable] = await p.evaluate(project, [name, pos])
    assert(clickable, JSON.stringify({ name, x, y }))
    if (mobile) await p.touchscreen.tap(x, y)
    else await p.mouse.click(x, y)
  }
  const cap = (key) =>
    p.screenshot({
      path: evidence('screenshots/reading/' + id + '-' + key + '.jpg'),
      quality: 93,
      scale: 'css',
    })
  const page = async (key) => {
    await p.locator('.folio[data-page="' + key + '"][data-live][data-paper]').waitFor()
    if (key !== 'resume') await p.waitForFunction(inside)
    await p.evaluate(() => document.fonts.ready)
    await wait(88)
  }
  const open = async (id) => {
    await hit('.folio-toggle')
    await hit('.folio nav a[href="#' + id + '"]')
    await page(id)
  }
  const aim = async (i) => {
    await p.waitForSelector('.folio[data-prize="' + i + '"]')
    await p.waitForFunction(inside)
    await wait(81)
    const position = await p.evaluate(hardware)
    const moved = Math.hypot(...position[i].slice(0, 3).map((x, j) => x - log.hooks[i][j]))
    assert.ok(moved > 1, JSON.stringify({ moved, width, i }))
    log.medals.push([i, moved])
    return position[i]
  }
  const action = p.locator(act)
  const filter = p.locator('[data-pr-tools] select')
  const row = async (status, total) => {
    await p.waitForFunction((n) => document.querySelectorAll('li[data-pr]:not([hidden])').length === n, total)
    await p.waitForFunction(inside)
    const data = await p.evaluate(counts)
    assert.ok(data && data.gap > 1, JSON.stringify(data))
    assert.equal(
      data.result.reduce((n, k) => n + k, 0),
      total,
    )
    assert.equal(await filter.inputValue(), status)
    log.rods.push(data)
  }
  try {
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (str) => {
            window.copies = (window.copies || []).concat(str)
          },
        },
      }),
    )
    await p.goto(base + '/?review#awards')
    await page('awards')
    log.hooks = await p.evaluate(hardware)
    const before = await p.evaluate(() => [brook.travel.current, brook.travel.id, brook.player.state])
    await tap('Prize0')
    const front = await aim(0)
    await cap('gold')
    await tap('Prize0')
    await wait(still ? 122 : 933)
    const back = (await p.evaluate(hardware))[0]
    assert.ok(
      Math.abs(back.slice(3).reduce((a, k, i) => a + k * front[3 + i], 0)) < 0.05,
      JSON.stringify({ front, back }),
    )
    await cap('reverse')
    await hit('.folio-language')
    await p.locator('.folio[lang=ja] [data-prize="0"][aria-pressed=true]').waitFor()
    assert.match(await action.innerText(), /回す/)
    await hit('button[data-prize="2"]')
    await aim(2)
    await action.focus()
    await key('ArrowLeft')
    await aim(1)
    await cap('silver')
    // A WebKit pointer press can leave the active element on body.
    await p.evaluate(() => document.activeElement.blur())
    await key('Escape')
    await p.waitForFunction(() => !document.querySelector('.folio').hasAttribute('data-prize'))
    await p.waitForFunction(inside)
    assert.deepEqual(await p.evaluate(hardware), log.hooks)
    await hit('.folio-language')
    await tap('Prize2')
    await aim(2)
    await hit('.folio-put-back')
    await p.waitForFunction(inside)
    assert.deepEqual(await p.evaluate(hardware), log.hooks)
    await open('resume')
    const initial = (await p.evaluate(hardware))[3]
    await action.focus()
    await key('ArrowRight')
    await wait(195)
    const turned = (await p.evaluate(hardware))[3]
    assert.notDeepEqual(initial, turned)
    await tap('Orrery')
    await wait(233)
    assert.notDeepEqual((await p.evaluate(hardware))[3], turned)
    if (!mobile) {
      const [x, y] = await p.evaluate(project, ['Orrery', [0, 0, 0]])
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + 118, y + 8, { steps: 9 })
      const drag = await p.evaluate(hardware)
      await key('Escape')
      await p.mouse.up()
      await wait(70)
      assert.notDeepEqual(drag, await p.evaluate(hardware))
      assert.equal(new URL(p.url()).hash, '#resume')
    }
    await open('contact')
    assert.deepEqual(await p.evaluate(hardware), log.hooks)
    log.watch = await p.evaluate(dial)
    if (log.watch) {
      assert.ok(
        log.watch.hourError < 0.034 && log.watch.minuteError < 1.16 && log.watch.gap > 4,
        JSON.stringify(log.watch),
      )
      assert.equal(log.watch.second, !still)
    } else assert(height < 670)
    await cap('osaka')
    const position = await p.evaluate(() => brook.world.scene.getObjectByName('Letter').position.toArray())
    await hit(act)
    await wait(139)
    assert.deepEqual(await p.evaluate(() => window.copies), ['im.marvel.harisson@gmail.com'])
    assert.deepEqual(
      await p.evaluate(() => brook.world.scene.getObjectByName('Letter').position.toArray()),
      position,
    )
    await hit('.folio-toggle')
    await wait(127)
    assert.equal(await p.evaluate(dial), null)
    await hit('.folio nav a[href="#contributions"]')
    await page('contributions')
    await row('', 31)
    await cap('all')
    for (const [z, status, n] of [
      [266, 'Open', 7],
      [381, 'Closed', 2],
      [107, 'Merged', 22],
      [149, '', 31],
    ]) {
      await tap('Counting frame', [166, 10, z])
      await row(status, n)
    }
    await p.locator('[data-pr-tools] input').fill('kobuki')
    await row('', 1)
    await hit('.folio-language')
    await row('', 1)
    await cap('filtered')
    await p.locator('[data-pr-tools] input').fill('not-supplied-555')
    await row('', 0)
    await hit('.folio-language')
    await open('projects')
    if (!mobile) {
      const chosen = p.locator('[data-project="robotic-palletizing"]')
      await chosen.hover()
      await chosen.locator('img').evaluate((i) => i.decode())
      await wait(205)
      await cap('project')
      await hit('.folio-language')
      await wait(155)
      assert.equal(await p.locator('[data-previewed]').getAttribute('data-project'), 'robotic-palletizing')
      await hit('.folio-language')
    }
    await p.locator('[data-project="stockbit-mcp"]').focus()
    await p.setViewportSize({ width: 844, height: 390 })
    await wait(390)
    const visible = await p.evaluate(() => {
      const a = document.activeElement,
        r = a.getBoundingClientRect()
      return (
        a.matches('[data-project="stockbit-mcp"]') &&
        a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      )
    })
    assert.ok(visible, 'active link after rotation')
    await p.setViewportSize({ width, height })
    await hit('[data-project="idx-ownership-data-pipeline"]')
    await page('projects/idx-ownership-data-pipeline')
    assert.equal((await action.innerText()).trim(), 'Next project')
    await hit(act)
    await page('projects/stockbit-mcp')
    assert.equal((await action.innerText()).trim(), 'Open source')
    await hit('.folio-back a')
    await page('projects')
    await hit('[data-project="robotic-palletizing"]')
    await page('projects/robotic-palletizing')
    assert.equal((await action.innerText()).trim(), 'Try the arm')
    await hit('.folio-exit')
    await p.waitForFunction(() => !location.hash && !brook.overlay.open && !brook.travel.motion)
    assert.deepEqual(
      await p.evaluate(() => [brook.travel.current, brook.travel.id, brook.player.state]),
      before,
    )
    assert.equal(await p.evaluate(() => !!brook.world.camera.view?.enabled), false)
    report.visits.push(log)
    console.log(
      'PASS',
      id,
      log.medals.length,
      'pickups,',
      log.rods.length,
      'filter states, watch',
      log.watch?.gap ?? 'omitted',
    )
  } catch (e) {
    console.log('Failure in', id, p.url(), JSON.stringify(log).slice(-333))
    await cap('failed')
    throw e
  } finally {
    await p.close()
  }
}
try {
  await visit(1440, 900, false, false)
  await visit(390, 844, true, false)
  await visit(320, 568, true, true)
  assert.deepEqual(report.faults, [])
  await writeFile(
    evidence('checkpoints/keepsakes-' + browser + '.json'),
    JSON.stringify(report, null, 2) + '\n',
  )
} finally {
  await b.close()
}

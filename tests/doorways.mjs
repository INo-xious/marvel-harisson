import { chromium, webkit } from '@playwright/test'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import assert from 'node:assert/strict'
import { evidence } from './output.mjs'
import { rotateRoom } from './turn-window.mjs'
const wk = process.argv.includes('--webkit')
const exe = webkit.executablePath(),
  local = join('.cache/browser-engines', basename(dirname(exe)), basename(exe))
const b = wk
  ? await webkit.launch({ executablePath: existsSync(local) ? local : exe })
  : await chromium.launch({ channel: 'chrome' })
const url = process.env.WILLOW_URL || 'http://127.0.0.1:4173'
const name = wk ? 'webkit' : 'chrome'
const errors = [],
  visits = []
async function walk(width, height, still = false) {
  const mobile = width < 900
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: still ? 'reduce' : 'no-preference',
  })
  const tap = (selector) => (mobile ? p.locator(selector).tap() : p.locator(selector).click())
  const reached = () =>
    p.waitForFunction(
      () => window.brook?.world.structures.outside.size === 8 && !brook.travel.busy && !brook.travel.motion,
    )
  const point = (x, y) => (mobile ? p.touchscreen.tap(x, y) : p.mouse.click(x, y))
  const shot = (label) =>
    p.screenshot({
      path: evidence('screenshots/doors/' + name + '-' + width + '-' + label + '.jpg'),
      quality: 94,
    })
  p.setDefaultTimeout(8450)
  p.on('pageerror', (e) => errors.push(String(e)))
  try {
    // The ordinary route earns the tree. The test for the exit starts unlocked.
    await p.addInitScript(() =>
      localStorage.setItem('willow.brook.play.2', JSON.stringify({ flowers: 1, mill: true, shrine: true })),
    )
    await p.goto(url + '/?place=post&review')
    await reached()
    for (const id of ['post', 'mill', 'library', 'cottage', 'observatory', 'tree']) {
      if (id !== 'post') {
        await tap('#tools [data-do=map]')
        await tap('.map-index [data-link=' + id + ']')
        await reached()
      }
      await tap('#stop [data-do=enter]')
      await p.waitForFunction((id) => brook.travel.room === id, id)
      await reached()
      await tap('#travelMode [data-do=look-exit]')
      await p.waitForFunction(() => brook.travel.facingDoor)
      await reached()
      const seen = await p.evaluate(() => {
        const { world: w, travel: t, hud } = brook
        const room = w.structures.inside.get(t.room),
          door = room.getObjectByName('Door')
        const found = [],
          missed = [],
          samples = []
        function aim(obj, point, handle = false) {
          const ray = obj.localToWorld(w.camera.position.clone().set(...point)).project(w.camera)
          const x = Math.round((1 + ray.x) * innerWidth * 0.5),
            y = Math.round((1 - ray.y) * innerHeight * 0.5)
          if (Math.abs(ray.z) >= 1 || x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1) return
          const on = document.elementFromPoint(x, y)
          if (on?.id !== 'landscape' && on?.closest('[data-do]')?.dataset.do !== 'through') return
          const result = hud.pick(x, y, true)
          if (result !== 'through') missed.push([x, y, point, result])
          else (handle ? found : samples).push([x, y])
        }
        for (let i = -2; i <= 2; i++)
          for (const y of [0.21, 0.56, 1, 1.27, 1.5, 1.84]) aim(room, [i * 0.193, y, 0])
        for (const x of [0.94, 0.3, 0.7, 1.08])
          for (const y of [1.13, 0.6, 1.52, 0.41]) {
            // Quantised GLBs restore metres through the node scale.
            aim(door, [x / door.scale.x, y / door.scale.y, -0.064 / door.scale.z], true)
          }
        const test = [0.519, 0.669].map((u, i) => Math.round(u * (i ? innerHeight : innerWidth)))
        const exact = hud.pick(...test, true)
        return {
          door: found.length,
          opening: samples.length,
          shot: found[0],
          path: samples[Math.floor(samples.length * 0.46)],
          missed,
          exact,
          test,
        }
      })
      const row = { id, width, height, still, ...seen }
      console.log(
        name,
        width,
        id,
        seen.door,
        seen.opening,
        seen.exact,
        JSON.stringify(seen.missed.slice(0, 2)),
      )
      assert(seen.opening >= 5 && !seen.missed.length, JSON.stringify(row))
      if (id === 'post' || width === 1436) await shot(id + '-door')
      const keyboard = !mobile && ['library', 'tree'].includes(id)
      const dest = id === 'post' && mobile && seen.exact === 'through' ? seen.test : seen.shot || seen.path
      if (keyboard) {
        await p.keyboard.down('w')
        row.action = 'w'
      } else {
        await point(...dest)
        row.action = dest === seen.shot ? 'wood' : 'opening'
      }
      if (!still) {
        await p.waitForFunction(() => brook.travel.crossing)
        if (id === 'post') {
          await p.waitForFunction(() => {
            const m = brook.travel.motion
            return m?.kind === 'through' && m.age / m.duration >= 0.26
          })
          await shot(id + '-crossing')
        }
      }
      await p.waitForFunction(() => !brook.travel.room)
      if (keyboard) await p.keyboard.up('w')
      await reached()
      const result = await p.evaluate(() => {
        const { travel: t, world: w, overlay } = brook
        const [x, y, z] = t.current.eye
        const local = w.structures.outside.get(t.id).worldToLocal(w.camera.position.clone())
        const dir = w.camera.getWorldDirection(w.camera.position.clone())
        const center = w.structures.outside.get(t.id).position
        const outward = (x - center.x) * dir.x + (z - center.z) * dir.z
        return {
          mode: t.mode,
          place: t.id,
          open: t.paths.open(x, z),
          inside: w.indoors,
          over: overlay.open,
          outward,
          at: [x, y, z],
          local: local.toArray(),
        }
      })
      row.landing = result
      assert(
        result.mode === 'walk' &&
          result.place === id &&
          result.open &&
          !result.inside &&
          !result.over &&
          result.outward > 1.9,
        JSON.stringify(result),
      )
      if (id === 'post' || width === 1436) await shot(id + '-path')
      visits.push(row)
      if (process.argv.includes('--first')) break
    }
  } finally {
    await p.close()
  }
}
// Test the switch while a door still owns the view. A direct assignment to
// travel.motion used to leave the visitor in front of a closed door or on
// the threshold with the room still active.
const changes = []
async function changeMotion(system) {
  const width = system ? 390 : 1436
  const p = await b.newPage({
    viewport: { width, height: system ? 844 : 904 },
    hasTouch: system,
    isMobile: system,
    reducedMotion: 'no-preference',
  })
  p.setDefaultTimeout(8600)
  p.on('pageerror', (e) => errors.push(String(e)))
  const activate = (selector) => (system ? p.locator(selector).tap() : p.locator(selector).click())
  const done = () =>
    p.waitForFunction(
      () =>
        window.brook?.world.structures.outside.size === 8 &&
        !brook.overlay.open &&
        !brook.travel.busy &&
        !brook.travel.motion,
    )
  const setting = async (value) => {
    if (system) {
      await p.emulateMedia({ reducedMotion: value === 'still' ? 'reduce' : 'no-preference' })
    } else {
      await p.keyboard.press('h')
      await activate('[data-do=' + value + ']')
      await p.keyboard.press('Escape')
    }
    await p.waitForFunction((still) => brook.travel.reduced === still, value === 'still')
    await done()
  }
  try {
    await p.goto(url + '/?review&place=post')
    await done()
    for (const stage of ['enter', 'through']) {
      if (stage === 'enter') {
        await activate('#stop [data-do=enter]')
      } else {
        await activate('#travelMode [data-do=look-exit]')
        await done()
        await setting('flow')
        if (system) await p.touchscreen.tap(202, 565)
        else await p.mouse.click(745, 605)
      }
      const goal = await p.waitForFunction((stage) => {
        const m = brook.travel.motion
        if (m?.kind === stage && m.age / m.duration >= (stage === 'through' ? 0.38 : 0))
          return { end: m.to.eye, ratio: m.age / m.duration }
      }, stage)
      const expected = await goal.jsonValue()
      await setting('still')
      const result = await p.evaluate(() => {
        const t = brook.travel,
          w = brook.world
        return {
          eye: t.current.eye,
          mode: t.mode,
          inside: t.room ?? null,
          scene: w.room ?? null,
          angle: w.structures.inside.get('post').getObjectByName('Door').rotation.y,
          cleared: !w.finish.u.earlier.value && w.finish.u.remaining.value === 0,
        }
      })
      assert.deepEqual(result.eye, expected.end, stage + ' did not finish')
      assert.equal(result.mode, 'walk')
      assert.equal(result.inside, stage === 'enter' ? 'post' : null)
      assert.equal(result.scene, result.inside)
      assert(result.cleared)
      if (stage === 'enter') assert.equal(result.angle, 1.52)
      const key = stage === 'enter' ? 'look-exit' : 'resume'
      await p.locator('#travelMode [data-do=' + key + ']').waitFor()
      await p.screenshot({
        path: evidence('screenshots/doors/' + name + '-' + width + '-still-' + stage + '.jpg'),
        quality: 91,
      })
      changes.push({ stage, system, width, ...expected, ...result })
      console.log('PASS', name, system ? 'media change' : 'H', stage, Math.round(expected.ratio * 100) + '%')
    }
  } finally {
    await p.close()
  }
}
// Recreate the closer view from the visitor's screenshot. Turn by dragging
// from the desk, without using either of the two navigation controls.
// Holding the key should carry straight on down the path without a second press.
const turned = []
async function fromTheDesk() {
  const width = 1436,
    height = 904
  const p = await b.newPage({ viewport: { width, height } })
  p.setDefaultTimeout(8900)
  p.on('pageerror', (e) => errors.push(String(e)))
  const snapshot = (step) =>
    p.screenshot({ path: evidence('screenshots/doors/' + name + '-turned-' + step + '.jpg'), quality: 93 })
  try {
    for (const input of ['path', 'w', 'ArrowUp']) {
      await p.goto(url + '/?place=post&review')
      await p.waitForFunction(() => window.brook?.world.structures.outside.size === 8 && !brook.travel.motion)
      await p.click('#stop [data-do="enter"]')
      await p.waitForFunction(() => brook.travel.room === 'post' && !brook.travel.motion)
      const start = await p.evaluate(() => {
        for (const y of [445, 404, 381, 483, 550, 299])
          if (document.elementFromPoint(1200, y)?.id === 'landscape') return y
      })
      assert(start)
      const point = [Math.round(width * 0.519), Math.round(height * 0.669)]
      // Read the target in the same input event as the last yaw change.
      // A slow frame must not leave the desk on the ray through the door.
      await p.evaluate(([x, y]) => {
        window.dragHits = []
        window.addEventListener('pointermove', (e) => {
          if (e.buttons !== 1 || !brook.travel.facingDoor) return
          const { world: w, travel: t, hud } = brook
          const measured = w.camera.getWorldDirection(w.camera.position.clone())
          const expected = w.camera.position
            .clone()
            .set(...t.current.target)
            .sub(w.camera.position)
          window.dragHits.push({
            x: e.clientX,
            angle: measured.angleTo(expected),
            action: hud.pick(x, y, true),
          })
        })
      }, point)
      await p.mouse.move(1200, start)
      await p.mouse.down()
      await p.mouse.move(1200 - Math.round(Math.PI / 0.0046), start, { steps: 32 })
      await p.mouse.up()
      await p.waitForFunction(() => brook.travel.facingDoor && !brook.travel.motion)
      const immediate = await p.evaluate(() => window.dragHits.at(-1))
      assert(immediate && immediate.action === 'through' && immediate.angle < 1e-5, JSON.stringify(immediate))
      await p.waitForFunction(() => document.getElementById('stop').hidden)
      const before = await p.evaluate(
        ([x, y]) => ({
          action: brook.hud.pick(x, y, true),
          side: brook.travel.side,
          eye: brook.travel.current.eye,
          labels: !document.getElementById('stop').hidden,
        }),
        point,
      )
      assert.equal(before.action, 'through')
      assert.equal(before.side, 'middle')
      assert(!before.labels)
      if (input === 'path') {
        await p.mouse.move(...point)
        await snapshot('door')
        await p.mouse.click(...point)
      } else await p.keyboard.down(input)
      await p.waitForFunction(() => brook.travel.crossing)
      const threshold = await p.evaluate(() => brook.travel.motion.to.eye)
      await p.waitForFunction(() => !brook.travel.room && brook.travel.mode === 'walk')
      if (input !== 'path') {
        await p.waitForFunction(([x, , z]) => {
          const eye = brook.travel.current.eye
          return Math.hypot(eye[0] - x, eye[2] - z) >= 1.27
        }, threshold)
        await p.keyboard.up(input)
      }
      await p.waitForFunction(() => !brook.travel.keys.size && !brook.travel.speed)
      const atRest = await p.evaluate(() => {
        const { travel, world } = brook
        const [x, , z] = travel.current.eye
        return { eye: travel.current.eye, indoors: world.indoors, open: travel.paths.open(x, z) }
      })
      assert(!atRest.indoors && atRest.open)
      const extra = Math.hypot(atRest.eye[0] - threshold[0], atRest.eye[2] - threshold[2])
      if (input === 'path') assert.deepEqual(atRest.eye, threshold)
      else assert(extra >= 1.27)
      await p.waitForTimeout(175)
      assert.deepEqual(await p.evaluate(() => brook.travel.current.eye), atRest.eye)
      if (input !== 'ArrowUp') await snapshot(input)
      turned.push({ input, point, immediate, before, threshold, atRest, extra })
      console.log('PASS', name, 'turned from the desk', input, 'another', extra.toFixed(2), 'm')
    }
  } finally {
    await p.close()
  }
}
try {
  if (process.argv.includes('--rotate')) {
    await rotateRoom(b, url, name, errors)
    assert.deepEqual(errors, [])
  } else if (process.argv.includes('--turned')) {
    await fromTheDesk()
    assert.deepEqual(errors, [])
  } else if (!process.argv.includes('--first')) {
    await changeMotion(false)
    await changeMotion(true)
  }
  if (['--changes', '--turned', '--rotate'].some((flag) => process.argv.includes(flag))) {
    assert.deepEqual(errors, [])
  } else {
    if (!process.argv.includes('--first')) await fromTheDesk()
    const rotated = await rotateRoom(b, url, name, errors)
    await walk(1436, 904)
    await walk(390, 844)
    await walk(568, 320, true)
    assert.deepEqual(errors, [])
    await writeFile(
      evidence('checkpoints/doors-' + name + '.json'),
      JSON.stringify({ name, visits, changes, turned, rotated, errors }, null, 2) + '\n',
    )
  }
} finally {
  await b.close()
}

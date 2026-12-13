// The view turned back to the letter desk after a one-pixel resize or a
// phone rotation. Check the picking ray and the next real tap as well as
// the angles. Run with node tests/doorways.mjs --rotate [--webkit].
import assert from 'node:assert/strict'
import { evidence } from './output.mjs'
export async function rotateRoom(browser, url, name, errors) {
  const visits = []
  for (const mobile of [false, true]) {
    const width = mobile ? 844 : 1436,
      height = mobile ? 390 : 904
    const start = { width, height }
    const finish = mobile ? { width: height, height: width } : { width: width - 1, height }
    const p = await browser.newPage({
      viewport: start,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(10400)
    p.on('pageerror', (e) => errors.push(String(e)))
    const touch = mobile && name === 'chrome'
    const session = touch ? await p.context().newCDPSession(p) : undefined
    const press = (selector) => (mobile ? p.locator(selector).tap() : p.locator(selector).click())
    const turn = async (distance) => {
      const x = width - 73
      const y = await p.evaluate((x) => {
        for (let v = innerHeight * 0.49; v > 80; v -= 15)
          if (document.elementFromPoint(x, v)?.id === 'landscape') return Math.round(v)
      }, x)
      assert(y)
      if (session) {
        const slide = (type, x) =>
          session.send('Input.dispatchTouchEvent', {
            type: 'touch' + type,
            touchPoints: x ? [{ x, y, id: 1 }] : [],
          })
        await slide('Start', x)
        for (let i = 1; i <= 12; i++) await slide('Move', x - Math.round((distance * i) / 12))
        await slide('End')
      } else {
        // Playwright in WebKit offers taps but no native drag on touch screens.
        await p.mouse.move(x, y)
        await p.mouse.down()
        await p.mouse.move(x - distance, y, { steps: 10 })
        await p.mouse.up()
      }
    }
    const read = async () =>
      p.evaluate(() => {
        const { travel: t, hud, world } = brook
        const { eye, target, fov } = t.current
        const [x, , z] = eye,
          [a, , c] = target
        const point = [Math.round(innerWidth * 0.519), Math.round(innerHeight * 0.669)]
        return {
          size: [innerWidth, innerHeight],
          eye,
          target,
          fov,
          point,
          heading: (Math.atan2(a - x, z - c) * 180) / Math.PI,
          door: t.facingDoor,
          action: hud.pick(...point, true),
          direction: world.camera.getWorldDirection(world.camera.position.clone()).toArray(),
          selected: document.querySelector('.room-pan [aria-pressed=true]')?.dataset.do ?? null,
          labels: !document.getElementById('stop').hidden,
        }
      })
    const photo = (step) =>
      p.screenshot({ path: evidence('screenshots/doors/' + name + '-rotate-' + step + '.jpg'), quality: 92 })
    const desk = '#stop a[href="#contact"]'
    const door = '#travelMode [data-do=look-exit]'
    try {
      await p.goto(url + '/?place=post&review')
      await p.waitForFunction(() => window.brook?.world.structures.outside.size === 8 && !brook.travel.motion)
      await press('#stop [data-do=enter]')
      await p.waitForFunction(() => brook.travel.room === 'post' && !brook.travel.motion)
      await p.waitForSelector(desk)
      // Dragging takes over even when starting from a selected preset.
      await press(door)
      await p.waitForFunction(() => brook.travel.facingDoor && !brook.travel.motion)
      await p.waitForSelector(door + '[aria-pressed=true]')
      assert.equal((await read()).selected, 'look-exit')
      await turn(161)
      assert.equal((await read()).selected, null)
      await press(door)
      await p.waitForFunction(() => brook.travel.facingDoor && !brook.travel.motion)
      await p.waitForSelector(door + '[aria-pressed=true]')
      assert.equal((await read()).selected, 'look-exit')
      await press(door)
      await p.waitForFunction(() => !brook.travel.facingDoor && !brook.travel.motion)
      await p.waitForSelector(desk)
      await turn(Math.round(Math.PI / 0.0046))
      await p.waitForFunction(() => brook.travel.facingDoor && document.querySelector('#stop').hidden)
      const before = await read()
      assert(before.door && !before.labels && before.action === 'through', JSON.stringify(before))
      if (mobile) await photo('landscape')
      // Observe the size actually used by the renderer before taking the second reading.
      await p.setViewportSize(finish)
      await p.waitForFunction(
        ({ width, height }) =>
          innerWidth === width &&
          innerHeight === height &&
          Math.abs(brook.world.camera.aspect - width / height) < 1e-6 &&
          !brook.travel.motion,
        finish,
      )
      await p.evaluate(
        () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))),
      )
      const after = await read()
      assert.deepEqual(after.eye, before.eye)
      assert.deepEqual(after.target, before.target)
      assert.deepEqual(after.direction, before.direction)
      assert.equal(after.fov, before.fov)
      assert(after.door && !after.labels && after.action === 'through', JSON.stringify(after))
      assert.equal(after.selected, null)
      if (mobile) await photo('portrait')
      if (mobile) await p.touchscreen.tap(...after.point)
      else await p.mouse.click(...after.point)
      await p.waitForFunction(
        () => brook.travel.mode === 'walk' && !brook.travel.room && !brook.travel.motion,
      )
      const outside = await p.evaluate(() => {
        const t = brook.travel,
          [x, , z] = t.current.eye
        return t.paths.open(x, z) && !brook.world.indoors && !brook.overlay.open
      })
      assert(outside)
      visits.push({
        mobile,
        input: touch ? 'touch drag and tap' : mobile ? 'mouse drag and tap' : 'mouse',
        before,
        after,
        outside,
      })
      console.log('PASS', name, before.size, 'to', after.size, 'facing out, took the path')
    } finally {
      await p.close()
    }
  }
  return visits
}

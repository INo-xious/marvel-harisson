// Exercise the scene with native input, inspecting the actual moving geometry
// and audio buffers. WILLOW_SCRATCH=1 keeps evidence in the check directory.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { evidence } from './output.mjs'

const wk = process.argv.includes('--webkit')
const exe = webkit.executablePath()
const local = join('.cache/browser-engines', basename(dirname(exe)), basename(exe))
const b = wk ? await webkit.launch({executablePath:existsSync(local)?local:exe}) :
  await chromium.launch({channel:'chrome',args:['--mute-audio']})
const base = process.env.WILLOW_URL || 'http://127.0.0.1:4173'
const failures = []

async function visit(phone) {
  const label = (wk?'webkit':'chrome')+(phone?'-touch':'-desk')
  const p = await b.newPage({
    viewport:phone?{width:390,height:844}:{width:1190,height:770},
    isMobile:phone,hasTouch:phone,reducedMotion:phone?'reduce':'no-preference'
  })
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>failures.push(e.message))
  await p.addInitScript(phone=>{
    if(phone) Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage blocked')}})
    else if(!localStorage.getItem('willow.brook.piano.1'))localStorage.setItem('willow.brook.piano.1', '[[0,1000,true]]')
    // The app's own sound toggle must govern the piano. No sample requests.
    window.attacks = []
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function(dest,...args) {
      // Keep the headless engine silent without changing the user's device.
      if (dest === this.context.destination) {
        const muted = this.context.createGain()
        muted.gain.value = 0
        connect.call(muted,dest)
        connect.call(this,muted,...args)
        return dest
      }
      return connect.call(this,dest,...args)
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function(...args) {
      if(this.buffer?.sampleRate===24000 && this.buffer.duration>2) {
        const samples = this.buffer.getChannelData(0).subarray(0,4800)
        const peak = Math.max(...samples)
        window.attacks.push({peak,rate:this.playbackRate.value})
      }
      return start.apply(this,args)
    }
  },phone)
  const shot = name=>p.screenshot({path:evidence('screenshots/furnishings/'+label+'-'+name+'.jpg'),quality:91})
  const press = key=>p.keyboard.press(key)
  const click = selector=>phone?p.locator(selector).tap():p.locator(selector).click()
  const get = selector=>p.locator(selector).textContent()
  const escape = async()=>{
    await press('Escape')
    await p.locator('#overlay').waitFor({state:'hidden'})
  }
  const arrive = level=>p.waitForFunction(v=>window.brook?.travel.inside.level===v && !brook.travel.motion, level)
  const enter = async house=>{
    await p.goto(base+'/?review&place='+house)
    await click('#stop [data-do=enter]')
    await arrive(house)
  }
  const find = async name=>{
    if(phone) await click('#travelMode [data-do=nearby]')
    else await press('r')
    const row = p.locator('.near-list').getByText(name,{exact:true})
    await row.waitFor({state:'attached'})
    const heading = row.locator('xpath=ancestor::details[not(@open)]/summary')
    if(await heading.count()) await heading.click()
    await row.click()
    await p.locator('.near-list').waitFor({state:'detached'})
  }
  const piano = '.attic-piano'
  const strike = (key,alt=false)=>p.evaluate(({key,alt})=>{
    const button=document.querySelector('.piano-keys button[data-midi="'+key+'"]')
    if(!button || button.hidden) throw new Error('Key outside visible octave '+key)
    const rect = button.getBoundingClientRect()
    const x = rect.left+parseFloat(button.style.getPropertyValue('--engrave-x'))
    const y = rect.top+parseFloat(button.style.getPropertyValue('--engrave-y'))+(alt?3:0)
    const node = document.elementFromPoint(x,y)?.closest('button')
    if(node!==button) throw new Error('Key '+key+' occluded at '+[x,y]+' by '+node?.dataset.midi)
    return {x:Math.round(x),y:Math.round(y)}
  },{key,alt})
  const has = id=>p.evaluate(id=>brook.travel.life.has(id),id)
  const row = '.notes-played'
  try {
    await enter('cottage')
    if(!phone) {
      await find('Open the bridge window')
      await p.waitForFunction(()=>brook.world.scene.getObjectByName('Sash · bridge').children[0].rotation.x<-.97)
      const hem=()=>p.evaluate(()=>brook.world.structures.inside.get('cottage').getObjectByName('Moving joinery · Shell').geometry.attributes.position.version)
      const changing=await hem()
      await p.waitForTimeout(192)
      assert.ok(await hem()>changing,'A breeze moves the hem')
      await find('Close the bridge window')
      await p.waitForFunction(()=>brook.world.scene.getObjectByName('Sash · bridge').children[0].rotation.x===0)
      await find('Sit by the cottage window')
      const view=()=>p.evaluate(()=>brook.world.camera.quaternion.toArray())
      const before=await view()
      await press('ArrowLeft')
      await p.waitForTimeout(141)
      assert.notDeepEqual(await view(),before)
      await escape()
      await find('Open easel drawer 1')
      await p.waitForFunction(()=>brook.world.scene.getObjectByName('easel drawer 1').position.z>-4.105)
      await shot('song')
      await press('ArrowRight')
      assert.match(await get('.find-in-desk p'),/Worn down/)
      await click('.find-in-desk [data-slide=back]')
      await click('.find-in-desk [data-keep]')
      assert.ok(await has('piano-page'))
      await escape()
      await click('#pins [data-do=room-attic]')
    } else await find('Climb to the attic')
    await arrive('attic')
    await shot('attic')
    await find('Rest in bed')
    await click('.sleep-beneath [data-sky=rain]')
    await shot('sleep')
    await click('.sleep-beneath [data-phase=evening]')
    await p.waitForFunction(()=>brook.travel.day===1&&brook.world.weather.mode==='rain'&&brook.world.rain===1)
    await p.locator('#overlay').waitFor({state:'hidden'})
    await find('Rest in bed')
    assert.equal(await p.getAttribute('[data-sky=rain]','aria-pressed'),'true')
    await click('.sleep-beneath [data-sky=clear]')
    await click('.sleep-beneath [data-phase=morning]')
    await p.waitForFunction(()=>brook.travel.day===0&&brook.world.weather.mode==='clear'&&brook.world.rain===0)
    await p.locator('#overlay').waitFor({state:'hidden'})
    await click('#stop [data-do=room-piano]')
    await p.locator(piano).waitFor()
    assert.ok(await p.locator('[data-replay]').isDisabled())
    if(!phone) assert.match(await get('.tune-hint'),/C · E · G · A · G/)
    await p.keyboard.down('Space')
    assert.equal(await p.locator(piano+' [data-sustain]').getAttribute('aria-pressed'),'true')
    await p.keyboard.up('Space')
    await press('s')
    assert.equal(await p.evaluate(()=>window.attacks.length),0)
    await click('.attic-piano [data-audio]')
    await p.waitForFunction(()=>brook.travel.life.audio()?.state==='running')
    for(const midi of [60,61,62,63,64,65,66,67,68,69,70,71,72]) await strike(midi)
    const keyboard = ()=>p.evaluate(()=>{
      const keys=brook.world.scene.getObjectByName('All 49 hinged keys')
      return keys.geometry.attributes.position.version
    })
    const previous=await keyboard()
    await click('.attic-piano [data-record]')
    const chord=[60,64,67], keys=['a','d','g']
    const touch = phone && !wk ? await p.context().newCDPSession(p) : undefined
    if(touch) {
      const points=await Promise.all(chord.map((m,i)=>strike(m).then(pt=>({...pt,id:i+1}))))
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
    } else for(const key of keys) await p.keyboard.down(key)
    assert.equal((await get(row)).trim().split(/\s+/).join(' '),'C4 E4 G4')
    await p.waitForTimeout(247)
    assert.ok(await keyboard()>previous,'Hinged keys moved in the scene')
    await shot('chord')
    if(touch) await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    else for(const key of keys) await p.keyboard.up(key)
    assert.equal(await get(row),'')
    for(const midi of [69,67]) {
      const {x,y}=await strike(midi)
      if(phone) await p.touchscreen.tap(x,y)
      else await p.mouse.click(x,y)
    }
    assert.ok(await has('lark'))
    await click(piano+' [data-record]')
    if(!phone) {
      const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('willow.brook.piano.1')))
      assert.deepEqual(saved.filter(x=>x[2]).map(x=>x[1]),[60,64,67,69,67])
    }
    await p.waitForTimeout(553)
    await shot('lark')
    const attacks=await p.evaluate(()=>window.attacks)
    assert.equal(attacks.length,5)
    assert.ok(attacks.every(x=>x.peak>.09 && x.peak<1 && x.rate>0))
    await click(piano+' [data-replay]')
    await p.waitForFunction(()=>window.attacks.length===10)
    await p.locator('[data-replay][aria-pressed=false]').waitFor()
    await click(piano+' [data-audio]')
    await press(']')
    await p.keyboard.down('k')
    assert.equal(await get(row),'C6')
    await p.waitForFunction(()=>document.querySelector('.piano-keys [data-midi="84"]').classList.contains('marked'))
    await strike(84)
    await p.keyboard.up('k')
    await p.keyboard.down('Space')
    assert.equal(await p.locator(piano+' [data-sustain]').getAttribute('aria-pressed'),'true')
    await p.keyboard.up('Space')
    for(let j=0;j<3;j++)await press('[')
    await p.waitForFunction(()=>document.querySelector('.piano-keys [data-midi="36"]').classList.contains('marked'))
    await strike(36)
    await press('ArrowRight')
    await p.keyboard.down('Enter')
    assert.equal(await get(row),'C♯2')
    await p.keyboard.up('Enter')
    const a=await strike(36), f=await strike(41)
    await p.mouse.move(a.x,a.y)
    await p.mouse.down()
    assert.equal(await get(row),'C2')
    await p.mouse.move(f.x,f.y,{steps:6})
    assert.equal(await get(row),'F2')
    await p.mouse.up()
    assert.equal(await get(row),'')
    assert.equal(await p.evaluate(()=>window.attacks.length),10)
    await escape()
    await click('#stop [data-do=room-piano]')
    assert.ok(await p.locator(piano+' [data-replay]').isEnabled(),'A take survives leaving the stool')
    if(phone) {
      await p.setViewportSize({width:844,height:390})
      await p.waitForTimeout(240)
      await strike(60)
      await strike(72)
      await shot('landscape')
      await p.setViewportSize({width:390,height:844})
    }
    await escape()
    await find('Go back down the ladder')
    await arrive('cottage')
    if(!phone) {
      await enter('cottage')
      await find('Climb to the attic')
      await arrive('attic')
      await click('#stop [data-do=room-piano]')
      assert.ok(await p.locator(piano+' [data-replay]').isEnabled(),'The take can reopen after reload')
      assert.ok(await has('lark') && await has('piano-page'),'The two finds persist between visits')
      await escape()
    }
    await enter('library')
    await find('Open reading drawer 3')
    await click('.find-in-desk [data-keep]')
    assert.ok(await has('pressed-maple'))
    await escape()
    await find('Climb to the roof garden')
    await arrive('gallery')
    await shot('gallery')
    await find('Ring the bluebell')
    assert.ok(await has('blue-bell'))
    if(!phone) await p.waitForFunction(()=>Math.abs(brook.world.scene.getObjectByName('Wind bell').rotation.z)>.17)
    await find('Sit on the balcony')
    await shot('balcony')
    await escape()
    await find('Go back down the ladder')
    await arrive('library')
    console.log(label+' passed')
  } catch(err) {
    console.log(label,await p.evaluate(()=>[document.querySelector('#overlay')?.className,document.activeElement?.outerHTML.slice(0,94)]))
    await shot('fault')
    throw err
  } finally { await p.close() }
}

try {
  await visit(false)
  await visit(true)
  assert.deepEqual(failures,[])
} finally {await b.close()}

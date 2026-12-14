// Exercise the indoor greenhouse in the loaded library. Aiming the visit
// camera keeps the tiny brass can, vase and individual pots reproducible.
import {chromium,webkit} from '@playwright/test'
import {existsSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import assert from 'node:assert/strict'
import {evidence} from '../output.mjs'

const wk=process.argv.includes('--webkit')
const exe=webkit.executablePath()
const installed=join('.cache/browser-engines',basename(dirname(exe)),basename(exe))
const browser=wk?await webkit.launch({executablePath:existsSync(installed)?installed:exe}):
  await chromium.launch({channel:'chrome',args:['--mute-audio']})
const base=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const storage='willow.brook.nursery.1'
const errors=[]

async function visit(phone){
  const engine=(wk?'webkit':'chrome')+(phone?'-phone':'-desktop')
  const p=await browser.newPage({
    viewport:phone?{width:390,height:844}:{width:1190,height:760},
    isMobile:phone,hasTouch:phone,reducedMotion:phone?'reduce':'no-preference'
  })
  p.setDefaultTimeout(10500)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(({phone,storage})=>{
    if(phone)localStorage.setItem('willow.brook.play.2',JSON.stringify({fed:1,plots:[null,null,null]}))
    if(!localStorage.getItem(storage))localStorage.setItem(storage,'{broken')
  },{phone,storage})

  const click=s=>phone?p.tap(s):p.click(s)
  const press=k=>p.keyboard.press(k)
  const pause=n=>p.waitForTimeout(n)
  const shot=label=>p.screenshot({path:evidence('screenshots/nursery/'+engine+'-'+label+'.jpg'),quality:92})
  const heading=()=>p.locator('.indoor-nursery h2').textContent()
  const inside=()=>p.evaluate(()=>brook.travel.inside.level)
  // Camera targets can have different lengths at the end of a turn.
  // Compare the physical eye and unit viewing direction.
  const pose=()=>p.evaluate(()=>{
    const {eye,target}=brook.travel.current
    const aim=target.map((n,i)=>n-eye[i])
    return [...eye,...aim.map(v=>v/Math.hypot(...aim))]
  })
  const same=async before=>{
    const after=await pose()
    assert.ok(before.every((v,i)=>Math.abs(v-after[i])<.00001),'Walk position or heading changed '+JSON.stringify({before,after}))
    assert.equal(await inside(),'library')
  }
  const open=async()=>{
    await p.goto(base+'/?review&place=library')
    await click('#stop [data-do=enter]')
    await p.waitForFunction(()=>window.brook?.travel.room==='library'&&!brook.travel.motion&&!brook.travel.busy)
    await pause(154)
  }
  const ready=async()=>{
    await p.locator('.indoor-nursery[data-working=false]').waitFor()
    await pause(83)
    assert.equal(await inside(),'library')
  }
  const close=async()=>{
    await press('Escape')
    await p.locator('#overlay').waitFor({state:'hidden'})
    await pause(108)
  }
  const near=async id=>{
    if(phone)await click('#travelMode [data-do=nearby]')
    else await press('r')
    const section=p.locator('.near-list summary').filter({hasText:'Greenhouse plants'})
    await section.click()
    await click('[data-near="nursery-'+id+'"]')
    await ready()
  }
  const use=async action=>{await click('[data-grow="'+action+'"]');await ready()}
  const saved=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),storage)
  const outdoor=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('willow.brook.play.2'))?.plots??[null,null,null])
  const time=async id=>{
    await press('h')
    await click('#overlay [data-do="'+id+'"]')
    await close()
    await p.waitForFunction(id=>id==='day'?brook.travel.light<.09:brook.travel.light>.91,id)
  }
  const aim=async id=>{
    await p.evaluate(id=>{
      const t=brook.travel
      const at=t.life.props.get('nursery-'+id).p.center,[x,,z]=at
      const row=id.split('-')[0]
      const eye=row==='citrus'?(id==='citrus-5'?[3.235,1.511,-5.073]:[2.66,1.53,Math.min(-1.674,Math.max(-3.541,z))]):
        row==='basket'?[x,1.559,-2.891]:row==='pot'?[x,1.508,-2.623]:[2.932,1.611,-2.954]
      t.setRoomPose(t.inside.pose({eye,target:at,fov:63}),'middle',true)
    },id)
    await pause(78)
    assert.equal(await p.evaluate(()=>brook.hud.pick(innerWidth/2,innerHeight/2,true)),'nursery-'+id)
  }

  try{
    await open()
    const shelf=await outdoor()
    if(!phone){
      // The two satchel shortcuts have no surface of their own.
      const names=await p.evaluate(()=>[...brook.travel.life.props.keys()].filter(k=>
        k.startsWith('nursery-')&&k!=='nursery-moon'&&k!=='nursery-lily'))
      assert.equal(names.length,17)
      for(const n of names)await aim(n.slice(8))
      await aim('tray-2')
      await p.waitForFunction(()=>!brook.travel.motion)
      const view=await pose()
      await p.mouse.click(595,380)
      await ready()
      assert.equal(await heading(),'Seed tray 2')
      await p.locator('[data-planter=tray-2]').focus()
      await press('ArrowLeft')
      assert.equal(await heading(),'Seed tray 1')
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.planter),'tray-1')
      await click('[data-planter=tray-2]')
      assert.equal(await heading(),'Seed tray 2')
      await close()
      await same(view)
      await near('can')
      await close()
    }
    await time('day')
    const before=await pose()
    if(phone){
      await press('i')
      await click('[data-item=moon-seeds]')
      await same(before)
      await click('[data-gear=nursery]')
    }else await click('#stop [data-do=nursery]')
    await ready()
    assert.equal(await heading(),'Seed tray 1')
    assert.equal(await p.locator('[data-grow=sow-moonflower]').count(),Number(phone))
    const kind=phone?'moonflower':'marigold'
    await use('sow-'+kind)
    assert.equal((await saved()).tray[0].ready,false)
    if(phone)await use('water')
    else{
      await click('[data-can]')
      await p.waitForFunction(()=>{
        const room=brook.world.structures.inside.get('library')
        return room.getObjectByName('Water from the copper rose').visible&&
          room.getObjectByName('The greenhouse watering can').rotation.z<-1
      })
      await pause(227)
      await shot('water')
      await ready()
      const hardware=await p.evaluate(()=>{
        const room=brook.world.structures.inside.get('library')
        const can=room.getObjectByName('The greenhouse watering can')
        return [can.geometry.index.count/3,...can.position.toArray(),room.getObjectByName('Water from the copper rose').visible]
      })
      assert.deepEqual(hardware,[356,3.87,.855,-4.277,false])
    }
    await shot('bench')
    await use('lift')
    assert.equal((await saved()).tray[0].count,5)
    assert.equal((await saved()).cutting,kind)
    await use('choose-pot')
    assert.equal(await heading(),'Window pot 3')
    await use('plant')
    assert.equal((await saved()).cutting,null)
    await use('water')
    const pot=(await saved()).pot[2]
    assert.equal(pot.plant,kind)
    assert.equal(pot.ready,true)
    if(phone)assert.match(await p.locator('.nursery-line p').textContent(),/dusk/)
    await shot('sill')
    await close()
    await same(before)
    assert.deepEqual(await outdoor(),shelf,'Indoor flowers changed the outdoor pots')

    await open()
    if(phone)await time('night')
    await near('pot-3')
    assert.match(await p.locator('.nursery-line p').textContent(),/in bloom/)
    if(phone)await shot('moon')
    await use('cut')
    assert.deepEqual((await saved()).flowers,[kind])
    await use('view-vase')
    await shot('vase')
    await use('back')
    await click('[data-nursery=basket]')
    await use('water')
    await shot('hanging')
    await click('[data-nursery=citrus]')
    await use('water')
    const data=await saved()
    assert.equal(data.basket[0],true)
    assert.equal(data.citrus[2],true)
    assert.deepEqual(await outdoor(),shelf)
    if(phone){
      await p.setViewportSize({width:844,height:390})
      await pause(213)
      await shot('landscape')
    }
    const fits=await p.evaluate(()=>[...document.querySelectorAll('.indoor-nursery :is(header,footer) button')].every(button=>{
      const r=button.getBoundingClientRect()
      return !r.width||r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
    }))
    assert.ok(fits)
    await click('.indoor-nursery [data-stand]')
    await p.locator('#overlay').waitFor({state:'hidden'})
    assert.equal(await inside(),'library')
    console.log(engine+' greenhouse passed')
  }catch(error){
    console.log(engine,await p.evaluate(()=>[document.querySelector('#overlay')?.className,document.querySelector('.indoor-nursery')?.innerText.slice(0,165)]))
    await shot('error')
    throw error
  }finally{await p.close()}
}

try {
  await visit(false)
  await visit(true)
  assert.deepEqual(errors,[])
}finally{await browser.close()}

import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {evidence} from './output.mjs'
import {mkdir} from 'node:fs/promises'

const base=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const chrome=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const shot=evidence('screenshots/workshop/')
await mkdir(shot,{recursive:true})
async function test(width,height,touch,still){
 const p=await chrome.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
 const errors=[]
 p.setDefaultTimeout(17000)
 p.on('pageerror',e=>errors.push(e.message))
 const tap=q=>touch?p.tap(q):p.click(q)
 const phase=v=>p.waitForSelector('[data-arm='+v+']')
 const image=k=>p.screenshot({path:shot+width+'-'+k+'.jpg',quality:90,scale:'css'})
 const snapshot=()=>p.evaluate(()=>{
  const scene=brook.world.scene,part=x=>scene.getObjectByName(x)
  return ['ArmLeft','ArmRight','ArmShoulder','ArmWrist','Clockwork wren','Brass firefly 1'].map(x=>{
   const m=part(x)
   return [...m.position.toArray(),...m.quaternion.toArray(),m.visible]
  })
 })
 const hits=async()=>{
  const broken=await p.evaluate(()=>[...document.querySelectorAll('.flight-bench button')].filter(el=>{
   if(!el.getClientRects().length)return false
   const r=el.getBoundingClientRect()
   return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.width<43||r.height<43||
   !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }).map(el=>el.outerHTML.slice(0,120)))
  assert.deepEqual(broken,[])
 }
 try{
  await p.goto(base+'/?review#workbench')
  await phase('hunt')
  await p.waitForTimeout(931)
  await hits();await image('bench')
  const rig=()=>p.evaluate(()=>{
   const scene=brook.world.scene
   return ['Clockwork wren','ArmStar','ArmStarGlow','ArmStand'].map(k=>scene.getObjectByName(k)?.visible)
  })
  assert.deepEqual(await rig(),[true,false,false,true])
  if(!still){
   await tap('[data-slow]')
   assert.equal(await p.getAttribute('[data-slow]','aria-pressed'),'true')
   await tap('[data-journal]')
   await p.waitForFunction(()=>brook.player.suspended)
   const snap=await snapshot()
   await p.waitForTimeout(338)
   assert.deepEqual(await snapshot(),snap)
   await p.keyboard.press('Escape')
   await p.waitForFunction(()=>!brook.player.suspended)
  }
  for(let i=0;i<3;i++){
   await phase('hunt')
   await p.waitForTimeout(352)
   if(still&&i===1){
    await tap('[data-east]');await tap('[data-arm-play]')
    assert.equal(await p.getAttribute('[data-arm]','data-caught'),'1')
    for(let j=0;j<4;j++)await tap('[data-west]')
    await tap('[data-arm-play]')
   }else{
    const pos=await p.locator('[data-arm-piece]').boundingBox()
    const x=pos.x+pos.width/2,y=pos.y+pos.height/2
    if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)
   }
   if(!still&&i===0){
    await phase('carry')
    await p.waitForTimeout(369)
    await image('grip')
   }
   await p.waitForSelector('[data-caught="'+(i+1)+'"]')
  }
  if(!still){
   await phase('fly')
   await p.waitForTimeout(1055)
   await image('flight')
   await p.waitForFunction(()=>{
    const glasses=brook.world.scene.getObjectByName('Glassfin goggles')
    return glasses.visible&&glasses.position.y>.51&&glasses.position.x<1
   })
   await image('goggles')
   await p.waitForFunction(()=>{
    const o=brook.world.scene.getObjectByName('Glassfin goggles').position
    return o.z>.813&&o.y<.552&&o.x>.42
   })
   await image('hand')
  }
  await phase('done')
  await hits();await image('perched')
  const reward=()=>p.evaluate(()=>[Number(localStorage.getItem('willow.wren.best')),JSON.parse(localStorage.getItem('willow.brook.satchel.1.wren-feather'))?.label])
  assert.deepEqual(await reward(),[still?4:3,'Clockwork feather'])
  const gift=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('willow.brook.satchel.1.glassfin-goggles'))?.label)
  assert.equal(await gift(),'Glassfin goggles')
  assert.equal(await p.evaluate(()=>brook.world.scene.getObjectByName('Glassfin goggles').visible),false)
  await tap('[data-arm-play]')
  await phase('hunt')
  assert.equal(await p.getAttribute('[data-arm]','data-arm-attempts'),'0')
  await tap('[data-exit]')
  await p.waitForFunction(()=>!brook.player.active)
  assert.deepEqual(await rig(),[true,false,false,true])
  await p.goto(base+'/?review#workbench')
  await phase('hunt')
  assert.deepEqual(await reward(),[still?4:3,'Clockwork feather'])
  assert.equal(await gift(),'Glassfin goggles')
  assert.equal(await p.evaluate(()=>brook.world.scene.getObjectByName('Glassfin goggles').visible),false)
  assert.deepEqual(errors,[])
  console.log('PASS',width,still?'still':'animated','bench, touch targets, 3 deliveries, reward, replay, reload')
 }catch(e){
  await image('failure')
  console.log(width,await p.locator('[data-arm]').evaluateAll(l=>l.map(v=>({...v.dataset}))),errors)
  throw e
 }finally{await p.close()}
}
try{
 for(const size of [[1440,900,false,false],[390,844,true,false],[320,568,true,true],[844,390,true,true]]){
  if(process.argv.length===2||process.argv.includes(String(size[0])))await test(...size)
 }
}finally{await chrome.close()}

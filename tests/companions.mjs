import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {evidence} from './output.mjs'

const host=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const evidencePath=evidence('.cache/companions-tests/')
const chrome=await chromium.launch({channel:'chrome',args:['--mute-audio']})

async function fresh({phone=false,still=false}={}){
 const viewport=phone?{width:390,height:844}:{width:1440,height:900}
 const p=await chrome.newPage({viewport,hasTouch:phone,isMobile:phone,reducedMotion:still?'reduce':'no-preference'})
 p.setDefaultTimeout(18000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const wait=fn=>p.waitForFunction(fn)
 const tap=q=>phone?p.tap(q):p.click(q)
 const stillHere=async()=>{
  await wait(()=>!brook.travel.motion&&!brook.travel.busy)
  // Under reduced motion a map hop commits before the next WebGL frame.
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 }
 const shot=label=>p.screenshot({path:evidencePath+viewport.width+'-'+label+'.jpg',quality:89,scale:'css'})
 const go=async place=>{
  await p.goto(host+'/?review&place='+place,{waitUntil:'domcontentloaded'})
  await wait(()=>window.brook&&document.querySelector('#world[data-status=ready]')&&!brook.travel.motion)
  await p.waitForTimeout(270)
 }
 const warp=async id=>{
  await p.evaluate(id=>brook.travel.warp(id),id)
  await stillHere()
 }
 const enter=async()=>{await tap('#stop [data-do=enter]');await wait(()=>brook.travel.room&&!brook.travel.motion)}
 const close=async()=>{await p.keyboard.press('Escape');await wait(()=>!brook.overlay.open)}
 const expect=async(at,visible,following)=>{
  const state=await p.evaluate(()=>{
   const m=brook.world.moth
   return [m.at,Number(m.cat.visible)+Number(m.sleep.visible),m.together,m.cat.position.equals(m.sleep.position)]
  })
  assert.deepEqual(state,[at,+visible,following,true])
 }
 const done=async()=>{await p.close();assert.deepEqual(errors,[])}
 return {p,go,warp,shot,enter,close,expect,tap,wait,done}
}

async function walk(phone=false){
 const {p,go,warp,shot,enter,close,expect,tap,wait,done}=await fresh({phone,still:phone})
 try{
  await go('bridge')
  await expect('jetty',true,false)
  await warp('cottage')
  await enter()
  await expect('jetty',false,false)
  await shot('no-duplicate')
  await tap('#stop [data-do=cat]')
  await wait(()=>brook.world.moth.at==='hearth'&&brook.world.moth.sleep.visible)
  await tap('[data-pet]')
  await expect('hearth',true,true)
  await tap('[data-follow]')
  await expect('hearth',true,false)
  await close()
  await warp('bridge')
  await expect('hearth',false,false)
  await tap('#stop [data-do=cat]')
  await wait(()=>brook.world.moth.cat.visible)
  await expect('jetty',true,false)
  await tap('[data-follow]')
  await close()
  if(!phone){
   await p.keyboard.down('w')
   await wait(()=>brook.world.moth.doing==='walking')
   await p.keyboard.up('w')
   await expect('track',true,true)
   await tap('#stop [data-do=fish]')
   await wait(()=>brook.world.moth.at==='jetty')
   await close()
  }
  await p.evaluate(()=>{brook.travel.day=1})
  await tap('#stop [data-do=cat]')
  await tap('[data-meadow]')
  await wait(()=>brook.world.moth.leading)
  if(!phone){
   await wait(()=>brook.world.scene.getObjectByName('Twenty-four pawprints')?.count>9)
   await shot('pawprints')
  }
  for(const target of [[-1.55,6.13],[-4.6,7.6],[-8,9.8]]){
   await p.evaluate(([x,z])=>brook.travel.click(x,z),target)
   await wait(()=>!brook.travel.route.length)
   if(!phone)await p.waitForTimeout(1036)
  }
  await wait(()=>!brook.world.moth.leading&&brook.world.scene.getObjectByName('Firefly meadow')?.visible)
  const cat=await p.evaluate(()=>brook.world.moth.cat.position.toArray())
  assert.ok(Math.hypot(cat[0]+10.193,cat[2]-10.326)<.16,String(cat))
  await expect('track',true,true)
  await shot('lilies')
  console.log('PASS',phone?'touch still':'desktop','one Moth, stay and call, trust, guide and lily clearing')
 }catch(e){await shot('moth-error');throw e}finally{await done()}
}

async function garden(){
 const {p,go,shot,tap,enter,wait,expect,done}=await fresh()
 try{
  await p.addInitScript(()=>localStorage.setItem('willow.brook.play.2',JSON.stringify({flowers:1,trust:2,fed:1})))
  await go('library')
  await wait(()=>brook.world.moth.doing==='pouncing'&&brook.world.moth.trail.hop>.25)
  await expect('track',true,true)
  await shot('swallowtail')
  await enter()
  await expect('chair',true,true)
  assert.deepEqual(await p.evaluate(()=>{
   const t=brook.travel,life=t.life
   const walnut=life.props.get('room-seat-walnut')
   const ivory=life.props.get('room-seat-ivory')
   life.act(walnut.p.id)
   return [walnut.enabled(),ivory.enabled(),!!brook.overlay.open,t.inside.ground.open('library',walnut.p.center[0],walnut.p.center[2])]
  }),[false,true,false,false],'Moth has the walnut seat, including for a stale action')
  await p.evaluate(()=>brook.travel.life.act('room-seat-ivory'))
  await wait(()=>!!brook.overlay.open)
  await p.keyboard.press('Escape')
  await wait(()=>!brook.overlay.open&&!brook.travel.motion)
  await tap('#travelMode [data-do=left]')
  await wait(()=>!brook.travel.motion)
  await shot('reading-room')
  await tap('#stop [data-do=chess]')
  await wait(()=>brook.world.scene.getObjectByName('Playable chess set')?.userData.idle===true)
  await wait(()=>brook.world.moth.cat.getObjectByName('White forepaw').position.z>.452)
  const tip=await p.evaluate(()=>{
   const paw=brook.world.moth.cat.getObjectByName('White forepaw')
   const pt=paw.localToWorld(paw.position.clone().set(0,-.027,.111))
   return brook.world.scene.getObjectByName('Playable chess set').worldToLocal(pt).z
  })
  assert.ok(tip<-.472&&tip>-.528,'The paw stays on the wooden border')
  await tap('[data-square=e2]')
  await wait(()=>brook.world.moth.cat.getObjectByName('White forepaw').position.z<.18)
  assert.equal(await p.evaluate(()=>brook.world.scene.getObjectByName('Playable chess set').userData.idle),false)
  console.log('PASS trusted cat, real butterfly and idle chess rim')
 }catch(e){await shot('garden-error');throw e}finally{await done()}
}

async function sail(){
 const {p,go,shot,done}=await fresh()
 try{
  await p.addInitScript(()=>localStorage.setItem('willow.brook.easel.1',JSON.stringify({marks:[
    {part:'boat',colour:2},{part:'boat',colour:0,line:[-196,136,128,393]}],index:2})))
  await go('bridge')
  const {draw,pos}=await p.evaluate(()=>{
   const s=brook.world.sail,u=s.boat.getObjectByName('Linen on the brook').material.uniforms
   return {draw:[s.active,s.painted,u.sailMarked.value>0,!!u.sailLines.value?.isTexture],pos:s.boat.position.toArray()}
  })
  assert.deepEqual(draw,[true,true,true,true])
  await p.waitForTimeout(590)
  const now=await p.evaluate(()=>brook.world.sail.boat.position.toArray())
  assert.ok(Math.hypot(pos[0]-now[0],pos[2]-now[2])>.013)
  await shot('saved-sail')
  console.log('PASS freehand sail paint restored on the river from a cold bridge visit')
 }finally{await done()}
}
try{
 for(const [name,run] of Object.entries({sail,walk,phone:()=>walk(true),garden})){
  if(process.argv.length===2||process.argv.includes(name))await run()
 }
}finally{await chrome.close()}

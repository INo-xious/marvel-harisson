// Simulate two fingers on the same touch surface. CDP feeds the browser's gesture
// recognizer, including pointer capture and the second finger lifting.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const folder='.cache/living/thumbs'
await mkdir(folder,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const errors=[]
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
const cdp=await p.context().newCDPSession(p)
p.setDefaultTimeout(9900)
p.on('pageerror',e=>errors.push(e.message))
const finger=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints})
const ready=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy)
const shot=id=>p.screenshot({path:folder+'/'+id+'.jpg',quality:92})
const state=()=>p.evaluate(()=>{
 const t=brook.travel,{eye:e,target:d}=t.current
 return {thumb:[...t.thumb],yaw:Math.atan2(d[0]-e[0],e[2]-d[2]),pos:e,
   pitch:Math.atan2(d[1]-e[1],Math.hypot(d[0]-e[0],d[2]-e[2])),room:t.room,boat:t.boat}
})
try{
 await p.goto(url+'/?review&place=forest')
 await ready()
 for(const [width,height] of [[390,844],[844,390],[320,568],[568,320]]){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(110)
  for(const [place,type] of [['forest','path'],['post','room'],['lake','boat']]){
   await p.evaluate(place=>brook.travel.warp(place),place);await ready()
   if(type==='room'){await p.tap('#stop [data-do=enter]');await p.waitForFunction(()=>brook.travel.room==='post'&&!brook.travel.motion)}
   if(type==='boat'){await p.tap('#stop [data-do=row-boat]');await p.waitForFunction(()=>brook.travel.boat==='skiff')}
   await p.waitForTimeout(130)
   const pad=await p.locator('#walkpad').boundingBox()
   assert(pad&&pad.x>0&&pad.x+pad.width<width*.4)
   const left={x:pad.x+pad.width*.5,y:pad.y+pad.height*.5,id:1}
   const up={...left,y:left.y-36}
   const right=await p.evaluate(()=>{
    for(const y of [.44,.51,.37,.58])for(const x of [.69,.74,.65,.59]){
     const X=Math.round(innerWidth*x),Y=Math.round(innerHeight*y)
     if(document.elementFromPoint(X,Y)?.id==='landscape')return {x:X,y:Y,id:2}
    }
   })
   assert(right)
   const start=await state()
   await finger('Start',left);await finger('Move',up)
   await finger('Start',up,right)
   const glance={...right,x:right.x+52,y:right.y-28}
   for(let i=1;i<=4;i++)await finger('Move',up,{...right,x:right.x+13*i,y:right.y-7*i})
   await finger('End',glance)
   await p.waitForTimeout(207)
   const moving=await state()
   const yaw=moving.yaw-start.yaw
   assert(moving.thumb[1]<-.96,JSON.stringify(moving))
   assert(Math.atan2(Math.sin(yaw),Math.cos(yaw))>.135,JSON.stringify([start,moving]))
   assert(moving.pitch>start.pitch+.06,JSON.stringify([start,moving]))
   assert(Math.hypot(start.pos[0]-moving.pos[0],start.pos[2]-moving.pos[2])>.115)
   if(type!=='path'||width===390)await shot(width+'-'+type)
   await finger('End')
   await p.waitForFunction(()=>brook.travel.thumb.every(n=>n===0))
   assert.equal((await p.locator('#walkpad').boundingBox()).x,pad.x)
   assert.equal((await state()).room,start.room)
   assert.equal((await state()).boat,start.boat)
   console.log('PASS',width,type,'left controls travel, right turns and tilts, independent release')
  }
 }
 // Turning the handset mid-gesture changes both origins. A stale contact
 // must not keep walking or send an old drag into the new projection.
 await p.evaluate(()=>brook.travel.warp('forest'));await ready()
 const pad=await p.locator('#walkpad').boundingBox()
 const held={id:3,x:pad.x+pad.width/2,y:pad.y+pad.height/2-36}
 await finger('Start',held)
 assert((await state()).thumb[1]<-.9)
 await p.setViewportSize({width:390,height:844})
 await p.waitForTimeout(220)
 const turned=await state()
 assert.deepEqual(turned.thumb,[0,0],'Rotation must release the stick')
 assert.equal(await p.locator('#walkpad div').getAttribute('style'),null)
 await finger('End')
 const rotated=await p.locator('#walkpad').boundingBox()
 const forward={id:4,x:rotated.x+rotated.width/2,y:rotated.y+rotated.height/2-36}
 await finger('Start',forward)
 assert((await state()).thumb[1]<-.9)
 await finger('Cancel')
 await p.waitForFunction(()=>brook.travel.thumb.every(n=>n===0))
 console.log('PASS rotation, fresh press at new position and cancelled contact')
 assert.deepEqual(errors,[])
}catch(e){
 console.log(await state(),errors)
 await shot('failure')
 throw e
}finally{await b.close()}

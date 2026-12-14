import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {evidence} from './output.mjs'
const base=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const b=await chromium.launch({channel:'chrome'})
const rows=[]
async function run(touch){
 const name=touch?'phone':'desktop'
 const p=await b.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},isMobile:touch,hasTouch:touch})
 const c=await p.context().newCDPSession(p)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const tap=selector=>touch?p.locator(selector).tap():p.locator(selector).click()
 const photo=k=>p.screenshot({path:evidence('screenshots/exploration/'+name+'-'+k+'.jpg'),quality:93})
 const step=async(key,ms)=>{
  if(touch){
   const r=await p.locator('#walkpad').boundingBox()
   const x=r.x+r.width/2+(key==='a'?-34:key==='d'?34:0)
   const y=r.y+r.height/2+(key==='w'?-34:key==='s'?34:0)
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
   await p.waitForTimeout(ms)
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else{
   await p.keyboard.down(key)
   await p.waitForTimeout(ms)
   await p.keyboard.up(key)
  }
 }
 const position=async()=>p.evaluate(()=>{
  const {world:w,travel:t}=brook
  const mill=w.structures.outside.get('mill')
  const eye=mill.worldToLocal(w.camera.position.clone())
  const hub=mill.localToWorld(eye.clone().set(-3.68,1.48,2.086)).project(w.camera)
  const [u,v]=[(hub.x+1)*innerWidth/2,(1-hub.y)*innerHeight/2]
  return {position:eye.toArray(),clearance:eye.z-2.086,point:[u,v],wheel:brook.hud.pick(u,v,true),id:t.id}
 })
 try{
  await p.goto(base+'/?review')
  await p.waitForFunction(()=>window.brook?.world.structures.outside.size===8)
  await tap('#tools [data-do=map]')
  await tap('.map-index [data-link=mill]')
  await p.waitForFunction(()=>!brook.travel.motion&&brook.travel.id==='mill')
  await step('a',540)
  await step('w',3120)
  await p.waitForTimeout(230)
  const end=await position()
  await photo('wheel')
  assert.equal(end.id,'mill')
  assert.ok(end.position[0]<-2.16&&end.position[0]>-5.96,JSON.stringify(end))
  assert.ok(end.clearance>1.45&&end.clearance<1.99,JSON.stringify(end))
  assert.ok(end.point[1]>92,JSON.stringify(end))
  assert.equal(end.wheel,'wheel')
  await step('d',487)
  const next=await position()
  assert.ok(next.position[0]-end.position[0]>1.05,JSON.stringify(next))
  await step('s',1020)
  assert.ok((await position()).position[2]>end.position[2]+2.5)
  await tap('#tools [data-do=map]')
  await tap('.map-index [data-link=mill]')
  await p.waitForFunction(()=>!brook.travel.motion&&brook.travel.id==='mill')
  await photo('rope')
  assert.deepEqual(errors,[])
  console.log(name,'approach, sidestep and return',end)
  rows.push({name,...end})
 }finally{await p.close()}
}
try{
 await run(false);await run(true)
 await writeFile(evidence('checkpoints/wheel-clearance.json'),JSON.stringify(rows,null,2)+'\n')
}finally{await b.close()}

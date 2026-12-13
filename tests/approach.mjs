// Straight-ahead travel with the phone gesture mirrored to the left thumb pad.
import {chromium} from '@playwright/test'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {evidence} from './output.mjs'
const root=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const b=await chromium.launch({channel:'chrome'})
const rows=[]
async function visit(phone){
 const name=phone?'phone':'desktop'
 const viewport=phone?{width:393,height:852}:{width:1366,height:768}
 const p=await b.newPage({viewport,hasTouch:phone,isMobile:phone})
 const c=await p.context().newCDPSession(p)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(6500)
 const tap=s=>phone?p.locator(s).tap():p.locator(s).click()
 const finger=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:x?[{x,y,id:1}]:[]})
 const picture=k=>p.screenshot({path:evidence('screenshots/approach/'+name+'-'+k+'.jpg'),quality:92})
 const wait=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
 const map=async id=>{
  await tap('#tools [data-do=map]')
  await tap('.map-index [data-link='+id+']')
  await p.waitForFunction(id=>brook.travel.id===id&&!brook.travel.motion,id)
 }
 try{
  await p.goto(root+'/?review')
  await p.waitForFunction(()=>window.brook?.world.structures.outside.size===8)
  const walk=[]
  for(const route of ['welcome','map']){
   if(route==='welcome')await tap('#welcome [data-do=free]')
   else await map('forest')
   if(phone){
    await p.waitForSelector('#walkpad')
    const rect=await p.locator('#walkpad').boundingBox()
    assert(rect&&Math.abs(rect.x+rect.width/2-66)<5&&Math.abs(rect.y+rect.height/2-717)<5)
    const hint=await p.locator('#notice').innerText()
    assert.match(hint,/thumb pad/)
    await finger('Start',66,717)
    await finger('Move',66,659)
   }else await p.keyboard.down('w')
   await p.waitForTimeout(5310)
   const atPost=await p.evaluate(()=>brook.travel.current.eye)
   if(route==='welcome')await picture('onto-the-bridge')
   await p.waitForTimeout(1250)
   if(phone)await finger('End')
   else await p.keyboard.up('w')
   const beyond=await p.evaluate(()=>brook.travel.current.eye)
   const row={route,atPost,beyond}
   console.log(name,row)
   assert.ok(atPost[2]<5.6&&Math.abs(atPost[0])<.8,JSON.stringify(row))
   assert.ok(beyond[2]<1.7&&beyond[2]<atPost[2]-2.6,JSON.stringify(row))
   if(route==='welcome')await picture('between-the-lanterns')
   walk.push(row)
  }
  // Repeat each house approach with exactly three seconds of input so
  // that the projection can be compared independently of frame timing.
  const doors=[]
  for(const id of ['library','mill','observatory','post','cottage','tree','signpost','shrine','tea','bridge']){
   await map(id)
   await p.evaluate(()=>{
    const t=brook.travel
    t.press('KeyW')
    for(let j=0;j<180;j++)t.update(1/60)
    t.keys.clear()
   })
   await wait()
   const check=await p.evaluate(id=>{
    const {world:w,travel:t,hud}=brook
    const [x,y,z]=t.current.eye
    const open=t.paths.open(x,z)
    if(id==='bridge')return {id,open,x,z}
    if(id==='signpost'){
     const pillar=w.scene.getObjectByName('Willow fork').position
     return {id,open,x,z,clearance:Math.hypot(x-pillar.x,z-pillar.z)}
    }
    const shell=w.structures.outside.get(id)
    const local=shell.worldToLocal(w.camera.position.clone())
    const at=shell.localToWorld(local.clone().set(0,1.32,.11)).project(w.camera)
    const act=hud.pick((at.x+1)*innerWidth*.5,(1-at.y)*innerHeight*.5,true)
    return {id,open,clearance:local.z,x:at.x,y:at.y,act}
   },id)
   console.log(name,check)
   doors.push(check)
   await picture(id)
   assert.ok(check.open)
   if(id==='bridge'){
    assert.ok(Math.abs(check.x)<.58&&check.z<3,JSON.stringify(check))
    continue
   }
   if(id==='signpost')assert(check.x< -6.5&&check.z> -8.7,JSON.stringify(check))
   if(id==='shrine'){
    assert.ok(check.clearance>=1.67,'Leave room to see the guardian above the basin')
    assert.equal(check.act,'shrine')
   }
   assert.ok(check.clearance>=1.24)
   if(['tea','shrine','signpost'].includes(id))continue
   assert.ok(check.clearance>=1.92)
   assert.ok(Math.abs(check.x)<.46&&Math.abs(check.y)<.45,JSON.stringify(check))
   assert.equal(check.act,'door-'+id)
  }
  await map('observatory')
  const heading=()=>p.evaluate(()=>{
   const {eye:a,target:b}=brook.travel.current
   return Math.atan2(b[0]-a[0],a[2]-b[2])
  })
  const first=await heading()
  if(phone){
   await finger('Start',196,401);await finger('Move',252,402);await finger('End')
   await finger('Start',66,717);await finger('Move',66,659)
  }else{
   await p.mouse.move(441,362);await p.mouse.down();await p.mouse.move(497,362);await p.mouse.up()
   await p.keyboard.down('w')
  }
  const turned=await heading()
  await p.waitForTimeout(480)
  const after=await heading()
  if(phone)await finger('End')
  else await p.keyboard.up('w')
  assert.ok(turned-first>.18)
  assert.ok(Math.abs(turned-after)<1e-4)
  assert.deepEqual(errors,[])
  rows.push({name,walk,doors,first,turned,after})
 }finally{await p.close()}
}
try{
 await visit(true);await visit(false)
 await writeFile(evidence('checkpoints/approach.json'),JSON.stringify(rows,null,2)+'\n')
}finally{await b.close()}

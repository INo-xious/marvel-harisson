import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const target='.cache/living/controls'
await mkdir(target,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const errors=[]
const wait=p=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy)
const shot=(p,label)=>p.screenshot({path:target+'/'+label+'.jpg',quality:90})
const snap=p=>p.evaluate(()=>{
 const t=brook.travel,a=t.current,c=a.eye,d=a.target
 const v=brook.world.camera.position.clone().fromArray(c)
 const here=t.room&&brook.world.structures.inside.get(t.room).worldToLocal(v)
 return {p:c,room:t.room,local:here?.toArray(),mode:t.mode,
  yaw:Math.atan2(d[0]-c[0],c[2]-d[2]),pitch:Math.atan2(d[1]-c[1],Math.hypot(d[0]-c[0],d[2]-c[2])),
  locked:!!document.pointerLockElement,
  cross:!document.querySelector('#reticle').hidden,aim:document.querySelector('#reticle span').textContent}
})
const travel=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[2]-b.p[2])
const leftRight=(a,b)=>Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
const run=async (phone)=>{
 const width=phone?390:1440,height=phone?844:900
 const p=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone})
 p.setDefaultTimeout(8500)
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,110))})
 const tap=sel=>phone?p.tap(sel):p.click(sel)
 const key=key=>p.keyboard.press(key)
 const hold=async(k,n=300)=>{await p.keyboard.down(k);await p.waitForTimeout(n);await p.keyboard.up(k);await p.waitForTimeout(82)}
 const cdp=phone?await p.context().newCDPSession(p):null
 const move=async(dx,dy)=>{
  const [x,y]=await p.evaluate(()=>{for(let x=.3;x<.55;x+=.06)for(let y=.42;y<.6;y+=.06){
   const X=Math.round(x*innerWidth),Y=Math.round(y*innerHeight)
   if(document.elementFromPoint(X,Y)?.id==='landscape')return [X,Y]
  }})
  if(phone){
   const send=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p})
   await send('touchStart',[{x,y}])
   for(let k=1;k<=6;k++)await send('touchMove',[{x:x+k*dx/6,y:y+k*dy/6}])
   await send('touchEnd',[])
  }else{
   await p.mouse.move(x,y)
   await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:6});await p.mouse.up()
  }
 }
 try{
  await p.addInitScript(()=>localStorage.setItem('willow.brook.play.2',JSON.stringify({flowers:2,mill:true,shrine:true})))
  await p.goto(url+'/?review&place=signpost')
  await wait(p)
  await shot(p,width+'-fork')
  const clear=await p.evaluate(()=>{
   const t=brook.travel
   return [-6.23,-6.61,-7.03].map(z=>t.paths.clear(.2,z,-6.9,z))
  })
  assert(clear[1],String(clear))
  const before=await snap(p)
  await move(75,-52)
  const after=await snap(p)
  assert(leftRight(before,after)>.23&&after.pitch>before.pitch+.14,JSON.stringify({before,after}))
  console.log('PASS',width,'positive yaw and pitch, right/up; fork paths',clear)
  if(!phone){
   await p.mouse.move(600,500)
   await tap('#lookLock')
   await p.waitForFunction(()=>document.pointerLockElement&&document.getElementById('world').hasAttribute('data-locked'))
   const initial=await snap(p)
   assert(initial.locked&&initial.cross)
   await p.mouse.move(806,493,{steps:8})
   await p.mouse.move(917,389,{steps:7})
   await p.waitForTimeout(130)
   const next=await snap(p)
   console.log('LOCK',JSON.stringify([leftRight(initial,next),next.pitch-initial.pitch,next.aim]))
   assert(leftRight(initial,next)>0&&next.pitch>initial.pitch)
   await hold('w')
   const moved=await snap(p)
   assert(travel(moved,next)>.26)
   await shot(p,'aim')
   await key('Escape')
   await p.waitForFunction(()=>!document.pointerLockElement&&document.querySelector('#reticle').hidden)
   assert.equal((await snap(p)).mode,'walk')
   await p.waitForTimeout(1500)
   await key('v')
   await p.waitForFunction(()=>document.pointerLockElement)
   await key('m')
   await p.waitForFunction(()=>!document.pointerLockElement&&brook.overlay.kind==='atlas')
   await p.waitForTimeout(320)
   await key('Escape')
   await p.waitForFunction(()=>!brook.overlay.open)
   console.log('PASS lock via click, mouse look, walking, Escape, V and map release')
  }
  for(const name of ['library','post','mill','observatory','tree','cottage']){
   await p.evaluate(name=>brook.travel.warp(name),name);await wait(p)
   await tap('#stop [data-do=enter]')
   await p.waitForFunction(name=>brook.travel.room===name&&!brook.travel.motion,name)
   const start=await snap(p)
   if(!phone)await hold('w',331)
   else{
    const rect=await p.locator('#walkpad').boundingBox()
    assert(rect)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+10}]})
    await p.waitForTimeout(338)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await p.waitForTimeout(90)
   }
   const walk=await snap(p)
   const n=travel(start,walk)
   assert(n>.18&&n<1.32,JSON.stringify([start,walk]))
   if(!phone)await hold('d',290)
   const after=await snap(p)
   assert(phone||travel(after,walk)>.11)
   const at=await p.evaluate(()=>{
    const t=brook.travel,[x,y,z]=brook.world.structures.inside.get(t.room).worldToLocal(brook.world.camera.position.clone()).toArray()
    return t.inside.ground.open(t.room,x,z)
   })
   assert(at)
   await shot(p,width+'-'+name)
   await tap('#travelMode [data-do=look-exit]')
   await wait(p)
   const turned=await snap(p)
   assert(travel(turned,after)<.1)
   const exit=await p.evaluate(()=>{
    const {travel:t,world:w}=brook
    const q=w.structures.inside.get(t.room).localToWorld(w.camera.position.clone().set(0,1.18,0)).project(w.camera)
    return [(1+q.x)/2*innerWidth,(1-q.y)/2*innerHeight]
   })
   if(phone)await p.touchscreen.tap(...exit)
   else await p.mouse.click(...exit)
   await p.waitForFunction(()=>!brook.travel.room&&!brook.travel.motion)
   console.log('PASS',width,name,'walked',n.toFixed(2),'m and clicked doorway')
  }
 }catch(e){await shot(p,'issue-'+width);console.log(await snap(p).catch(()=>''));console.log(errors);throw e}
 finally{await p.close()}
}
try{
 if(!process.argv.includes('--touch'))await run(false)
 if(!process.argv.includes('--desktop'))await run(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}

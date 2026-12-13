import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
import {createServer} from 'vite'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const label=kit?'WebKit':'Chrome'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const out='.cache/living/directions/'+label
await mkdir(out,{recursive:true})

// Load the same terrain functions outside the page. This also works
// against a production preview, where /src is deliberately unavailable.
const dev=await createServer({configFile:false,cacheDir:out+'/geo',optimizeDeps:{noDiscovery:true},
 server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'error'})
const geo=await dev.ssrLoadModule('/src/geo.ts')
const {postcard}=await dev.ssrLoadModule('/src/world/lenses.ts')
await dev.close()

async function geography(p,width,height){
 globalThis.innerWidth=width
 globalThis.innerHeight=height
 const {placeIds,houses,toWorld,walkY,stepping,distance}=geo
 const pair=([x,,z])=>[x,z]
 const starts=placeIds.map(id=>[id,pair(postcard(id).eye)])
 for(const id of houses)starts.push([id+' exit',pair(toWorld(id,[0,0,id==='tree'?2.42:2.14]))])
 starts.push(['glade',[-8,9.8]],['jetty',[2.824,.43]],['stones',[19,3.71]])
 const {bad,checks,marks,stones}=await p.evaluate(({starts,placeIds})=>{
  const t=brook.travel,d=t.life.directions
  const bad=[],marks=[],stones=[]
  let checks=0
  for(const id of placeIds){d.set(id);starts.push([id+' arrival',d.goal])}
  for(const id of placeIds){
   d.set(id)
   for(const [from,[x,z]] of starts){
    const [a,b]=d.goal
    if(Math.hypot(x-a,z-b)<1.18)continue
    d.plan(x,z)
    const route=d.walk?.points
    if(!route||!route.length||Math.hypot(route.at(-1)[0]-a,route.at(-1)[1]-b)>.035||
       route.some(([u,v],i)=>!t.paths.open(u,v)||i&&!t.paths.clear(...route[i-1],u,v))){
     bad.push([from,id,'not walkable']);continue
    }
    if(from==='tree'&&id==='shrine'&&d.walk.length>21)bad.push([from,id,'unnecessary detour'])
    const {trail,positions:values,count}=d.gold
    if(trail.count<1||trail.count>21||count>=values.length/16)bad.push([from,id,'length'])
    for(let i=0;i<count;i++){
     const k=16*i,u=values[k+12],v=values[k+14],y=values[k+13]
     if(!t.paths.open(u,v)||!Number.isFinite(y))bad.push([from,id,'leaf',i,u,v])
     if(from==='outlook'&&id==='lake'&&Math.abs(u-19)<.25&&v>-.9&&v<6.55)stones.push([u,v])
     if(from==='bridge'||from==='outlook'&&id==='lake')marks.push([u,y,v])
    }
    checks++
   }
  }
  d.clear()
  return {bad,checks,marks,stones}
 },{starts,placeIds})
 assert.deepEqual(bad,[])
 assert(checks>490)
 assert(stones.length>=8,'Missing the eastern crossing')
 for(const [x,z] of stones)assert(stepping.some(([u,,v])=>distance(x,z,u,v)<.001),'Mark in open water')
 for(const [x,y,z] of marks){
  const tile=stepping.find(([a,,b])=>distance(x,z,a,b)<.001)
  const h=Math.max(walkY(x,z),tile?tile[1]+.034:-Infinity)
  assert(Math.abs(y-h-.029)<.001,'Leaf above/below ground '+[x,y,z,h])
 }
 console.log(label,width,checks,'walkable routes,',marks.length,'ground measurements')
}

const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
async function walk(width,height,start,reduced=false){
 const touch=width<900
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:reduced?'reduce':'no-preference'})
 p.setDefaultTimeout(24000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
 const settled=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&!brook.travel.route.length)
 const pose=()=>p.evaluate(()=>{
  const {travel:t,world:w}=brook
  return [t.current,t.pos,t.id,t.room,t.upper,t.mode,t.route,w.camera.position.toArray(),w.camera.quaternion.toArray()]
 })
 const tap=s=>touch?p.tap(s):p.click(s)
 const shot=async name=>{await p.waitForTimeout(170);await p.screenshot({path:out+'/'+width+'-'+name+'.jpg',quality:90})}
 const bearing=async(expected,id)=>{
  await p.waitForSelector('.willow-bearing button')
  await p.waitForFunction(source=>source?
   new RegExp(source,'i').test(document.querySelector('.willow-bearing small')?.textContent):
   !!brook.world.scene.getObjectByName('Golden willow leaves')?.visible,expected?.source)
  const data=await p.evaluate(()=>{
   const t=brook.travel,d=t.life.directions,cue=document.querySelector('.willow-bearing')
   const leaves=brook.world.scene.getObjectByName('Golden willow leaves')
   const rect=cue.getBoundingClientRect(),b=cue.querySelector('button').getBoundingClientRect()
   const clashes=[]
   for(const e of document.querySelectorAll('.mast a,#stop h1,.room-pan button,#walkpad,#lookLock,#tools button,#pins button')){
    const r=e.getBoundingClientRect()
    if(r.width&&r.height&&getComputedStyle(e).visibility==='visible'&&rect.right>r.left&&rect.left<r.right&&rect.bottom>r.top&&rect.top<r.bottom)
     clashes.push(e.dataset.do||e.innerText||e.id)
   }
   return [d.target,cue.querySelector('small').textContent,!!leaves?.visible,b.width,b.height,clashes,
    getComputedStyle(cue).pointerEvents,rect.left>=0&&rect.right<=innerWidth&&rect.bottom<innerHeight]
  })
  assert.equal(data[0],id)
  if(expected)assert.match(data[1],expected)
  assert.equal(data[2],!expected)
  assert(data[3]>=44&&data[4]>=44)
  assert.deepEqual(data.slice(5),[[],'none',true])
 }
 const choose=async(id,hint)=>{
  const before=await pose()
  await p.evaluate(id=>brook.travel.life.directions.set(id),id)
  await p.waitForTimeout(135)
  await bearing(hint,id)
  assert.deepEqual(await pose(),before,'A direction moved the camera or started a walk')
 }
 const step=async(x,z)=>{
  await p.evaluate(([x,z])=>brook.travel.click(x,z),[x,z])
  await settled()
  await p.waitForTimeout(75)
  const [a,,b]=(await pose())[0].eye
  assert(Math.hypot(a-x,b-z)<.35,'Missed a step '+[x,z,a,b])
 }
 const cleared=async()=>{
  await p.waitForFunction(()=>!brook.travel.life.directions.target)
  assert(await p.locator('.willow-bearing').isHidden())
  assert(!await p.evaluate(()=>brook.world.scene.getObjectByName('Golden willow leaves')?.visible))
 }
 try{
  await p.goto(url+'/?review&place='+start,{waitUntil:'domcontentloaded'})
  await settled()
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.locator('.willow-bearing').count(),0)
  assert(!await p.evaluate(()=>brook.world.scene.getObjectByName('Golden willow leaves')))
  if(start==='bridge'){
   await geography(p,width,height)
   await choose('library')
   await shot('bridge')
   await tap('#settings')
   await p.waitForFunction(()=>document.querySelector('.willow-bearing').hidden&&!brook.world.scene.getObjectByName('Golden willow leaves').visible)
   await tap('#overlay [data-do=close]')
   await bearing(null,'library')
   await tap('.willow-bearing button')
   await cleared()
   await choose('library')
   await step(0,1.84)
   await shot('on-deck')
   await step(2.46,.49) // Walk off the trail onto the fishing jetty.
   const [x,z]=await p.evaluate(()=>brook.travel.life.directions.walk.points[0])
   assert(x>1.65&&Math.abs(z)<1,'No new trail from the jetty')
   await step(0,.42)
   await step(-.12,-5.85)
   assert(await p.evaluate(()=>brook.travel.life.directions.gold.first>0),'Visible leaves did not advance with the visitor')
   await shot('fork')
   await step(-3.93,-6.68)
   await shot('garden')
   await step(-7.1,-7.52)
   await step(-7.69,-9.49)
   await shot('pots')
   const [a,,b]=geo.toWorld('library',[2.59,0,2.15])
   await step(a,b)
   await cleared()
   await shot('arrival')
   await choose('mill')
   await tap('#travelMode [data-do=resume]')
   await cleared()
  }else if(start==='cottage'){
   await tap('#stop [data-do=enter]')
   await p.waitForFunction(()=>brook.travel.room==='cottage'&&!brook.travel.motion)
   await choose('mill',/door/i)
   await shot('room')
   await p.evaluate(()=>brook.travel.life.go('attic'))
   await settled()
   await bearing(/ladder/i,'mill')
   await choose('cottage',/ladder/i)
   await shot('upstairs')
   await tap('#travelMode [data-do=exit]')
   await settled()
   await cleared()
   await choose('mill',/door/i)
   await tap('#travelMode [data-do=look-exit]')
   await settled()
   await shot('door')
   await tap('#pins [data-do=through]:visible')
   await p.waitForFunction(()=>!brook.travel.room&&!brook.travel.motion)
   await bearing(null,'mill')
   await shot('porch')
   await step(4.6,-7.38)
   await bearing(null,'mill')
   await shot('turn')
   await tap('.willow-bearing button')
   await cleared()
  }else{
   await choose('lake')
   const phase=()=>p.evaluate(()=>brook.travel.life.directions.gold.phase.value)
   const before=await phase()
   await step(10.52,8.37);await step(16.5,8.79)
   await step(19,6.7);await step(19,5.9)
   await p.evaluate(()=>brook.travel.orbit(0,-.21))
   await shot('steps')
   await step(19,2.18);await shot('stones')
   await step(19,-1.28);await step(18.3,-4);await step(20.1,-6)
   await step(24.24,-7.67)
   await cleared()
   if(reduced)assert.equal(await phase(),before,'Reduced motion animated the glints')
   await choose('post')
   await tap('#stop [data-do=rest-lake]');await settled()
   await p.waitForFunction(()=>document.querySelector('.willow-bearing').hidden)
   await tap('#travelMode [data-do=exit]');await settled()
   await bearing(null,'post')
   await tap('.willow-bearing button')
   await cleared()
  }
  assert.equal(await p.evaluate(()=>brook.world.render.getContext().getError()),0)
  assert.equal(await p.locator('.willow-bearing').count(),1)
  assert.equal(await p.evaluate(()=>brook.world.scene.children.filter(c=>c.name==='Golden willow leaves').length),1)
  console.log(label,width,start,'on foot, stable camera, no overlapping controls')
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{await p.close()}
}
try{
 await walk(320,568,'cottage',true)
 await walk(844,390,'cottage')
 await walk(430,932,'outlook',true)
 await walk(1440,900,'bridge')
 await walk(390,844,'bridge')
 assert.deepEqual(errors,[])
}finally{await browser.close()}

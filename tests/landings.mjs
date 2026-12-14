// Exercise rendered frames during actual user input. A final pose alone cannot
// detect an unwanted camera move, stale sky, or a discarded frame on reversal.
import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {basename,dirname,join} from 'node:path'
import {evidence} from './output.mjs'

const wk=process.argv.includes('--webkit')
const exe=webkit.executablePath(),local=join('.cache/browser-engines',basename(dirname(exe)),basename(exe))
const browser=wk?await webkit.launch({executablePath:existsSync(local)?local:exe}):await chromium.launch({channel:'chrome'})
const root=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const engine=wk?'webkit':'chrome'
const report={engine,version:browser.version(),visits:[],errors:[]}
const stops=['forest','bridge','signpost','library','river','mill','observatory','post','outlook']
const titles=['','Lantern Bridge','Village fork','Garden Library','Riverside Walk','Watermill Workshop','Hilltop Observatory','Post Office','Across the brook']
const next=['Bridge','Fork','Library','Riverside','Watermill','Observatory','Post office','Across the brook','Walk again']
const actions=['forward','fish','map','garden','rest-river','wheel','sky','enter','goto-cottage']

function installProbe(){
 const {world:w,travel:t}=brook
 const u=w.art.uniforms,finish=w.finish.u,camera=w.camera
 const direction=camera.position.clone()
 const get=id=>document.getElementById(id)
 const check=window.landingProbe={frames:null}
 function frame(){
  const l=t.current
  camera.getWorldDirection(direction)
  const mirror=w.brook.camera.position
  const surfaces=w.brook.group.children.reduce((mask,mesh,j)=>mask|(+mesh.visible<<j),0)
  return {
   at:t.pos,id:t.id,goal:t.goal,kind:t.motion?.kind,age:t.motion?.age,speed:t.speed,
   pose:[...l.eye,...l.target,l.fov,l.day,l.mist],
   camera:[...camera.position.toArray(),...direction.toArray(),camera.fov],
   blend:finish.remaining.value,copy:!!finish.earlier.value,caption:t.caption,
   heading:get('stop').hidden?'':get('stop').querySelector('h1')?.textContent,
   opacity:Number(get('stop').style.opacity),label:get('next-label').textContent,
   sky:w.art.sky.visible&&w.art.sky.material.visible,night:u.night.value,dusk:u.dusk.value,mist:u.mist.value,
   colors:[...u.skyTop.value.toArray(),...u.skyRim.value.toArray()],
   surfaces,mirror:surfaces?[mirror.x,-mirror.y,mirror.z]:[],
  }
 }
 check.frame=frame
 function observe(){
  if(check.frames)check.frames.push(frame())
  requestAnimationFrame(observe)
 }
 requestAnimationFrame(observe)
}

// Test the extents of the actual planter rims and bench. The heading and
// controls must leave the visible landmarks in reach on a narrow phone.
function portrait(id){
 const {world:w}=brook
 const node=id==='river'?w.scene.getObjectByName('In memory of three cities'):w.structures.outside.get(id)
 const points=id==='river'?[[-1.03,1.10,-.36],[1.03,1.10,-.36]]:
  [[0,1.17,.33],...[1.83,3.01,4.19].flatMap(x=>[[x-.4,.53,.31],[x+.4,.53,.31]])]
 const pixels=points.map(p=>{
  const v=node.localToWorld(w.camera.position.clone().fromArray(p)).project(w.camera)
  return [Math.round((v.x+1)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]
 })
 return {pixels,heading:Math.round(document.querySelector('#stop h1').getBoundingClientRect().top)}
}

async function visit(width,height,reduced){
 const mobile=width<height
 const tag=engine+'-'+width+'-'+(reduced?'still':'moving')
 const route={width,height,reduced,frames:0,steps:[],portrait:{},maxCameraError:0}
 const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:reduced?'reduce':'no-preference'})
 const shots=[]
 const cdp=mobile&&!wk?await p.context().newCDPSession(p):null
 const shot=id=>p.screenshot({path:evidence('screenshots/landings/'+tag+'-'+id+'.jpg'),quality:88})
 const delay=ms=>p.waitForTimeout(ms)
 const key=name=>p.keyboard.press(name)
 p.setDefaultTimeout(11000)
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/WebGL.*(INVALID|error|lost)/i.test(m.text()))report.errors.push(m.text().slice(0,270))})
 p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
 const settle=async i=>{
  await p.waitForFunction(i=>{
   const t=brook.travel
   return t.pos===i&&t.goal===i&&!t.busy&&!t.motion&&!brook.overlay.open
  },i)
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
 }
 const verify=f=>{
  const i=f.at,expected=shots[i]
  assert(Number.isInteger(i)&&expected,'Unexpected camera '+i)
  assert.equal(f.id,stops[i])
  assert.equal(f.speed,0)
  assert.deepEqual(f.pose,expected.pose,'Lens moved at '+f.id)
  assert.deepEqual(f.colors,expected.colors,'Stale sky at '+f.id)
  assert(f.sky&&f.colors.every(Number.isFinite))
  assert.equal(f.surfaces,expected.surfaces)
  const [x,y,z,a,b,c,fov,day,mist]=f.pose
  const length=Math.hypot(a-x,b-y,c-z)
  const camera=[x,y,z,(a-x)/length,(b-y)/length,(c-z)/length,fov]
  const error=Math.max(...camera.map((v,k)=>Math.abs(f.camera[k]-v)))
  assert(error<1e-7,'Renderer camera drift '+f.id+' '+error)
  route.maxCameraError=Math.max(error,route.maxCameraError)
  if(f.surfaces)assert.deepEqual(f.mirror,[x,y,z],'Stale reflection at '+f.id)
  const phase=Math.min(1,Math.max(0,(day-.43)/.57))
  assert(Math.abs(f.night-phase*phase*(3-2*phase))<1e-6,'Wrong night light')
  assert(Math.abs(f.dusk-(1-Math.abs(2*day-1)))<1e-6)
  assert.equal(f.mist,mist)
  if(i){
   assert.equal(f.heading,titles[i])
   assert.equal(f.label,next[i])
   assert(Math.abs(f.opacity-f.caption)<1e-5,'Caption faded on the wrong clock')
  }
  if(!f.kind||reduced){
   assert.equal(f.copy,false,'Stale copy at '+f.id)
   assert.equal(f.blend,0)
   assert.equal(f.caption,1)
  }
  if(reduced)assert.equal(f.kind,undefined)
 }
 const landing=async i=>{
  const state=await p.evaluate(action=>{
   const {travel:t,world:w}=brook
   const el=id=>document.getElementById(id)
   const visible=node=>!!node?.getClientRects().length
   const mode=t.pos?'stop':'welcome'
   const reachable=node=>{
    if(!visible(node)||node.disabled)return false
    const b=node.getBoundingClientRect()
    return node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
   }
   const gl=w.render.getContext()
   const [x,,z]=t.current.eye
   const {building,model}=t.life.sluice
   const falls=w.scene.children.filter(o=>o.name==='A hollow in the slate')
   const cascade={
    started:!!(building||model),attached:falls.length,
    complete:falls.length===1&&['Whitewater','Rising footway','The dark passage'].every(n=>falls[0].getObjectByName(n))
   }
   return {f:landingProbe.frame(),cascade,gl:gl.getError(),lost:gl.isContextLost(),valid:t.paths.open(x,z),
    controls:['welcome','route','stop','travelMode'].map(k=>visible(el(k))),
    action:reachable(el(mode).querySelector('[data-do="'+action+'"]'))&&
     (t.id!=='mill'||reachable(el(mode).querySelector('[data-do="enter"]'))),
    arrows:['back','forward'].every(k=>reachable(el('route').querySelector('[data-do="'+k+'"]'))),
    title:Number(getComputedStyle(el('welcome').querySelector('.title-list')).opacity),
    mode:t.mode,still:t.reduced}
  },actions[i])
  assert.equal(state.mode,'tour')
  assert.equal(state.still,reduced)
  assert(state.valid&&!state.lost&&state.gl===0,'Bad landing '+JSON.stringify(state))
  assert.deepEqual(state.controls,[!i,!!i,!!i,!!i])
  assert(state.action&&(!i||state.arrows),'Unreachable button at '+stops[i])
  if(!i)assert.equal(state.title,1)
  assert.equal(state.f.at,i)
  // The first pass should do no work on the title, begin off scene on
  // approach, then show one complete waterfall even with motion off.
  if(!shots[i]){
   if(i===0)assert.equal(state.cascade.started,false)
   if(i===3)assert.deepEqual(state.cascade,{started:true,attached:0,complete:false})
   shots[i]=state.f
   if([1,4,8].includes(i))assert(state.f.surfaces&1,'Missing river')
   if([3,5,6].includes(i))assert.equal(state.f.surfaces,0)
   if(mobile&&(i===3||i===4)){
    const crop=await p.evaluate(portrait,stops[i])
    for(const [x,y] of crop.pixels)assert(x>=3&&x<=width-3&&y>0&&y<crop.heading,JSON.stringify(crop))
    route.portrait[stops[i]]=crop
    await shot(stops[i])
   }
  }
  if(i===4)assert.deepEqual(state.cascade,{started:true,attached:1,complete:true})
  verify(state.f)
 }
 const record=async(from,to,perform,label,via)=>{
  await p.evaluate(()=>{landingProbe.frames=[landingProbe.frame()]})
  await perform()
  await settle(to)
  const frames=await p.evaluate(()=>{const list=landingProbe.frames;landingProbe.frames=null;return list})
  await landing(to)
  const order=[from]
  for(const f of frames){
   if(f.at!==order.at(-1))order.push(f.at)
   verify(f)
  }
  assert.deepEqual(order,via!==undefined?[from,via,to]:from===to?[from]:[from,to],label+' unexpected camera sequence')
  const blend=frames.filter(f=>f.blend>0)
  if(from!==to&&!reduced){
   assert(blend.length&&blend.every((f,j)=>f.copy&&f.at===to&&(!j||f.blend<=blend[j-1].blend)),label+' needs a single dissolve')
   if(from===0&&to===1)assert(frames.some(f=>f.at===0&&f.age>.54),'Title left early')
  }
  route.frames+=frames.length
  route.steps.push({label,from,to,frames:frames.length,blended:blend.length})
 }
 const swipe=async(d,dx=0,steps=8)=>{
  const y=d<0?Math.round(height*.32):Math.round(height*.67)
  const x=await p.evaluate(y=>{
   for(const x of [.698,.79,.62,.375,.51].map(k=>Math.round(innerWidth*k)))
    if(document.elementFromPoint(x,y)?.id==='landscape')return x
  },y)
  assert(x,'No reachable swiping surface')
  if(cdp){
   const touch=(type,f=0)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,
    touchPoints:type==='End'?[]:[{x:x+dx*f,y:y-d*f,id:1}]})
   await touch('Start')
   for(let j=1;j<=steps;j++)await touch('Move',j/steps)
   await touch('End')
  }else{
   // WebKit exposes native taps, but no touch-drag API in Playwright.
   await p.mouse.move(x,y)
   await p.mouse.down()
   await p.mouse.move(x+dx,y-d,{steps})
   await p.mouse.up()
  }
 }
 const wheel=async(d,selector)=>{
  await delay(255)
  if(selector)await p.locator(selector).hover()
  else await p.mouse.move(width/2,height*.46)
  await p.mouse.wheel(0,d*120)
 }
 const gesture=async(i,d)=>{
  if(mobile)await swipe(d*(height===844?209:126))
  else await wheel(d,({0:'#welcome [data-do=forward]',1:'#stop [data-do=fish]',2:'#route [data-do=forward]',6:'#pins [data-do=door-observatory]'})[i])
 }
 try{
  await p.goto(root+'/?review')
  // The houses can finish before dawn. Start comparing settled title,
  // sky and light only when the entrance has finished yielding to the walk.
  await p.waitForFunction(()=>window.brook?.world.structures.outside.size===8&&document.getElementById('loading').hidden)
  await p.evaluate(installProbe)
  await settle(0)
  await landing(0)
  if(mobile){
   await record(0,0,async()=>{await swipe(21);await swipe(41,78);await delay(110)},'Short and diagonal drags')
   if(!reduced)await record(0,0,async()=>{
    await swipe(209)
    await p.waitForFunction(()=>brook.travel.motion?.age>.06)
    // Input.dispatchTouchEvent waits for a compositor frame per move.
    // Release the reverse flick before the .665 s opening hold ends,
    // including on devices where those frames take longer than 70 ms.
    await swipe(-209,0,2)
   },'Reverse the first swipe')
  }else{
   await record(0,0,async()=>{
    await p.mouse.move(731,431)
    await p.mouse.wheel(140,18);await p.mouse.wheel(0,5);await delay(120)
   },'Horizontal and light wheel')
  }
  for(const d of [1,-1]){
   for(let j=0;j<8;j++){
    const i=d>0?j:8-j
    await record(i,i+d,()=>gesture(i,d),!mobile?'wheel':wk?'pointer':'swipe')
   }
   const edge=d>0?8:0
   await record(edge,edge,async()=>{
    await gesture(edge,d)
    await key(d>0?'PageDown':'PageUp')
    await key(d>0?'ArrowDown':'ArrowUp')
    await delay(140)
   },'Clamp at '+stops[edge])
  }
  if(mobile&&!reduced){
   // Reframing during the opening must resolve to one live, named view.
   // The captured frame cannot survive a drawing-buffer resize.
   await swipe(209)
   await p.waitForFunction(()=>brook.travel.motion?.age>.08)
   await p.setViewportSize({width:height,height:width})
   await settle(1)
   const landscape=await p.evaluate(()=>landingProbe.frame())
   assert.equal(landscape.heading,titles[1])
   assert.equal(landscape.copy,false)
   assert.equal(landscape.blend,0)
   assert.notDeepEqual(landscape.pose,shots[1].pose)
   await p.setViewportSize({width,height})
   await settle(1)
   await landing(1)
   route.rotated=true
  }
  if(!mobile){
   await record(0,1,async()=>{
    await wheel(1)
    for(const n of [105,89,76,61,53,44,37,31,27,23,19,16,14,12,10,8,6,5,4,3,2,1]){
     await delay(52);await p.mouse.wheel(0,n)
    }
   },'Momentum past the end of a cut')
   await record(1,2,async()=>{
    await p.keyboard.down('ArrowRight')
    try{await delay(430);await p.keyboard.down('ArrowRight')}finally{await p.keyboard.up('ArrowRight')}
   },'Ignore repeated key')
   await record(2,8,()=>key('End'),'End')
   await record(8,0,()=>key('Home'),'Home')
   if(!reduced){
    await record(0,0,async()=>{
     await wheel(1)
     await p.waitForFunction(()=>brook.travel.motion?.age>.07)
     await p.mouse.wheel(0,-120)
     await delay(180)
    },'Reverse during the title')
    await record(0,0,async()=>{
     await key('PageDown')
     await p.waitForFunction(()=>brook.travel.motion?.age>.1)
     await key('m')
     await p.waitForSelector('.map-index')
     await p.mouse.wheel(0,120)
     await key('Escape')
    },'Map interrupts the leaf')
    await record(0,8,()=>key('End'),'End after closing map')
    await record(8,7,async()=>{
     await key('ArrowLeft')
     await p.waitForFunction(()=>brook.world.finish.u.remaining.value>.1)
     await key('m')
     await p.waitForSelector('.map-index')
     await key('Escape')
    },'Map interrupts the dissolve')
    await record(7,7,async()=>{
     await key('PageUp')
     await p.waitForFunction(()=>brook.world.finish.u.remaining.value>.1)
     await key('PageDown')
    },'Reverse during the dissolve',6)
    // In the old implementation an accidental second click here sent
    // visitors all the way back to the title before they reached the bank.
    const forward=p.locator('#route [data-do=forward]')
    const spoken=await forward.getAttribute('aria-label')
    await record(7,8,async()=>{
     const b=await forward.boundingBox()
     const twice=()=>p.mouse.click(b.x+b.width/2,b.y+b.height/2)
     await twice()
     await p.waitForFunction(()=>brook.world.finish.u.remaining.value>.1)
     await twice()
     const actual=await p.evaluate(()=>brook.travel.goal)
     assert.equal(actual,8,'Double click restarted the tour before the last stop arrived')
    },'Double click across the brook')
    assert.equal(spoken,'Continue to '+next[7])
    assert.equal(await forward.getAttribute('aria-label'),'Restart walk')
    await forward.click()
    await settle(0)
    await landing(0)
   }
  }
  report.visits.push(route)
  console.log('PASS',tag,route.steps.length,'inputs',route.frames,'frames')
 }catch(e){
  console.error(tag,route.steps.at(-1),report.errors.slice(-2),await p.evaluate(()=>window.landingProbe?.frame()))
  await shot('failure')
  throw e
 }finally{await p.close()}
}
try{
 for(const reduced of [false,true]){
  if(!process.argv.includes('--mobile'))await visit(1440,900,reduced)
  if(!process.argv.includes('--desktop'))await visit(reduced?320:390,reduced?568:844,reduced)
 }
 assert.deepEqual(report.errors,[])
 await writeFile(evidence('checkpoints/landings-'+engine+'.json'),JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}

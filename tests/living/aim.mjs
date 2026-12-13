// Exercise real Pointer Lock and centre-ray actions. No synthetic locked state.
import {chromium} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'

const target='.cache/living/aim'
await mkdir(target,{recursive:true})
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const errors=[]
const p=await browser.newPage({viewport:{width:1280,height:800}})
p.setDefaultTimeout(9000)
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,105))})
const load=async place=>{
 await p.goto(url+'/?review&place='+place)
 await p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy)
}
const shot=label=>p.screenshot({path:target+'/'+label+'.jpg',quality:90})
const press=k=>p.keyboard.press(k)
const lock=async()=>{
 await press('v')
 await p.waitForFunction(()=>document.pointerLockElement?.id==='landscape'&&!document.querySelector('#reticle').hidden)
 const r=await p.locator('#reticle i').boundingBox()
 assert(r&&Math.abs(r.x+r.width*.5-640)<.51&&Math.abs(r.y+r.height*.5-400)<.51,JSON.stringify(r))
}
const unlocked=()=>p.waitForFunction(()=>!document.pointerLockElement&&document.querySelector('#reticle').hidden)
const status=()=>p.evaluate(()=>{
 const {travel:t,hud}=brook
 return {room:t.room,inside:t.inside.level,mode:t.mode,busy:t.busy,locked:!!document.pointerLockElement,
  label:document.querySelector('#reticle span').textContent,hit:hud.pick(innerWidth/2,innerHeight/2,true),
  eye:t.current.eye,aim:t.current.target,motion:t.motion?.kind}
})
const aim=async key=>{
 await p.evaluate(key=>{
  const {travel:t,hud}=brook
  const pos=t.life.props.get(key)?.where||hud.pins.find(b=>b.btn.dataset.do===key)?.pos
  if(!pos)throw Error('No location for '+key)
  t.current={...t.current,target:[...pos]};t.ownLook()
 },key)
 await p.waitForTimeout(235)
 const now=await status()
 assert.equal(now.hit,key,JSON.stringify(now))
 assert(now.label&&!['Use','undefined'].includes(now.label),JSON.stringify(now))
}
try{
 await load('post&view=door')
 await lock()
 await p.waitForFunction(()=>document.querySelector('#reticle span').textContent==='Walk outside')
 await shot('threshold')
 await p.mouse.down();await p.mouse.up()
 await p.waitForFunction(()=>!brook.travel.room&&!brook.travel.motion)
 const outside=await status()
 assert.equal(outside.mode,'walk')
 assert(outside.locked)
 await press('Escape')
 await unlocked()
 assert.equal((await status()).mode,'walk')
 console.log('PASS The opening itself responds to a centre click, Escape frees the pointer and keeps the walk')
 await load('cottage')
 await lock()
 await aim('door-cottage')
 await shot('entrance')
 await press('Enter')
 await p.waitForFunction(()=>brook.travel.room==='cottage'&&!brook.travel.motion)
 assert((await status()).locked)
 await aim('room-cottage-sash-0')
 const name=(await status()).label
 assert.match(name,/^Open the .+ window$/)
 await shot('window')
 await press('Space')
 await p.waitForFunction(name=>document.querySelector('#reticle span').textContent===name,name.replace('Open','Close'))
 await shot('open')
 await press('Enter')
 await p.waitForFunction(name=>document.querySelector('#reticle span').textContent===name,name)
 console.log('PASS Enter at the cottage, window responds to Space and Enter with live action labels')
 await aim('paint')
 await p.mouse.down();await p.mouse.up()
 await unlocked()
 await p.waitForFunction(()=>brook.overlay.open&&brook.player.active==='paint')
 await press('Escape')
 await p.waitForFunction(()=>!brook.overlay.open)
 assert.equal((await status()).room,'cottage')
 assert(!(await status()).locked)
 console.log('PASS Selecting an activity releases lock. Dismissing it leaves the pointer free')
 await load('library&view=door')
 await lock()
 await press('Escape');await unlocked()
 assert.equal((await status()).room,'library')
 await p.waitForTimeout(1350)
 await lock()
 await press('Tab');await unlocked()
 assert.equal((await status()).room,'library')
 console.log('PASS Escape and Tab do not leave a room')
 await p.addInitScript(()=>Object.defineProperty(HTMLCanvasElement.prototype,'requestPointerLock',{value:undefined,configurable:true}))
 await load('library')
 assert(await p.locator('#lookLock').isHidden())
 await press('v')
 await p.waitForFunction(()=>!document.querySelector('#notice').hidden)
 assert.match(await p.locator('#notice').textContent(),/Drag to look/)
 await unlocked()
 const before=(await status()).aim
 await p.mouse.move(413,521);await p.mouse.down()
 await p.mouse.move(543,502,{steps:6});await p.mouse.up()
 assert.notDeepEqual((await status()).aim,before)
 console.log('PASS No lock API leaves drag and keyboard controls usable')
 assert.deepEqual(errors,[])
}catch(e){
 console.log(JSON.stringify(await status().catch(()=>({}))),errors)
 await shot('last')
 throw e
}finally{await browser.close()}

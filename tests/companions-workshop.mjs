import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {evidence} from './output.mjs'

const base=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const chrome=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const shot=evidence('.cache/companions-tests/')
async function test(width,height,touch,still){
 const tag=String(width)
 const p=await chrome.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
 const errors=[]
 p.setDefaultTimeout(18000)
 p.on('pageerror',e=>errors.push(e.message))
 const tap=q=>touch?p.tap(q):p.click(q)
 const idle=()=>p.waitForFunction(()=>document.querySelector('.arm-visit')?.dataset.moving==='false')
 const angles=()=>p.locator('.arm-joints input').evaluateAll(list=>list.map(el=>el.valueAsNumber))
 const image=k=>p.screenshot({path:shot+tag+'-'+k+'.jpg',quality:88,scale:'css'})
 const state=()=>p.evaluate(()=>{
  const root=document.querySelector('.arm-visit')
  const scene=brook.world.scene
  const by=id=>scene.getObjectByName(id)
  return {holding:root.dataset.holding,fitted:Number(root.dataset.fitted),
   arm:['Shoulder','Elbow','Wrist','Palm','Left','Right'].map(n=>{
    const part=by('Arm'+n);return [...part.position.toArray(),...part.quaternion.toArray()].map(v=>Math.round(v*1e5))
   }),pieces:['Cog','Bearing','Star'].map(name=>by('Sorting attachment').getObjectByName(name).position.toArray().map(v=>Math.round(v*1e5)))}
 })
 const center=async q=>{
  const {x,y,width,height}=await p.locator(q).boundingBox()
  return [x+width/2,y+height/2]
 }
 const assertLayout=async()=>{
  const problems=await p.evaluate(()=>{
   const controls=[...document.querySelectorAll('.arm-visit :is(button,input)')].filter(e=>e.getClientRects().length)
   return controls.filter(el=>{
    const r=el.getBoundingClientRect()
    const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
    return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.width<43||r.height<43||(!el.contains(hit)&&!el.hasAttribute('data-arm-handle'))
   }).map(el=>el.outerHTML.slice(0,126))
  })
  assert.deepEqual(problems,[])
 }
 const run=async op=>{
  const sel=typeof op==='number'?'[data-arm-slot="'+op+'"]':'[data-arm-'+op+']'
  await tap(sel)
  await idle()
 }
 const lab=async()=>{
  if(p.url()===base+'/?review#workbench')await p.reload({waitUntil:'domcontentloaded'})
  else await p.goto(base+'/?review#workbench',{waitUntil:'domcontentloaded'})
  await p.waitForSelector('[data-arm=held]')
  await tap('[data-arm-lab]')
  await idle()
  await p.waitForFunction(()=>document.querySelector('[data-arm-slot]')?.getBoundingClientRect().x>0)
 }
 const drag=async(target,cancel=false)=>{
  const start=await center('[data-arm-handle]')
  const end=await center('[data-arm-slot="'+target+'"]')
  if(touch){
   const cdp=await p.context().newCDPSession(p)
   const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
   await send('touchStart',...start)
   await send('touchMove',...end)
   await send(cancel?'touchCancel':'touchEnd')
   await cdp.detach()
  }else{
   await p.mouse.move(...start)
   await p.mouse.down()
   await p.mouse.move(...end,{steps:7})
   if(cancel)await p.keyboard.press('Escape')
   await p.mouse.up()
  }
  await idle()
 }
 try{
  await lab()
  await assertLayout()
  await image('manual')
  const start=await state(),rest=await angles()
  await p.keyboard.press('d')
  await p.keyboard.press('w')
  await p.keyboard.press('q')
  const changed=await angles()
  assert.ok(changed.every((v,i)=>Math.abs(v-rest[i])===1),JSON.stringify([rest,changed]))
  await run('reset')
  await drag(2,true)
  assert.deepEqual(await state(),start)
  await run('record')
  await p.keyboard.press('d')
  await drag(1)
  assert.equal((await state()).holding,'Bearing')
  await image('grip')
  const occupied=await center('[data-arm-slot="0"]')
  if(touch)await p.touchscreen.tap(...occupied)
  else await p.mouse.click(...occupied)
  assert.equal((await state()).holding,'Bearing','An occupied station must not stack pieces')
  await run(5)
  assert.equal((await state()).fitted,1)
  if(still)await run(0)
  else{
   await tap('[data-arm-slot="0"]')
   await tap('[data-journal]')
   const paused=await state()
   await p.waitForTimeout(423)
   assert.deepEqual(await state(),paused)
   await p.keyboard.press('Escape')
   await idle()
  }
  for(const n of [4,2,3])await run(n)
  const complete=await state()
  assert.equal(complete.fitted,3)
  await run('record')
  await image('sorted')
  await run('reset')
  assert.deepEqual(await state(),start)
  await lab()
  await run('replay')
  assert.deepEqual(await state(),complete,'A saved program must restore all contacts after a reload')
  await tap('[data-arm-demo]')
  const pose=await p.evaluate(()=>{
   const scene=brook.world.scene
   const visible=id=>scene.getObjectByName(id).visible
   return [visible('ArmStand'),visible('ArmStar'),visible('Sorting attachment'),Math.abs(scene.getObjectByName('ArmCable').rotation.y)]
  })
  assert.deepEqual(pose,[true,true,false,0])
  await tap('[data-arm-lab]')
  await idle()
  await tap('[data-exit]')
  await p.waitForFunction(()=>!brook.world.scene.getObjectByName('Sorting attachment'))
  assert.deepEqual(errors,[])
  console.log('PASS',tag,still?'still':'animated','joint keys, drag cancellation, grip, 3 castings, reload, replay, demo, disposal')
 }catch(error){
  await image('error')
  console.error(tag,errors,await p.locator('.wbp-line').allTextContents())
  throw error
 }finally{await p.close()}
}
try{
 for(const size of [[1440,900,false,false],[390,844,true,false],[320,568,true,true],[844,390,true,true]]){
  if(process.argv.length===2||process.argv.includes(String(size[0])))await test(...size)
 }
}finally{await chrome.close()}

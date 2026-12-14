import {strict as assert} from 'node:assert'
import {chromium,webkit} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
const wk=process.argv.includes('--webkit')||process.env.WILLOW_BROWSER==='webkit'
const folder='.cache/living/unseal-'+(wk?'webkit':'chrome')
const base=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const b=wk?await webkit.launch():await chromium.launch({channel:'chrome',args:['--mute-audio']})
await mkdir(folder,{recursive:true})
const results=[]
async function run(w,h,still){
 const touch=w<900
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
 p.setDefaultTimeout(19500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,184))})
 const tap=id=>touch?p.tap(id):p.click(id)
 const shot=name=>p.screenshot({path:folder+'/'+w+'-'+name+'.jpg',quality:94,scale:'css'})
 const state=()=>p.evaluate(()=>[brook.travel.id,brook.travel.mode,brook.travel.room,brook.world.room,brook.travel.current])
 const ready=()=>p.waitForFunction(()=>window.brook?.world.structures.outside.size===8&&!brook.travel.motion&&!brook.travel.busy)
 const start=async()=>{
  await ready()
  await tap('#stop [data-do=shrine]')
  await p.waitForSelector('[data-activity=shrine]')
 }
 const frame=(t)=>p.waitForFunction(t=>{
  const scene=brook.world.views.active?.unseal
  return scene?.shot==='tree'&&scene.age>t
 },t)
 const reset=async()=>{
  await p.waitForSelector('[data-watch-tree]:visible')
  const restored=await p.evaluate(()=>{
   const w=brook.world,tree=w.structures.outside.get('tree')
   return [tree.getObjectByName('Door').rotation.y,tree.getObjectByName('TreeGlow').visible,
    !!w.finish.u.earlier.value,w.finish.u.remaining.value,!!w.scene.getObjectByName('Beneath the old branches')?.visible]
  })
  assert.deepEqual(restored,[0,true,false,0,false])
 }
 try{
  await p.addInitScript(()=>{
   if(!localStorage.getItem('willow.brook.play.2'))localStorage.setItem('willow.brook.play.2',JSON.stringify({flowers:1,mill:true}))
  })
  await p.goto(base+'/?review&place=shrine')
  await start()
  const before=await state()
  await tap('[data-seal="2"]')
  assert.equal(await p.locator('[data-unseal]').count(),0)
  for(let i=0;i<3;i++){await tap('[data-seal="'+i+'"]');await p.waitForTimeout(158)}
  assert.equal(await p.evaluate(()=>brook.player.state.shrine),true)
  if(still){
   assert.equal(await p.locator('[data-unseal]').count(),0)
   await tap('[data-watch-tree]')
   await frame(.16)
  }else{
   await p.waitForSelector('[data-unseal=guardian]')
   await p.waitForTimeout(1256)
   await shot('guardian')
   await frame(1.373);await shot('wing')
   await frame(2.816);await shot('star')
   await frame(3.53);await shot('arch')
   await frame(5.078)
  }
  await shot('door')
  const angle=await p.evaluate(()=>brook.world.structures.outside.get('tree').getObjectByName('Door').rotation.y)
  assert.ok(angle>.61,angle)
  assert.deepEqual(await state(),before)
  if(still)await tap('[data-skip-tree]')
  await reset();await shot('awake')
  assert.deepEqual(await state(),before)
  await tap('[data-watch-tree]')
  await frame(.46)
  await tap('[data-journal]')
  await p.waitForFunction(()=>brook.player.suspended)
  const time=()=>p.evaluate(()=>brook.world.views.active.unseal.age)
  const frozen=await time()
  await p.waitForTimeout(421)
  assert.equal(await time(),frozen)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.player.suspended)
  await tap('[data-skip-tree]')
  await reset()
  await tap('[data-watch-tree]')
  await frame(still?.07:1.357)
  await p.keyboard.press('Escape')
  await reset()
  await tap('[data-exit]')
  await p.waitForFunction(()=>!brook.player.active)
  assert.deepEqual(await state(),before)
  await p.reload();await start()
  await reset()
  await tap('[data-follow]')
  await p.waitForFunction(()=>brook.travel.life.directions.target==='tree')
  assert.deepEqual(await state(),before)
  assert.deepEqual(errors,[])
  results.push({w,h,still,angle})
  console.log('PASS',w,angle)
 }catch(e){
  console.log(w,errors,await p.evaluate(()=>document.querySelector('.wbp')?.innerText?.slice(0,180)))
  await shot('error');throw e
 }finally{await p.close()}
}
try{
 for(const row of [[1440,900,false],[390,844,false],[320,568,true],[844,390,false]])
  if(!process.argv.some(a=>/^\d+$/.test(a))||process.argv.includes(String(row[0])))await run(...row)
 await writeFile(folder+'/visits.json',JSON.stringify(results,null,2)+'\n')
}finally{await b.close()}

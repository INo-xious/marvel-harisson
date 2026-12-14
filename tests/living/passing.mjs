// Observe the regular village clock before holding selected poses for
// review. Draws here use the production shaders, depth, shadows and water.
import {strict as assert} from 'node:assert'
import {chromium,webkit} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
const wk=process.argv.includes('--webkit')||process.env.WILLOW_BROWSER==='webkit'
const folder='.cache/living/passing-'+(wk?'webkit':'chrome')
const base=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const browser=wk?await webkit.launch():await chromium.launch({channel:'chrome',args:['--mute-audio']})
await mkdir(folder,{recursive:true})
const results=[]
async function run(w,h,still){
 const touch=w<930
 const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,352))})
 p.setDefaultTimeout(24000)
 const shot=name=>p.screenshot({path:folder+'/'+w+'-'+name+'.jpg',quality:94,scale:'css'})
 const ready=()=>p.waitForFunction(()=>window.brook?.world.structures.outside.size===8&&!brook.travel.busy&&!brook.travel.motion)
 try{
  await p.goto(base+'/?review&place=forest&weather=clear')
  await ready()
  const original=await p.evaluate(()=>brook.travel.current)
  const sample=()=>p.evaluate(()=>{
   const world=brook.world
   const rabbits=world.scene.getObjectByName('The chestnut rabbit')
   const family=world.scene.getObjectByName('River mandarin')
   const owl=world.scene.getObjectByName('The post office owl')
   return {t:world.time,poses:[rabbits,family,owl].map(m=>m.position.toArray()),joints:[rabbits,family,owl].map(m=>m.material.uniforms.joints.value.length)}
  })
  const from=await sample()
  await p.waitForTimeout(641)
  const to=await sample()
  assert.deepEqual(from.joints,[16,16,16])
  if(still)assert.deepEqual(to,from)
  else{
   assert(to.t>from.t)
   assert.notDeepEqual(to.poses[1],from.poses[1])
  }
  assert.deepEqual(original,await p.evaluate(()=>brook.travel.current))
  const stats=await p.evaluate(()=>{
   const world=brook.world
   const find=name=>world.scene.getObjectByName(name)
   const birds=[find('River mandarin'),find('Duckling 1'),find('Duckling 2'),find('Duckling 3')]
   const eye=world.camera.position.clone().set(6,2,3)
   const time=12.3
   const flock=world.ducklings
   flock.step(time,eye,false,false,.23)
   const sail=birds[0].position.clone()
   for(let i=0;i<20;i++)flock.step(time+i/60,eye,false,false,.23,sail)
   const depth=birds[0].position.y
   for(let i=20;i<129;i++)flock.step(time+i/60,eye,false,false,.23)
   const afloat=birds[0].position.y
   const all=[...birds,find('Wakes of the passing family'),find('The chestnut rabbit'),find('The smaller rabbit'),find('The post office owl')]
   world.rabbits.step(time,eye,false,false)
   world.owl.step(time,eye,false,false,.8,true)
   const inView=all.filter(m=>m.visible).length
   flock.step(time,eye,true,false,.23)
   world.rabbits.step(time,eye,true,false)
   world.owl.step(time,eye,true,false,.8,true)
   const indoors=all.filter(m=>m.visible).length
   const draw=world.draw.bind(world)
   window.pose={time:3.8}
   world.draw=(lens,dt,still)=>{
    const q=window.pose
    world.time=q.time
    world.rabbits.t=world.rabbits.last=q.time
    world.owl.clock=world.owl.last=q.time
    world.n=0
    draw(q.eye?{...lens,...q,mist:0}:lens,0,still)
   }
   return {inView,indoors,depth,afloat}
  })
  assert.equal(stats.indoors,0)
  assert.equal(stats.inView,8)
  assert(stats.depth<-.59&&Math.abs(stats.afloat)<.06,JSON.stringify(stats))
  await p.addStyleTag({content:'#world>*:not(canvas):not(#vignette){visibility:hidden!important}'})
  const frame=async(name,time,eye,target,fov,day=.172)=>{
   const info=await p.evaluate(async q=>{
    window.pose=q
    const w=brook.world
    for(let i=0;i<3;i++)await new Promise(ok=>requestAnimationFrame(ok))
    const gl=w.render.getContext()
    return [gl.getError(),w.render.info.render.calls]
   },{time,eye,target,fov,day})
   assert(info[0]===0&&info[1]>10,String(info))
   await shot(name)
  }
  const tall=w<h
  await frame('path',5.801)
  await frame('rabbits',4.345,[2.86,1.482,tall?17.072:16.42],[2.733,1.261,14.159],tall?91:43)
  await frame('family',.45,[5.83,.771,4.262],[6.773,.193,2.31],tall?91:43)
  await frame('wake',2.213,[4.004,1.375,4.462],[5.642,.173,2.31],tall?74:41,.744)
  if(!still){
   await frame('flight',8.631,[14.273,3.922,-7.074],[16.479,4.139,-5.969],tall?59:35,.643)
   await frame('asleep',14,[13.828,3.328,-8.128],[14.11,3.199,-10.019],tall?48:38,.14)
  }
  await frame('post',10.321,[13.75,3.291,-8.588],[14.11,3.22,-10.019],tall?47:37,.841)
  assert.deepEqual(errors,[])
  console.log('PASS',w,{still,...stats})
  results.push({w,h,still,from,to,...stats})
 }finally{await p.close()}
}
try{
 for(const r of [[1440,900,false],[390,844,false],[320,568,true],[844,390,false]])
  if(!process.argv.some(a=>/^\d+$/.test(a))||process.argv.includes(String(r[0])))await run(...r)
 await writeFile(folder+'/visits.json',JSON.stringify(results,null,2)+'\n')
}finally{await browser.close()}

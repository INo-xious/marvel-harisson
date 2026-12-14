import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/hollow-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const b=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const rows=[]
async function test(width,height,still=false){
 const touch=width<890
 const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
 const errors=[],loads=[]
 p.setDefaultTimeout(14400)
 p.on('pageerror',e=>errors.push(e.stack||e.message))
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('could not open'))errors.push(m.text().slice(0,470))})
 p.on('request',r=>{if(r.url().match(/\/hollow[-/].*\.js/))loads.push(r.url())})
 const shot=async label=>p.screenshot({path:out+'/'+width+'-'+label+'.jpg',quality:96,scale:'css'})
 const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&!brook.travel.route.length&&brook.world.structures.outside.size>=7)
 const tap=q=>touch?p.tap(q):p.click(q)
 const stop=k=>tap('#stop [data-do='+k+']')
 const pool=async()=>{
  await p.goto(url+'/?place=river&review',{waitUntil:'domcontentloaded'})
  await wait()
  await p.evaluate(()=>brook.travel.click(-23.79,-4.871))
  await wait()
  await stop('sluice')
  await p.waitForFunction(()=>brook.travel.paths.fallsOpen)
  await stop('enter-grotto');await wait()
  await p.waitForFunction(()=>brook.travel.life.sluice.listening&&brook.travel.life.sluice.calling===-1)
 }
 try{
  await pool()
  console.log(width,'Echo pool')
  await shot('echo')
  for(const n of [1,2,0])await stop('echo-'+n)
  await p.waitForSelector('[data-do=rain-answer]')
  await p.waitForTimeout(381)
  await shot('earned')
  if(width===390){
   await tap('#tools [data-do=satchel]')
   await tap('[data-item=rain-chime]')
   await tap('[data-gear=echo]')
  }else await stop('rain-answer')
  await p.waitForFunction(()=>brook.travel.life.sluice.calling===-1)
  await stop('echo-0')
  assert.equal(await p.evaluate(()=>brook.travel.paths.hollowOpen),false)
  for(const n of [2,0,1])await stop('echo-'+n)
  if(!still){
   await p.waitForFunction(()=>brook.travel.life.sluice.gap>.362)
   await shot('opening')
  }
  await p.waitForSelector('#stop [data-do=into-hollow]')
  assert.equal(loads.length,0)
  await shot('open')
  console.log(width,'Open')
  await stop('into-hollow')
  if(!still){
   await p.waitForSelector('[data-passage=entering]')
   await p.waitForFunction(()=>brook.travel.life.sluice.visit?.start>1.03)
   await shot('threshold')
   await p.waitForFunction(()=>Number(document.querySelector('.blue-hour')?.style.opacity)>.99)
   await shot('loading')
   await p.waitForFunction(()=>brook.travel.life.sluice.visit?.end>1.37)
   await shot('coming-out')
  }
  await p.waitForSelector('[data-passage=inside]')
  await p.waitForTimeout(583)
  await shot('landing')
  const stats=await p.evaluate(()=>({...brook.world.render.info.render,memory:brook.world.render.info.memory}))
  console.log(width,loads.length,'chunks',stats)
  assert.equal(loads.length,1)
  const use=name=>tap('.hollow-play [data-hollow='+name+']')
  const at=phase=>p.waitForSelector('[data-passage=inside] .hollow-play[data-view='+phase+']')
  const f=selector=>p.locator('.hollow-play '+selector).boundingBox()
  const check = async phase=>{
   await at(phase)
   const bad=await p.evaluate(()=>[...document.querySelectorAll('.hollow-play button')].filter(el=>{
    const b=el.getBoundingClientRect()
    return b.width>0&&(b.left<0||b.right>innerWidth+.1||b.top<0||b.bottom>innerHeight+.1||b.height<41)
   }).map(e=>e.outerHTML.slice(0,90)))
   assert.deepEqual(bad,[])
  }
  await check('rim')
  const moved=()=>p.evaluate(()=>document.querySelector('.hollow-play')?.dataset.view)
  if(!touch&&!kit){
   await p.keyboard.press('v')
   await p.waitForFunction(()=>document.pointerLockElement?.classList.contains('hollow-play'))
   await p.waitForSelector('.hollow-play[data-aim] .cave-aim')
   const cross=await f('.cave-aim')
   assert.ok(cross&&Math.abs(cross.x+cross.width/2-width/2)<1&&Math.abs(cross.y+cross.height/2-height/2)<1)
   await shot('locked')
   await p.keyboard.press('Escape')
   await p.waitForFunction(()=>!document.pointerLockElement)
   await at('rim')
  }
  if(touch){
   const b=await f('.cave-stick')
   assert.ok(b&&b.x+b.width<width*.41)
   await p.mouse.move(b.x+b.width*.5,b.y+8);await p.mouse.down()
  }else await p.keyboard.down('w')
  await p.waitForTimeout(still?361:512)
  if(touch)await p.mouse.up()
  else await p.keyboard.up('w')
  await shot('pulse')
  console.log(width,'Step',await moved())
  if(width===1440)await p.mouse.wheel(0,174)
  else await use('lake')
  if(!still){
   await at('walking')
   await p.waitForTimeout(2273)
   await shot('trail')
  }
  await check('lake')
  await p.waitForTimeout(still?90:1563)
  await shot('lake')
  await use('ring')
  await check('cast')
  await shot('shoal')
  if(width===1440){
   await p.mouse.click(width*.415,height*.54)
   await check('cast')
   assert.equal(await p.locator('[data-pool]').textContent(),'Left pool')
   await p.keyboard.press('ArrowRight')
   assert.equal(await p.locator('[data-pool]').textContent(),'Middle pool')
   await p.keyboard.press('Enter')
  }else{
   await use('previous')
   assert.equal(await p.locator('[data-pool]').textContent(),'Left pool')
   await use('cast')
  }
  if(!still){
   await check('wait');await p.waitForTimeout(1098)
   await shot('line')
  }
  await check('bite')
  await shot('bite')
  if(width===390){
   await at('missed')
   await use('cast')
   await at('bite')
  }
  await use('lift')
  await check('fight')
  const meter=(name,level,up=true)=>p.waitForFunction(([name,level,up])=>{
   const e=document.querySelector('.hollow-play [data-'+name+']')
   return !e||!!e.closest('[hidden]')||e.hasAttribute('aria-valuenow')&&(up?Number(e.getAttribute('aria-valuenow'))>=level:Number(e.getAttribute('aria-valuenow'))<=level)
  },[name,level,up])
  if(width===1440){
   // Real keyboard holds must give up the rod before it snaps.
   for(let i=0;i<5;i++){
    await p.keyboard.down('Enter')
    await meter('tension',68)
    await p.keyboard.up('Enter')
    if(i===0)await shot('fight')
    if(await moved()!=='fight')break
    await meter('tension',7,false)
   }
  }else{
   if(width===390){
    // Releasing a pointer resting on the changed label still stops the pull.
    const box=await f('[data-hollow=reel]')
    await p.mouse.move(box.x+box.width*.5,box.y+17);await p.mouse.down()
    await meter('tension',63)
    await p.mouse.up()
    await meter('tension',19,false)
   }
   await use('gentle')
   assert(await p.evaluate(()=>brook.player.state.gentle))
   await shot('fight')
   for(let j=0;j<9&&await moved()==='fight';j++){await use('reel');await p.waitForTimeout(661)}
  }
  await check('caught')
  await p.waitForTimeout(263)
  await shot('fish')
  assert.equal(await p.evaluate(()=>brook.travel.life.has('glassfin-scale')),true)
  await use('release')
  await at('lake')
  console.log(width,'Fish')
  await use('mist')
  if(!still){
   await at('walking')
   await p.waitForTimeout(2043)
   await shot('mist')
  }
  await check('spring')
  await p.waitForTimeout(still?97:1777)
  await shot('spring')
  await use('sit')
  await check('seated')
  await p.waitForTimeout(still?190:2402)
  await shot('fireflies')
  if(touch)await use('rise')
  else await p.keyboard.press('Escape')
  await at('spring')
  await p.waitForTimeout(still?137:935)
  await use('back')
  if(!still){
   await p.waitForFunction(()=>document.querySelector('[data-passage=return]')&&brook.travel.life.sluice.visit.end>.31,null,{timeout:31500})
   await shot('return-passage')
   await p.waitForFunction(()=>brook.travel.life.sluice.visit?.end>2.96)
   await shot('leaving')
  }
  await p.waitForFunction(()=>!brook.travel.life.sluice.visit&&brook.overlay.kind==='',undefined,{timeout:30844})
  await p.waitForSelector('#stop [data-do=into-hollow]')
  await shot('returned')
  assert.ok(await p.evaluate(()=>brook.travel.life.sluice.listening))
  const after=await p.evaluate(()=>({...brook.world.render.info.memory}))
  console.log(width,'Returned',after)
  if(still||width===1440){
   await pool()
   await p.waitForSelector('#stop [data-do=into-hollow]')
   await stop('into-hollow')
   await at('rim')
   await p.keyboard.press('Escape')
   await p.waitForSelector('#stop [data-do=into-hollow]')
   await tap('#tools [data-do=satchel]')
   await tap('[data-item=glassfin-scale]')
   await p.waitForTimeout(still?127:712)
   await shot('keepsake')
  }
  assert.deepEqual(errors,[])
  rows.push({width,height,still,stats,after})
  console.log('PASS',width,'Mooncap Hollow')
 }catch(e){
  console.log(width,errors.slice(0,4),await p.evaluate(()=>[document.querySelector('#stop')?.innerText,window.brook?.travel.current,document.querySelector('#overlay')?.innerText?.slice(0,220)]))
  await shot('error')
  throw e
 }finally{await p.close()}
}
try{
 for(const row of [[1440,900,false],[390,844,false],[320,568,true],[844,390,false]]){
  if(!process.argv.some(arg=>/^\d+$/.test(arg))||process.argv.includes(String(row[0])))await test(...row)
 }
 await writeFile(out+'/journeys.json',JSON.stringify(rows,null,2)+'\n')
}finally{await b.close()}

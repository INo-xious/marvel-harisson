import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const folder='.cache/living/moonlight-'+(kit?'webkit':'chrome')
await mkdir(folder,{recursive:true})
const b=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const rows=[]
async function test(width,height,still=false){
 const touch=width<900,p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,282))})
 p.setDefaultTimeout(17000)
 const shot=n=>p.screenshot({path:folder+'/'+width+'-'+n+'.jpg',quality:94})
 const click=q=>touch?p.tap(q):p.click(q)
 const here=()=>p.evaluate(()=>[brook.travel.current,brook.travel.room,brook.travel.id,brook.world.room,brook.travel.mode])
 try{
  await p.goto(url+'/?review&place=observatory')
  await p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy)
  await click('#stop [data-do=enter]')
  await p.waitForFunction(()=>brook.travel.room==='observatory'&&!brook.travel.motion&&!brook.travel.busy)
  await click('#stop [data-do=sky]')
  await p.waitForTimeout(606)
  await click('[data-scope]')
  await p.waitForSelector('[data-sky=aim]')
  await click('[data-east]');await click('[data-east]')
  await p.waitForSelector('[data-sky=trace]')
  await p.waitForTimeout(237)
  const pos=await here()
  await p.evaluate(()=>{
   window.series=[]
   const sample=()=>{
    const {world:w}=brook
    const phase=document.querySelector('[data-moon]')?.dataset.moon
    const k=w.scene.getObjectByName('Moon koi')
    if(phase)window.series.push([phase,w.brook.u.sketch.value,...k.position.toArray(),w.finish.u.remaining.value,w.pool.root.visible])
    if(window.series.length<1400&&brook.player.active)requestAnimationFrame(sample)
   }
   requestAnimationFrame(sample)
  })
  for(let i=1;i<7;i++)await click('[data-star="'+i+'"]')
  await p.waitForSelector('[data-sky=complete]')
  if(still){
   assert.equal(await p.locator('[data-moon]').count(),0)
   await click('[data-reflection]')
  }
  assert.equal(await p.evaluate(()=>brook.player.state.stars),1)
  for(const key of ['river','pond']){
   await p.waitForSelector('[data-moon='+key+']')
   await p.waitForFunction(()=>brook.world.pool.root.visible&&brook.world.scene.getObjectByName('Moon koi').position.y>.441)
   await shot(key)
   assert.deepEqual(await here(),pos)
  }
  await p.waitForSelector('[data-sky=complete]:not([data-moon])')
  assert.deepEqual(await here(),pos)
  const series=await p.evaluate(()=>window.series)
  for(const name of ['river','pond']){
   const s=series.filter(a=>a[0]===name)
   assert.ok(s.length>2)
   const crest=s.reduce((a,b)=>a[3]>b[3]?a:b)
   assert.ok(crest[3]>.48&&crest[6])
   assert.ok(Math.abs(crest[2]-(name==='river'?8.31:24.62))<.63)
   if(!still){
    assert.ok(s.some(a=>a[1]>.13&&a[1]<.83))
    assert.ok(s.some(a=>a[5]>.29&&a[5]<.93))
   }
  }
  await shot('back')
  await click('[data-reflection]')
  await p.waitForSelector('[data-moon=river]')
  await click('[data-journal]')
  await p.waitForFunction(()=>brook.player.suspended)
  const frozen=await p.evaluate(()=>brook.world.camera.position.toArray())
  await p.waitForTimeout(302)
  assert.deepEqual(await p.evaluate(()=>brook.world.camera.position.toArray()),frozen)
  await p.keyboard.press('Escape')
  await click('[data-skip-moon]')
  await p.waitForSelector('[data-sky=complete]:not([data-moon])')
  await p.waitForFunction(()=>brook.world.camera.position.y>12&&!brook.world.finish.u.remaining.value)
  await click('[data-chart]')
  await p.waitForSelector('[data-sky=aim]')
  await click('[data-exit]')
  await p.waitForFunction(()=>!brook.world.views.active&&!brook.overlay.open)
  assert.equal(await p.evaluate(()=>brook.world.room),'observatory')
  assert.deepEqual(errors,[])
  rows.push({width,height,still,samples:series.length})
  console.log('PASS',width,'River Fish, both jumps, dissolve, replay, journal, skip, next chart, same room')
 }catch(e){console.log(width,errors,await p.locator('body').innerText().then(x=>x.slice(-236)));await shot('failure');throw e}
 finally{await p.close()}
}
try{
 for(const a of [[1440,900],[390,844],[320,568,true]])await test(...a)
 await writeFile(folder+'/visit.json',JSON.stringify(rows,null,2)+'\n')
}finally{await b.close()}

import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const out='.cache/living/opening-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],results=[]
const gate=()=>{
 let open
 const wait=new Promise(r=>open=r)
 return {open,wait}
}
const track=p=>{
 p.setDefaultTimeout(18500)
 p.on('pageerror',e=>errors.push(e.message))
 const plates=[]
 p.on('request',r=>{if(r.url().includes('/dusk/'))plates.push(new URL(r.url()).pathname)})
 return plates
}
const read=p=>p.waitForFunction(()=>document.querySelector('#overlay')?.dataset.reading==='projects'&&!document.querySelector('#overlay').getAttribute('aria-busy'))
try{
 for(const [width,height,still] of [[1440,900,false],[390,844,false],[320,568,true],[844,390,false]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:still?'reduce':'no-preference',hasTouch:width<900})
  const plates=track(p)
  const bridge=gate(),cottage=gate()
  const hold=g=>async route=>{await g.wait;await route.continue().catch(()=>{})}
  await p.route('**/landscape/crossing.glb*',hold(bridge))
  await p.route('**/houses/cottage.glb*',hold(cottage))
  const bar=p.locator('#loading .crossing')
  const awaitProgress=n=>p.waitForFunction(n=>document.querySelector('#loading .crossing')?.getAttribute('aria-valuenow')===String(n),n)
  const snapshot=()=>bar.evaluate(b=>{
   const root=b.parentElement,box=s=>root.querySelector(s).getBoundingClientRect().toJSON()
   return {n:b.getAttribute('aria-valuenow'),caption:root.querySelector('.load-caption span').textContent,
    mark:box('.village-mark'),silk:box('.silk'),line:box('.thread'),text:box('.load-caption'),moth:box('.silkmoth'),
    top:document.querySelector('.mast').getBoundingClientRect().bottom,
    animations:root.getAnimations({subtree:true}).length}
  })
  try{
   await p.goto(url+'/?review',{waitUntil:'domcontentloaded'})
   await awaitProgress(34)
   await p.evaluate(()=>document.fonts.ready)
   await p.waitForTimeout(595)
   const a=await snapshot()
   assert.equal(a.caption,'Loading Lantern Bridge')
   assert.equal(a.n,'34')
   assert.ok(Math.abs(a.silk.width/a.line.width-.34)<.01)
   assert.ok(a.mark.top>a.top&&a.mark.bottom<a.moth.top)
   assert.ok(a.text.right<width&&a.text.bottom<=height-3)
   assert.equal(a.animations>0,!still)
   assert.deepEqual(plates,[width<height?'/dusk/bank.webp':'/dusk/river.webp'])
   const bridgeLast=width!==390
   ;(bridgeLast?cottage:bridge).open()
   const waiting=bridgeLast?70:54
   await awaitProgress(waiting)
   await p.waitForTimeout(580)
   const b=await snapshot()
   assert.equal(b.n,String(waiting))
   assert.equal(b.caption,bridgeLast?'Loading Lantern Bridge':'Loading the cottage')
   assert.equal(await p.locator('#loading').isVisible(),true)
   await p.screenshot({path:out+'/'+width+'-night.jpg',quality:95})
   if(width===1440){
    await p.click('.mast a[href="#projects"]')
    await read(p)
    assert.equal(await p.evaluate(()=>document.querySelector('#world').inert),true)
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>!location.hash&&!document.getElementById('world').inert)
    assert.equal(await bar.getAttribute('aria-valuenow'),'70')
   }
   bridge.open();cottage.open()
   await p.waitForFunction(()=>window.brook&&brook.world.n>0&&document.querySelector('#world').dataset.status==='ready'&&document.getElementById('loading').hidden)
   assert.equal(await bar.getAttribute('aria-valuenow'),'100')
   assert.equal(await p.locator('#loading .load-caption span').first().textContent(),'Ready')
   assert.equal(await p.evaluate(()=>document.querySelector('#loading').getAnimations({subtree:true}).length),0)
   await p.screenshot({path:out+'/'+width+'-ready.jpg',quality:91})
   results.push({width,height,still,plates,during:[a.n,b.n,100],last:b.caption,project:width===1440})
   console.log('PASS',width,b.caption)
  }finally{
   bridge.open();cottage.open()
   await p.close()
  }
 }
 const plates=[]
 // Let the stylesheet apply before the entry module can handle the hash.
 // This reliably catches a speculative fetch on a cold direct link.
 for(const [width,height] of [[1366,768],[375,812]]){
  const link=await browser.newPage({viewport:{width,height}})
  const sent=track(link)
  await link.route('**/assets/index-*.js',async route=>{
   await new Promise(resolve=>setTimeout(resolve,300));await route.continue()
  })
  await link.goto(url+'/?review#projects')
  await read(link)
  plates.push(...sent)
  assert.deepEqual(sent,[],'Opening the portfolio directly should skip the loading illustration')
  await link.close()
 }
 const tab=await browser.newPage()
 await tab.addInitScript(()=>Object.defineProperty(document,'hidden',{configurable:true,value:true}))
 await tab.goto(url+'/?review')
 await tab.waitForFunction(()=>window.brook)
 assert.equal(await tab.locator('#loading .crossing').getAttribute('aria-valuenow'),'94')
 await tab.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
 await tab.waitForFunction(()=>brook.world.n>0&&document.getElementById('loading').hidden)
 assert.equal(await tab.locator('#loading .crossing').getAttribute('aria-valuenow'),'100')
 await tab.close()
 assert.deepEqual(errors,[])
 await writeFile(out+'/report.json',JSON.stringify({results,reader:plates,errors},null,2))
}finally{await browser.close()}

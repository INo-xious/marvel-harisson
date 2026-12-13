import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/weather-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const b=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
try{
 for(const [width,height] of [[1440,900],[390,844]]){
  const phone=width<700
  const p=await b.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone})
  p.setDefaultTimeout(10800)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('unavailable'))errors.push(m.text().slice(0,400))})
  const tap=selector=>phone?p.tap(selector):p.click(selector)
  const shot=async label=>{await p.waitForTimeout(218);await p.screenshot({path:out+'/'+width+'-'+label+'.jpg',quality:91})}
  const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&brook.world.structures.outside.size===8)
  const set=async(...items)=>{
   await tap('#settings')
   for(const id of items){
    await tap('[data-do='+id+']')
    await p.waitForSelector('[data-do='+id+'][aria-pressed=true]')
   }
   await tap('#overlay .close')
   await p.waitForTimeout(117)
  }
  const scene=()=>p.evaluate(()=>{
   const {world:w}=brook
   const node=w.weather.rain
   return {rain:w.rain,damp:w.art.uniforms.damp.value,mode:w.weather.mode,
    draw:!!node?.visible,count:node?.geometry.instanceCount,tag:node?.uuid,
    wall:node?.material.uniforms.wall.value.toArray(),level:w.level,
    sheets:w.scene.children.filter(c=>c.name==='Fine rain over the valley').length,
    errors:w.render.getContext().getError()}
  })
  const travel=async (id,floor)=>{
   await p.evaluate(id=>{const t=brook.travel;if(t.room)t.leave();t.warp(id)},id)
   await wait()
   await tap('#stop [data-do=enter]');await wait()
   await p.evaluate(floor=>floor==='cellar'?brook.travel.life.act('mill-hatch'):brook.travel.life.go(floor),floor)
   await p.waitForFunction(floor=>brook.travel.upper===floor&&!brook.travel.motion,floor)
  }
  try{
   await p.goto(url+'/?review&tour=bridge')
   await wait()
   const start=await scene()
   assert.equal(start.mode,'auto')
   assert.equal(start.rain,0)
   assert.equal(start.sheets,0)
   await shot('dry')
   const cycle=await p.evaluate(()=>{
    // Advance only the forecast clock. Sample two whole cycles, with
    // ordinary 50 ms steps to catch abrupt changes or unbounded spawning.
    const w=brook.world,v=w.weather
    const readings=[]
    let wet=false,fronts=0,peak=0
    for(let i=0;i<16280;i++){
     const previous=w.rain
     v.frame(.05,false)
     peak=Math.max(peak,Math.abs(previous-w.rain))
     if(!wet&&w.rain>.1){wet=true;fronts++}
     if(w.rain<.05)wet=false
     if(i%100===0)readings.push(w.rain)
    }
    return {fronts,peak,max:Math.max(...readings),dry:w.rain}
   })
   assert.equal(cycle.fronts,4)
   assert(cycle.peak<.022&&cycle.max>.94&&cycle.dry===0,JSON.stringify(cycle))
   await set('weather-rain','gfx-low')
   const wet=await scene()
   assert(wet.rain===1&&wet.damp===1&&wet.draw&&wet.sheets===1&&wet.count===630,JSON.stringify(wet))
   await shot('shower')
   await set('gfx-high')
   const high=await scene()
   assert(high.count===1900&&high.tag===wet.tag,JSON.stringify(high))
   await set('still')
   const reduced=await scene()
   assert(!reduced.draw&&reduced.damp===1)
   await set('flow','weather-clear')
   const clear=await scene()
   assert(clear.rain===0&&!clear.draw&&clear.damp===0)
   await set('weather-rain','gfx-auto')
   await p.reload();await wait()
   assert.equal((await scene()).rain,1)
   await travel('library','gallery')
   const terrace=await scene()
   assert(terrace.draw&&terrace.wall[3]<-2.4&&terrace.wall[0]<-3.6)
   await shot('gallery')
   await travel('mill','cellar')
   const cave=await scene()
   assert(!cave.draw&&cave.rain===1&&cave.sheets===1&&cave.errors===0,JSON.stringify(cave))
   await shot('underground')
   await p.evaluate(()=>brook.travel.life.go('down'));await wait()
   const floor=await scene()
   assert(floor.draw&&floor.wall[3]>0&&floor.tag===cave.tag)
   await tap('[data-do=look-exit]');await wait()
   await shot('sill')
   await set('weather-auto')
   assert.equal((await scene()).mode,'auto')
   console.log('PASS',width,'two forecast cycles, low/high',wet.count,high.count,'one shared rain mesh, still/clear, reload, gallery, cellar, doorway')
  }catch(e){
   console.log(width,await scene().catch(()=>{}),errors)
   await shot('failure')
   throw e
  }finally{await p.close()}
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}

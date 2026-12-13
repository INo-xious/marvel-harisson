// Run on its own, on a local production preview. Use a fixed quality so
// the graphics governor doesn't hide an increase in rendering cost.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from '@playwright/test'

const site=new URL(process.env.WILLOW_URL||'http://127.0.0.1:4173')
assert(['127.0.0.1','[::1]','localhost'].includes(site.hostname))
const out='.cache/living/performance'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const report={browser:browser.version(),entry:'',errors:[],views:[]}

async function profile(wide){
 const viewport=wide?{width:1440,height:900}:{width:390,height:844}
 const p=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:!wide,hasTouch:!wide})
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,200))})
 const late=[]
 p.on('request',request=>{
  const u=new URL(request.url())
  if(u.pathname.startsWith('/chess/')||u.pathname.endsWith('.wasm'))late.push(u.pathname)
 })
 await p.goto(site.origin+'/?review&place=bridge&quality=high&weather=clear',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.brook&&brook.world.structures.outside.size===8&&!brook.travel.motion&&!brook.travel.busy)
 const entry=await p.evaluate(()=>new URL(document.querySelector('script[type=module][src]').src).pathname)
 assert.match(entry,/^\/assets\/index-[\w-]+\.js$/)
 if(report.entry)assert.equal(entry,report.entry)
 report.entry=entry
 const sample={...viewport,levels:[],durations:{}}
 for(const [level,count] of [['low',630],['balanced',1190],['high',1900]]){
  await p.evaluate(level=>brook.world.setQuality(level),level)
  await p.waitForTimeout(680)
  const pair=await p.evaluate(()=>{
   const {travel:t,world:w}=brook
   // Use the same pose and elapsed time for each pair. Compare both
   // phases of the brook mirror. Reflections run every two or three frames.
   const draw=(mode,phase)=>{
    w.weather.set(mode)
    w.n=phase
    w.draw(t.current,0)
    const {calls,triangles}=w.render.info.render
    return {calls,triangles}
   }
   draw('rain',0)
   const rows=[0,1].map(phase=>({phase,clear:draw('clear',phase),rain:draw('rain',phase)}))
   const rain=w.weather.rain
   return {level:w.level,count:rain.geometry.instanceCount,rows,error:w.render.getContext().getError()}
  })
  assert.equal(pair.level,level)
  assert.equal(pair.count,count)
  assert.equal(pair.error,0)
  for(const {rain,clear} of pair.rows){
   assert.equal(rain.calls-clear.calls,1,JSON.stringify(pair))
   assert.equal(rain.triangles-clear.triangles,count*2,JSON.stringify(pair))
  }
  sample.levels.push(pair)
 }
 // Reverse the order of the paired visits to spread any warm-up effect.
 const modes=wide?['clear','rain','rain','clear']:['rain','clear','clear','rain']
 const times={clear:[],rain:[]}
 for(const mode of modes){
  await p.evaluate(mode=>brook.world.weather.set(mode),mode)
  await p.waitForTimeout(700)
  const batch=await p.evaluate(async()=>{
   const sample=[]
   let then=await new Promise(requestAnimationFrame)
   for(let i=0;i<120;i++){
    const now=await new Promise(requestAnimationFrame)
    sample.push(now-then)
    then=now
   }
   return sample
  })
  times[mode].push(...batch)
 }
 for(const mode of Object.keys(times)){
  const values=times[mode].sort((a,b)=>a-b)
  const percentile=q=>+values[Math.ceil(q*values.length)-1].toFixed(2)
  sample.durations[mode]={frames:values.length,p50:percentile(.5),p95:percentile(.95),max:percentile(1),long:values.filter(v=>v>25).length}
 }
 assert.deepEqual(late,[])
 sample.chessResources=late
 report.views.push(sample)
 console.log(viewport.width,'px, one additional draw call in all three tiers.',sample.durations)
 await p.close()
}
try{
 await profile(true)
 await profile(false)
 assert.deepEqual(report.errors,[])
 await writeFile(out+'/cost.json',JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}

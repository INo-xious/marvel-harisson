import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const out='.cache/living/climb-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],results=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}})
 p.setDefaultTimeout(13500)
 p.on('pageerror',e=>errors.push(e.message))
 const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.busy&&!brook.travel.motion)
 for(const [room,level] of [['cottage','attic'],['library','gallery'],['mill','cellar']]){
  await p.goto(url+'/?review&place='+room)
  await wait();await p.click('#stop [data-do=enter]');await wait()
  const before=await p.evaluate(()=>brook.travel.current)
  for(const key of [level==='cellar'?'mill-hatch':'room-'+level,level==='cellar'?'up-mill':'room-down-'+level]){
   const up=key==='up-mill'||key==='room-attic'||key==='room-gallery'
   const origin=level+'-'+(up?'up':'down')
   await p.evaluate(key=>{
    const t=brook.travel
    window.climb=[]
    const frame=()=>{
     const m=t.motion
     if(m?.kind==='climb'){
      window.climb.push([m.age/m.duration,t.current.eye[1],t.shade])
     }
     if(m||!window.climb.length)requestAnimationFrame(frame)
    }
    t.life.act(key);frame()
   },key)
   for(const m of [.18,.412,.627,.896]){
    await p.waitForFunction(f=>{
     const m=brook.travel.motion
     return m?.kind==='climb'&&m.age/m.duration>=f
    },m)
    await p.screenshot({path:out+'/'+origin+'-'+Math.round(m*100)+'.jpg',quality:90})
   }
   await wait()
   const trace=await p.evaluate(()=>window.climb.filter(([q])=>q>.13&&q<.728))
   assert(trace.length>6)
   const travel=trace.at(-1)[1]-trace[0][1]
   assert(travel*(up?1:-1)>1,origin+' lift '+travel)
   for(let i=1;i<trace.length;i++)assert((trace[i][1]-trace[i-1][1])*(up?1:-1)>-.001)
   assert.equal(await p.evaluate(()=>!!brook.travel.upper),key==='mill-hatch'||key==='room-attic'||key==='room-gallery')
   results.push({level,up,travel,frames:trace.length})
  }
  assert.deepEqual(await p.evaluate(()=>brook.travel.current),before)
  console.log('PASS',room,'real rungs and return to the same place')
 }
 assert.deepEqual(errors,[])
 await writeFile(out+'/rungs.json',JSON.stringify(results,null,2)+'\n')
}finally{await browser.close()}

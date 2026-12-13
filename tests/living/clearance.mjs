import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,basename,dirname} from 'node:path'
import valley from '../../src/valley.json' with {type:'json'}

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const phone=process.argv.includes('--phone')
const narrow=process.argv.includes('--narrow')
const viewport=narrow?{width:320,height:568}:phone?{width:390,height:844}:{width:1340,height:894}
const out='.cache/living/clearance-'+(kit?'webkit':'chrome')+(phone||narrow?'-'+viewport.width:'')
await mkdir(out,{recursive:true})
const b=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],drawers=[],crossings=[]
try{
 const p=await b.newPage({viewport,hasTouch:phone||narrow,isMobile:phone||narrow,reducedMotion:'reduce'})
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(18000)
 const shot=name=>p.screenshot({path:out+'/'+name+'.jpg',quality:92})
 const visit=async name=>{
  await p.goto(url+'/?review&weather=clear&quality=high&place='+name)
  await p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&brook.world.structures.outside.size===8)
 }
 for(const name of ['mill','cottage','library','observatory']){
  await visit(name)
  await p.click('#stop [data-do=enter]')
  await p.waitForFunction(()=>brook.travel.room&&!brook.travel.motion&&!brook.travel.busy)
  const items=await p.evaluate(()=>[...brook.travel.life.props.keys()].filter(s=>s.includes('drawer')))
  for(const id of items){
   await p.evaluate(id=>brook.travel.life.act(id),id)
   await p.waitForSelector('.find-in-desk')
   await p.waitForFunction(()=>!brook.travel.motion)
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
   const report=await p.evaluate(()=>{
    const w=brook.world,t=brook.travel,room=w.structures.inside.get(w.room),ray=t.inside.ground.raycast
    const tray=room.children.find(o=>o.name.includes(' drawer ')&&o.visible)
    const item=tray.children.at(-1),v=w.camera.position.clone(),axis=v.clone()
    let clear=0,total=0,extent=0
    const a=item.geometry.attributes.position,far=ray.far
    for(let i=0;i<a.count;i+=Math.ceil(a.count/24)){
     v.fromBufferAttribute(a,i).applyMatrix4(item.matrixWorld)
     axis.copy(v).sub(w.camera.position)
     ray.set(w.camera.position,axis.normalize())
     ray.far=v.distanceTo(w.camera.position)
     const other=ray.intersectObjects(room.children,true).find(f=>{
      for(let b=f.object;b;b=b.parent)if(!b.visible||b===tray)return false
      return true
     })
     total++
     if(!other)clear++
     v.project(w.camera)
     extent=Math.max(extent,Math.abs(v.x),Math.abs(v.y))
    }
    ray.far=far
    return {name:item.name,clear,total,extent}
   })
   drawers.push({id,...report})
   await shot(id)
   assert.equal(report.clear,report.total,'Object clipping into '+id)
   assert.ok(report.extent<.86,'Off-centre keepsake in '+id)
   await p.click('.find-in-desk [data-close]')
   await p.waitForFunction(()=>!brook.overlay.open)
  }
 }
 assert.equal(drawers.length,23)
 await visit('shrine')
 const route=[...valley.paths[10].slice(0,-1),[-14.8,-33.5]]
 for(const side of ['up','down']){
  if(side==='down')route.reverse()
  for(const [i,at] of route.entries()){
   const next=route[i+1]||at
   await p.evaluate(([x,z])=>brook.travel.click(x,z),at)
   await p.waitForFunction(()=>!brook.travel.route.length&&!brook.travel.motion)
   const data=await p.evaluate(({at:[x,z],next:[a,b]})=>{
    const t=brook.travel,[X,Y,Z]=t.current.eye,[u,h,v]=t.current.target
    const len=Math.hypot(a-x,b-z)
    if(len)t.orbit(Math.atan2(a-X,Z-b)-Math.atan2(u-X,Z-v),-.13-Math.atan2(h-Y,Math.hypot(u-X,Z-v)))
    const ray=t.inside.ground.raycast,far=ray.far
    const mill=brook.world.structures.outside.get('mill')
    const obstructions=[]
    if(len){
     const origin=brook.world.camera.position.clone(),axis=origin.clone().set(a-x,0,b-z).normalize()
     for(const margin of [-.45,0,.45]){
      const start=x+margin*axis.z,end=z-margin*axis.x
      for(const dy of [-1.16,-.56,0,.22]){
       origin.set(start,Y+dy,end)
       ray.set(origin,axis);ray.far=len
       if(ray.intersectObject(mill,true).length)obstructions.push([margin,dy])
      }
     }
    }
    ray.far=far
    return {delta:Math.hypot(X-x,Z-z),clear:t.paths.clear(x,z,a,b),obstructions}
   },{at,next})
   crossings.push({side,at,...data})
   if(i>0&&i<4)await shot(side+i)
   assert.ok(data.delta<.24&&data.clear,JSON.stringify(crossings.at(-1)))
   assert.deepEqual(data.obstructions,[])
  }
 }
 assert.deepEqual(errors,[])
 await writeFile(out+'/walk.json',JSON.stringify({viewport,drawers,crossings},null,2)+'\n')
 console.log('PASS',drawers.length,'drawers,',drawers.reduce((sum,d)=>sum+d.clear,0),'clear views and',crossings.length,'shrine trail checks')
}finally{await b.close()}

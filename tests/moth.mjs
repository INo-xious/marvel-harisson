// Measure contact in the exported scene units. Replay the same model clocks
// at 120 Hz without any DOM timing assumptions. The browser route and film
// in offering.mjs cover actual input, materials, presentation and sound cues.
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import * as T from 'three'
import {evidence} from './output.mjs'
const vite=await createServer({configFile:false,cacheDir:'.cache/contact-check',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'error'})
const results=[]
const p=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const mm=n=>+(n*1000).toFixed(2)
try{
 const {Companion,pawDelay,mouth}=await vite.ssrLoadModule('/src/world/companion.ts')
 const {Swimmer}=await vite.ssrLoadModule('/src/play/swimmers.ts')
 const {Supper}=await vite.ssrLoadModule('/src/play/offering.ts')
 const camera=new T.PerspectiveCamera(46,1.6,.02,180)
 camera.position.set(1.511,3.154,2.094)
 camera.lookAt(2.516,1.869,.625)
 camera.updateMatrixWorld()
 // Only used to receive the two projected buttons.
 globalThis.document={createElement:()=>({dataset:{},setAttribute(){}})}
 const ctx={reduced:()=>false,stage:{append(){}},sound(){}}
 const point=p(),nearest=p(),tri=new T.Triangle(),ray=new T.Raycaster()
 const dir=p(0,-1,0)
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
 for(const id of [0,1])for(const [clock,trust,first] of [[1.1,1,true],[3.95,2,true],[7.12,3,false],[11.26,3,true],[17.61,2,false],[24.85,1,true]]){
  const scene=new T.Scene()
  const art={scene,ink:()=>mat,uniforms:{night:{value:0}}}
  const view={camera,host:{},own:x=>x,group:new T.Group(),art,ctx,contact(){}}
  scene.add(view.group)
  const cat=new Companion(art)
  cat.trust=trust;cat.fed=true
  const head=cat.cat.getObjectByName('Moth · watch'),paw=cat.cat.getObjectByName('Ivory toes')
  const supper=new Supper(view,cat)
  const fish=new Swimmer(id,view)
  fish.mesh.scale.setScalar([.59,.73][id])
  fish.mesh.position.set(2.824,1.8,1.12)
  supper.begin(fish,first)
  const g=fish.mesh.geometry
  const attr=g.getAttribute('position'),index=g.getIndex()
  const flank=Array.from({length:attr.count},()=>p())
  const cloth=supper.packet.getObjectByName('Seed envelope')
  const toes=paw.geometry.getAttribute('position')
  let near=Infinity,start=0,close=0,min=Infinity,max=-Infinity,samples=0
  let inside=0
  for(let step=78;step<(2.1+pawDelay)*120;step++){
   const time=step/120
   view.host.offering.age=time
   cat.update(clock+time,camera.position,false,view.host.offering)
   supper.frame()
   scene.updateMatrixWorld(true)
   if(time<=1.038){
    // Reproduce the tail bend in swimmers.ts before testing the flank triangles.
    const n=p(0,-.046,.209).applyMatrix4(head.matrixWorld)
    for(let i=0;i<attr.count;i++){
     const v=flank[i].fromBufferAttribute(attr,i)
     const l=Math.min(1.2,Math.max(0,.42-v.x)),s=fish.phase.value+v.x*5.55
     v.z+=Math.sin(s)*l*l*fish.swing.value*.22
     v.y+=Math.sin(s*.77+1.48)*l*.014*fish.swing.value
     v.applyMatrix4(fish.mesh.matrixWorld)
    }
    let nose=Infinity
    for(let j=0;j<index.count;j+=3){
     const a=flank[index.getX(j)],b=flank[index.getX(j+1)],c=flank[index.getX(j+2)]
     if(Math.min(a.x,b.x,c.x)>n.x+.06||Math.max(a.x,b.x,c.x)<n.x-.06)continue
     tri.set(a,b,c).closestPointToPoint(n,nearest)
     nose=Math.min(n.distanceToSquared(nearest),nose)
    }
    nose=Math.sqrt(nose)
    if(nose<near){near=nose;start=time}
    if(nose<.024)close++
   }
   if(time>1.3&&time<2.32){
    const lip=p(...mouth).applyMatrix4(head.matrixWorld)
    const end=p(fish.bite.value,0,0).applyMatrix4(fish.mesh.matrixWorld)
    assert.ok(end.distanceTo(lip)<.00001,'Fish slipped away from the moving mouth')
    inside++
   }
   if(time>2.35)assert.equal(fish.mesh.visible,false)
   if(!first||time<1.28+pawDelay||time>1.96+pawDelay)continue
   // Surface gap at the lowest vertices of the moving paw. Cast from
   // above the paper so a small penetration produces a negative value.
   let gap=Infinity
   for(let i=0;i<toes.count;i++){
    point.fromBufferAttribute(toes,i)
    if(point.y>-.039)continue
    point.applyMatrix4(paw.matrixWorld)
    point.y+=.08
    ray.set(point,dir)
    const hit=ray.intersectObject(cloth,false)[0]
    if(hit)gap=Math.min(gap,hit.distance-.08)
   }
   min=Math.min(min,gap);max=Math.max(max,gap);samples++
  }
  assert(inside>=120)
  const row={mouthFrames:inside,name:fish.mesh.name,clock,trust,first,noseCenterMm:mm(near),sniffAt:+start.toFixed(3),nearMs:mm(close/120)}
  if(first)Object.assign(row,{pawMm:[mm(min),mm(max)],samples})
  results.push(row)
  scene.traverse(o=>{if(o.geometry)o.geometry.dispose()})
  fish.mesh.material.dispose()
 }
 // Nose radius along the sniff is about 16 mm. A small air gap keeps
 // the two surfaces distinct as the head and flank change angle.
 for(const row of results){
  assert(row.noseCenterMm>=15&&row.noseCenterMm<20,JSON.stringify(row))
  assert(row.sniffAt>.8&&row.sniffAt<1.06&&row.nearMs>60)
  if(row.first)assert(row.samples>=80&&row.pawMm[0]>=-.5&&row.pawMm[1]<2,JSON.stringify(row))
 }
 console.log('PASS',results.length,'dace and trout poses,',results.reduce((n,o)=>n+(o.samples||0),0),'paw positions')
 await writeFile(evidence('checkpoints/moth-contact.json'),JSON.stringify(results,null,2)+'\n')
}finally{delete globalThis.document;await vite.close()}

import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

const server=await createServer({configFile:false,logLevel:'error',cacheDir:'.cache/check/channel-vite',
 optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/hollow/'+name+'.ts')
const [{confineSwimmer,course,pillars,lilies,lost,nursery,hatch,range,floor,waterline},{Keeper},{Causeway,path,landing,stoneTime},{Trail},{shore},{Garden},{Lake}]=
 await Promise.all(['channels','keeper','causeway','trail','path','garden','lake'].map(load))
await server.close()

const diagnose=process.argv.includes('--diagnose')
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const close=(a,b,eps=1e-4)=>assert(a.distanceTo(b)<eps,JSON.stringify([a,b]))
const point=(x,y,z)=>({value:vec(x,y,z)})
const material=new T.MeshBasicMaterial()
const mock=()=>{
 const uniforms={mirror:{value:0},seconds:{value:0},fiber:{value:null},ring:{value:-42},
  threshold:point(),bather:point(),hook:point(0,0,-1),wake:point(),ripple:point(0,0,-1)}
 return {uniforms,scene:new T.Scene(),camera:new T.PerspectiveCamera(63,1.64,.04,140),shale:material,prism:material,
   cap:material,light:material,w:{art:{uniforms:{night:{value:1}}}},wave(){},simple:true}
}
// A cut can arrive on any of the three low-detail reflection ticks.
for(const level of ['low','high']){
 const art=mock()
 Object.assign(art.w,{level,finish:{a:{texture:{type:T.UnsignedByteType}}},
  render:{getRenderTarget(){return null},setRenderTarget(){},render(){}}})
 const lake=new Lake(art)
 const spring=art.scene.getObjectByName('Mineral spring')
 const large=art.scene.getObjectByName('Spore reflections')
 for(const x of [-22,-22,0,-22,0,0,0,-22,0,-22,-22,-22,0]){
  art.camera.position.x=x
  lake.reflect()
  assert.equal(spring.visible,x<0)
  assert.equal(large.visible,x===0)
 }
 lake.dispose()
}
const fake=()=>({still:false,sound:()=>false,has:()=>false,collect(){},io:{cue(){}}})
const targets=[hatch,...lilies,lost,nursery]
let checks=0,detours=0
const clearance=(point)=>Math.min(...pillars.map(([x,z,r])=>Math.hypot(x-point.x,z-point.z)-r))
for(let i=0;i<634;i++){
 const p=confineSwimmer(vec(12*Math.sin(6.147*i),5+8*Math.sin(i*1.397),-10+17*Math.sin(2.083*i)))
 const target=targets[i%targets.length]
 const route=course(p,target)
 assert(route.length,'No route from '+p.toArray()+' to '+target.toArray())
 if(route.length>1)detours++
 let from=p.clone()
 for(const to of route){
  const n=Math.ceil(from.distanceTo(to)*11)
  for(let j=0;j<=n;j++){
   const q=from.clone().lerp(to,j/Math.max(1,n))
   assert(clearance(q)>.491,'Guidance crosses a root')
   checks++
  }
  from=to
 }
 close(from,target)
}
console.log('Swim routes',checks,'points,',detours,'detours')
const rocks=new Causeway(mock(),fake())
assert(!rocks.group.visible)
rocks.rise(stoneTime)
for(let i=0;i<=landing;i++){
 const pos=rocks.stride(i)
 close(pos,path[i])
 if(i>=2&&i<landing)close(pos,rocks.group.children[i-2].position)
}
const host=fake(),art=mock()
const t=new Trail(art,host,()=>{})
const fish={playing:false,state:'caught',release(){this.state='idle'}}
const root={querySelector(){return {style:{}}}}
const guide=new Keeper(art,host,t,fish,root)
assert(!guide.active&&guide.canOffer)
guide.act('offer')
assert(!guide.canOffer)
t.follow(shore)
host.still=true
t.walk(.03,0,0,0,false)
assert(t.aligned(shore))
guide.save(2);guide.wake();guide.tide=1
host.still=false
const previous=art.camera.quaternion.clone(),eye=art.camera.position.clone()
const stats={},dt=1/60
function run(action,next,wait=1,forward=0){
 guide.act(action)
 let top=0,speed=0,peak=0
 let f=0
 for(;f<1951;f++){
  guide.frame(dt,0,forward,0,0)
  const angle=art.camera.quaternion.angleTo(previous)/dt
  const dist=art.camera.position.distanceTo(eye)/dt
  assert(Number.isFinite(angle+dist))
  if(angle>top){top=angle;peak=f}
  speed=Math.max(dist,speed)
  previous.copy(art.camera.quaternion)
  eye.copy(art.camera.position)
  if(guide.state===next&&f>=wait)break
 }
 assert(f<1951,action+' never reached '+next)
 assert(top<=1.562,action+' turned too quickly at '+peak)
 assert(speed<=4.1,action+' moved too fast')
 stats[action+'-'+next+'-'+forward]={top:Number(top.toFixed(3)),speed:Number(speed.toFixed(3)),peak,f}
}
run('meet','greet',126)
run('touch','steps',493)
assert.equal(guide.current,3)
run('cross','pool')
run('back','bank')
assert(t.aligned(shore))
run('cross','pool',1,1)
run('back','bank')
console.log('Stepping stone camera',stats)
globalThis.innerWidth=1280
globalThis.innerHeight=800
const garden=new Garden(art,host,false)
assert(!garden.scene.getObjectByName('The crystal garden'))
garden.prepare(true)
const jewels=garden.scene.getObjectByName('The crystal garden')
assert(jewels)
garden.prepare(true)
assert.equal(garden.scene.getObjectByName('The crystal garden'),jewels)
for(const up of [false,true]){
 for(let frame=-100;frame<=130;frame++){
  const t=frame/100
  garden.air.at(t,up)
  if(Math.abs(t)<.03)assert.equal(garden.air.opacity.value,1)
  if(t<=-.71||t>=1.06)assert(!garden.air.visible)
  assert.equal(garden.air.sign.value,up?-1:1)
 }
}
const clips={},rates={}
for(const item of garden.scene.children)if(item.isMesh)item.updateMatrixWorld()
const sampler=new T.Raycaster()
sampler.params.Points.threshold=.011
let cases=0,blocked=0
function track(step,t){
 const {pos,cam}=garden
 assert(clearance(pos)>=.531)
 assert(pos.y>=floor(pos.x,pos.z)+.972&&pos.y<=6.01)
 assert(pos.x>=range.left&&pos.x<=range.right&&pos.z>=range.far&&pos.z<=range.near)
 if(!diagnose||t%5)return
 sampler.set(cam.position,pos.clone().sub(cam.position).normalize())
 const objects=garden.scene.children.filter(k=>k.isMesh&&k!==garden.player.mesh&&k.material.defines&&!k.material.defines.LILY)
 sampler.far=pos.distanceTo(cam.position)-.38
 const found=sampler.intersectObjects(objects,false)[0]
 if(found){
  blocked++
  const name=step+' '+found.object.name
  if(!clips[name])clips[name]={t,d:Number(found.distance.toFixed(2)),camera:cam.position.toArray().map(k=>Number(k.toFixed(2)))}
 }
 cases++
}
for(const step of [1/60,.04,.067]){
 host.still=false;garden.reunited=false;garden.light=0;garden.start();garden.arrive(1)
 const course=(key,index,done)=>{
  garden.act(key)
  const old=garden.cam.quaternion.clone()
  let top=0,f=0
  for(;f<1234;f++){
   garden.frame(step,0,0,0,0)
   const angle=garden.cam.quaternion.angleTo(old)/step
   top=Math.max(top,angle)
   old.copy(garden.cam.quaternion)
   track(index,f)
   if(done())break
  }
  assert(f<1234,JSON.stringify([key,index,step,garden.pos,garden.guided,garden.buddy,garden.light]))
  assert(top<1.565,'Excess speed around flooded roots '+index)
  rates[index]=Number(Math.max(rates[index]||0,top).toFixed(2))
 }
 for(let i=0;i<3;i++)course('lead',i,()=>garden.light===i+1)
 course('lead',3,()=>garden.ready)
 garden.act('sing');assert(garden.coaxed)
 course('lead',4,()=>garden.reunited)
 course('surface',5,()=>garden.ashore)
 assert(garden.reunited);close(garden.pos,hatch)
}
console.log('Peak swimmer camera rates',rates)
if(diagnose){
 console.log('Lines of sight before clipping',blocked,cases,clips)
 assert(!Object.keys(clips).some(v=>v.includes('Under the roots')))
}
// One deliberate stroke clears the surface once, whatever the refresh rate.
// Let go to re-arm, then ask for a route *during* the next jump.
for(const fps of [15,30,60,120]){
 const step=1/fps
 let peak=0,sound=0
 host.io.cue=kind=>{if(kind==='splash')sound++}
 garden.start();garden.arrive(1)
 assert(!garden.player.mesh.visible)
 const look=()=>assert(Math.abs(garden.cam.position.y-garden.pos.y-.051)<.002)
 const swim=(fwd,up)=>garden.frame(step,0,fwd,0,up)
 for(let i=0;i<fps*4;i++){
  swim(i<fps*2?1:0,-1)
  look()
  peak=Math.max(peak,garden.pos.y)
  assert(clearance(garden.pos)>=.531)
 }
 assert(peak>waterline+1.583&&peak<waterline+1.893,String(peak))
 assert.equal(sound,2)
 assert(garden.pos.y<waterline-.45)
 for(let i=0;i<fps;i++)swim(0,1)
 assert(garden.pos.y<4.2)
 for(let i=0;i<fps*3&&garden.pos.y<waterline+.329;i++)swim(0,-1)
 assert(garden.pos.y>waterline)
 garden.act('back')
 for(let i=0;i<fps*14&&!garden.ashore;i++){
  const y=garden.pos.y
  swim(0,0)
  look()
  assert(Math.abs(garden.pos.y-y)<step*7.4+.18)
 }
 assert.equal(sound,4)
 assert(garden.ashore)
 close(garden.pos,hatch)
 garden.rise(.64,.03)
 assert(garden.player.mesh.visible)
 console.log(fps+' Hz, peak',peak.toFixed(3),'m, two complete jumps, first-person swimming')
}
garden.start();garden.arrive(1)
garden.act('follow')
assert(garden.waiting)
const waiting=garden.buddy.clone()
for(let j=0;j<237;j++)garden.frame(.027,.15,1,.131,.048)
close(garden.buddy,waiting)
assert(garden.buddy.distanceTo(garden.pos)>7)
garden.act('follow')
for(let j=0;j<421;j++){
 garden.frame(.027,0,0,0,0)
 assert(clearance(garden.buddy)>.348)
}
assert(!garden.waiting&&!garden.separated)
assert(garden.buddy.distanceTo(garden.pos)<1.69)
let earned=''
host.collect=id=>{earned=id}
host.io.timing=()=>false
for(let i=0;i<3;i++){
 garden.act('seek')
 for(let j=0;j<972&&garden.guided.length;j++)garden.frame(.041,0,0,0,0)
 assert(garden.choir.listening)
 if(!garden.choir.ready){
  garden.act('sing-back')
  assert(!garden.choir.answering)
 }
 for(let j=0;j<217&&!garden.choir.ready;j++)garden.frame(.041,0,0,0,0)
 assert(garden.choir.ready)
 garden.act('sing-back')
 assert(garden.choir.answering)
 for(let j=0;j<91;j++)garden.frame(.041,0,0,0,0)
 assert.equal(garden.choir.complete,i===2)
}
assert.equal(earned,'jelly-bell')
garden.act('chorus');assert(garden.choir.answering)
console.log('Hatchling waited, found a clear route back and heard all three reef calls')
garden.dispose()
assert.equal(garden.scene.children.length,0)

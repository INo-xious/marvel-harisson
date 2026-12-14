import type {Scenery} from '../ui/loading'
import {falls} from '../living/falls'
import {Weather} from '../living/weather'
import {Quality,type Preference} from './quality'
import {Fold} from './fold'
import {Trail,MoonPool} from './wildlife'
import {Owl} from './owl'
import {Rabbits} from './rabbits'
import {Ducklings} from './ducklings'
import {Drift} from './drift'
import {Kingfisher} from './kingfisher'
import {Lanterns} from './lanterns'
import {PlayViews} from '../play/views'
import {Millworks} from './engine'
import {Garden} from './garden'
import {riverside} from "./riverbank"
import {shoreline} from './shore'
import {groundCover,headwaters} from './ridge'
import {underwood} from './hollow'
import {Dormouse,visitHollow} from './dormouse'
import {waymarks} from "./waymarks"
import {Magic} from './magic'
import {FirstLeaf} from './first-leaf'
import {Companion} from "./companion"
import {Finish} from "./finish"
import * as T from 'three'
import {Painter} from './shade'
import {SillLight} from './sill-light'
import {installBridge,Structures} from './structures'
import {valleyFloor} from './land'
import {locateTrees,wood,meadows} from './grove'
import {Brook} from './water'
import {Skipping} from './skipping'
import {Rise} from './rise'
import {BrookSail} from './brook-sail'
import {P} from './mesh'
import {type Vec,type House,smooth} from '../geo'
import available from '../installed.json'

// Give links and other page input a turn while the banks are being sampled.
// Use the normal queue. A priority continuation can starve the worker
// starter on a browser with developer tools or a performance trace open.
const yieldToPage=()=>new Promise<void>(resolve=>setTimeout(resolve,0))
export type Lens={eye:Vec;target:Vec;fov:number;day:number;mist:number;focus?:[number,number]}
export class Valley{
 scene=new T.Scene()
 render:T.WebGLRenderer
 /** One exposure in the frame where the final colour pass is still readable. */
 expose?:(frame:HTMLCanvasElement)=>void
 quality:Quality
 art=new Painter(this.scene)
 private sill?:SillLight
 finish=new Finish(this.art)
 map=new Fold()
 moth=new Companion(this.art)
 magic=new Magic(this.art)
 openingLeaf=new FirstLeaf(this.art)
 trail=new Trail(this.art)
 pool=new MoonPool(this.art)
 drift=new Drift(this.art)
 ducklings=new Ducklings(this.art)
 rabbits=new Rabbits(this.art)
 owl=new Owl(this.art)
 bird=new Kingfisher(this.art)
 dormouse?:Dormouse
 lamps=new Lanterns(this.art)
 wheels?:ReturnType<typeof waymarks>
 garden=new Garden(this.art)
 mill=new Millworks(this.art)
 room?:import("../geo").House
 missing=new Set<House>()
 flowers=0;stars=0;repaired=false;restored=false
 camera=new T.PerspectiveCamera(59,1,.045,260)
 private forward=P()
 views=new PlayViews(this.scene,this.camera,this.art,this.mill)
 trees=locateTrees()
 structures=new Structures(this.art,()=>this.dirty=true,()=>this.room)
 sail=new BrookSail(this.art)
 rain=0
 weather=new Weather(this)
 private bank?:T.Group
 *buildFalls(){
  yield this.bird.root
  yield this.bank
  return yield* falls(this)
 }
 // The first river view also brings the kingfisher and wet stones
 // on screen. Submit each group while the next is still being built.
 primeRiver(group:T.Group){
  const previous=this.render.getRenderTarget()
  try{
   this.render.setRenderTarget(this.finish.frame)
   this.render.compile(group,this.camera,this.scene)
  }finally{this.render.setRenderTarget(previous)}
 }
 brook=new Brook(this.art)
 stones=new Skipping(this.art,this.brook)
 rise=new Rise(this.art,this.brook)
 atPier=false
 dirty=true
 indoors=false
 n=0
 time=0
 constructor(canvas:HTMLCanvasElement){
  this.render=new T.WebGLRenderer({canvas,antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'})
  this.render.info.autoReset=false
  this.quality=new Quality(this.render,this.finish,this.brook)
  this.resize()
 }
 apply(s:import("../play").Progress){
  this.moth.trust=s.trust;this.moth.fed=s.fed>0;this.flowers=s.flowers;this.stars=s.stars
  this.repaired=s.mill;this.restored=s.shrine
  this.garden.apply(s);this.mill.set(s.mill);this.views.apply(s)
  this.structures.unlock(s.shrine)
 }
 async start(room?:House,complete?:(stage:Scenery,fraction?:number)=>void){
  // Send a direct visitor's room first. It can arrive alongside the
  // ground. The binding shares the request, including its failure path.
  const visit=room?this.structures.load(room,true).catch(()=>undefined):undefined
  await Promise.all([
   installBridge(this.art,f=>complete?.('bridge',f)).then(()=>complete?.('bridge')),
   this.structures.load('cottage',false,f=>complete?.('cottage',f)).then(()=>complete?.('cottage')),
   this.landscape(complete)
  ])
  const rest=()=>{for(const id of available as House[])if(id!=='cottage')void this.exterior(id)}
  if(visit){
   // Leave bandwidth for the requested room, with a limit for a stalled
   // door. Loading the village itself never waits for the reader.
   void Promise.race([visit,new Promise(resolve=>setTimeout(resolve,750))]).then(rest)
  }else rest()
 }
 private async landscape(complete?:(stage:Scenery)=>void){
  const ground=valleyFloor(this.art,this.trees).then(()=>complete?.('terrain'))
  await yieldToPage()
  headwaters(this.art)
  this.wheels=waymarks(this.art);this.bank=riverside(this.art);shoreline(this.art)
  complete?.('brook')
  await yieldToPage()
  wood(this.art,this.trees)
  complete?.('trees')
  await yieldToPage()
  meadows(this.art);groundCover(this.art);underwood(this.art)
  complete?.('meadow')
  await ground
 }
 async exterior(id:House){
  try{
   await this.structures.load(id)
   this.missing.delete(id)
   return true
  }catch{
   this.missing.add(id)
   return false
  }
 }
 setQuality(preference:Preference){
  this.quality.choose(preference)
  this.resize()
 }
 get level(){return this.quality.tier}
 // Detach the old renderer's disposal callbacks while it still owns the
 // context. A later resize or a change of detail would otherwise try to
 // delete the old framebuffers through the restored WebGL device.
 releaseTargets(){
  this.finish.clearCut()
  this.sill?.release(this.art)
  this.art.depth?.dispose()
  this.brook.map.dispose()
  for(const target of [this.finish.frame,this.finish.a,this.finish.b])target.dispose()
  this.dirty=true
 }
 resize(){
  this.dirty=true;this.n=0
  const q=this.quality.setup
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);this.camera.aspect=w/h
  this.render.setPixelRatio(Math.min(q.ratio,devicePixelRatio,Math.sqrt(q.pixels/(w*h))))
  this.render.setSize(w,h,false)
  const size=this.render.getDrawingBufferSize(new T.Vector2());this.finish.resize(size.x,size.y,q.glow)
  this.camera.updateProjectionMatrix()
 }
 pose({eye,target,fov}:Lens){
  const cam=this.camera
  cam.position.set(...eye);cam.lookAt(...target)
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
  cam.updateMatrixWorld()
 }
 draw(lens:Lens,realTime:number,still=false){
  const dt=still?0:realTime
  const ripple=this.views.active?.moonlight?.frame(realTime,this.finish)
  const indoors=this.indoors&&!ripple
  if(ripple)lens=ripple.lens
  const roots=this.views.active?.unseal?.frame(realTime,this.finish,lens.day)
  if(roots)lens=roots
  const {day,mist}=lens
  this.time+=dt
  this.weather.frame(realTime,still)
  this.render.info.reset()
  const cam=this.camera
  this.pose(lens)
  this.openingLeaf.step(cam,still)
  this.mill.update(dt,this.structures,this.room)
  this.garden.update(this.time)
  this.stones.step(this.time,still,day)
  this.sail.step(this.time,still,this.structures.casement)
  this.lamps.step(this.time,day,still)
  this.wheels?.step(this.time,still)
  this.magic.update(this.time,cam.position,this.room,still)
  const silver=this.stars>0&&day>.64
  const jetty=this.atPier&&!silver&&cam.position.distanceToSquared(this.moth.cat.position)<144
  const glance=this.rise.step(this.time,jetty,still)
  this.moth.update(this.time,cam.position,this.indoors,this.views.offering,still?0:this.magic.hearth?.crackle,glance)
  this.trail.step(this.time,cam.position,this.indoors,this.garden.visitors,this.garden,still)
  const fishing=!!this.views.active?.ctx.stage.closest('[data-activity="fish"]')
  this.brook.u.silver.value=silver?(fishing?.22:1):0
  this.brook.u.sketch.value=ripple?smooth(.266,1.568,ripple.age):1
  this.pool.step(this.time,cam.position,silver&&!fishing&&!indoors,ripple,this.brook.u.koiRings.value)
  this.drift.update(this.time,cam.position,this.indoors,this.restored,day)
  this.bird.update(this.time,cam.position,this.indoors,still)
  this.rabbits.step(this.time,cam.position,indoors,still)
  this.owl.step(this.time,cam.position,indoors,still,day,this.structures.outside.has('post'))
  this.ducklings.step(this.time,cam.position,indoors,still,day,this.sail.active?this.sail.boat.position:undefined)
  const tilt=this.views.skyTilt
  this.finish.u.throughGlass.value=smooth(.294,.52,tilt)*(1-smooth(.641,.985,tilt))
  this.structures.tick(this.time,day,still)
  this.views.frame(realTime,still)
  cam.getWorldDirection(this.forward)
  const watching=!this.indoors&&visitHollow(cam.position,this.forward)
  if(watching)this.dormouse??=new Dormouse(this.art)
  this.dormouse?.step(this.time,cam.position,watching,still)
  this.art.time(this.time,{day,mist,inside:indoors},cam.position,this.forward)
  if(!still&&this.quality.measure(realTime))this.resize()
  const q=this.quality.setup
  if(this.dirty){this.art.bake(this.render,q.shadow);this.dirty=false}
  const sill=this.garden.guide.active&&this.level!=='low'
  if(sill)this.sill??=new SillLight()
  this.sill?.draw(this.render,this.art,this.trail.flock,sill?(this.level==='high'?1280:832):0,lens.focus?.[1])
  if(this.brook.needsReflection(cam,indoors,still||this.n%q.stride===0)){
   this.weather.beforeMirror()
   this.brook.reflect(this.render,cam,q.detail)
   this.weather.afterMirror(still)
  }
  this.art.regions.select(cam,false,q.detail)
  this.n++
  this.finish.draw(this.render,this.scene,cam,this.level==='low'?undefined:lens.focus)
  if(this.expose){
   const expose=this.expose
   this.expose=undefined
   expose(this.render.domElement)
  }
 }
}

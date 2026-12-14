import {CavernPaint} from './pigment'
import type {Admission,Journey} from '../living/moonpass'
import {basin} from './basin'
import {mooncaps,outcrops} from './mooncaps'
import {air} from './air'
import {onsen} from './onsen'
import {Lake} from './lake'
import {Visitor} from './visitor'
import {P,pack} from '../world/mesh'
import {Mesh,Matrix4,Quaternion,Euler} from 'three'

export async function openHollow(visit:Admission):Promise<Journey>{
 const {host,progress,signal}=visit
 const w=host.world
 const pause=async(f:number)=>{
  progress(f)
  await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
  signal.throwIfAborted()
 }
 const art=new CavernPaint(w),cam=art.camera
 let lake:Lake|undefined,visitor:Visitor|undefined
 const dispose=()=>{visitor?.dispose();lake?.dispose();art.dispose()}
 try{
  await pause(.28)
  const ledge=basin(art)
  await pause(.42)
  mooncaps(art)
  await pause(.59)
  outcrops(art)
  for(const part of art.scene.children)if(part instanceof Mesh)pack(part.geometry,part.material===art.cap)
  await pause(.699)
  lake=new Lake(art)
  const bob=onsen(art)
  air(art)
  await pause(.791)
  visitor=new Visitor(visit,art,ledge)
  const forward=P(),camera=new Matrix4()
  let first=true,last='',width=0,height=0
  const entrance={position:cam.position.clone(),quaternion:cam.quaternion.clone()}
  let departure:typeof entrance|undefined
  const bore=P(2.527,6.072,19.158)
  const frame:Journey['frame']=(dt,walk)=>{
   const resize=first||width!==innerWidth||height!==innerHeight
   if(resize){
    width=innerWidth;height=innerHeight
    cam.aspect=innerWidth/innerHeight
    cam.fov=cam.aspect<.75?78:62
    cam.updateProjectionMatrix()
   }
   if(walk){
    const {arrival,progress}=walk
    if(!arrival&&!departure)departure={position:cam.position.clone(),quaternion:cam.quaternion.clone()}
    const source=arrival?entrance:departure!
    const f=arrival?1-progress:progress
    cam.position.copy(source.position).lerp(bore,f)
    cam.position.y+=(.143+.016*Math.sin(progress*24))*Math.sin(progress*Math.PI)
    const turn=new Quaternion().setFromEuler(new Euler(arrival?-.083:-.181,arrival?0:Math.PI+.304*f*f,0,'YXZ'))
    cam.quaternion.copy(source.quaternion).slerp(turn,arrival?f:Math.min(1,f*1.83))
    cam.updateMatrixWorld()
   }else visitor!.step(dt)
   if(signal.aborted)return
   const phase=(visit.mount.dataset.view??'')+(visitor!.below?.stamp??'')+visitor!.fishingFrame
   const still=host.still||dt<=0
   const deep=!walk?visitor!.below:undefined
   const lens=deep?.cam??cam
   const moved=!camera.equals(lens.matrixWorld)
   if(!resize&&still&&!moved&&phase===last&&!w.expose)return
   if(!still&&w.quality.measure(dt))w.resize()
   art.step(still?0:dt)
   bob(art.uniforms.seconds.value)
   camera.copy(lens.matrixWorld)
   last=phase
   w.render.info.reset()
   w.art.time(art.uniforms.seconds.value,{day:1,mist:0,inside:true},lens.position,lens.getWorldDirection(forward))
   w.finish.u.throughGlass.value=0
   if(deep)deep.reflect(lake!)
   else lake!.reflect(resize||still)
   const previous=w.finish.foreground
   if(!walk&&visitor!.bubbles)w.finish.foreground=visitor!.bubbles
   try{w.finish.draw(w.render,deep?.scene??art.scene,lens)}
   finally{w.finish.foreground=previous}
   if(w.expose){const expose=w.expose;w.expose=undefined;expose(w.render.domElement)}
   first=false
  }
  await pause(.91)
  return {frame,dispose}
 }catch(error){dispose();throw error}
}

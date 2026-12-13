import {CavernPaint} from './pigment'
import type {Admission,Journey} from '../living/moonpass'
import {basin} from './basin'
import {mooncaps,outcrops} from './mooncaps'
import {air} from './air'
import {Lake} from './lake'
import {Visitor} from './visitor'
import {P,pack} from '../world/mesh'
import {Mesh,Matrix4} from 'three'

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
  air(art)
  await pause(.791)
  visitor=new Visitor(visit,art,ledge)
  const forward=P(),camera=new Matrix4()
  let first=true,last='',width=0,height=0
  const frame=(dt:number)=>{
   const resize=first||width!==innerWidth||height!==innerHeight
   if(resize){
    width=innerWidth;height=innerHeight
    cam.aspect=innerWidth/innerHeight
    cam.fov=cam.aspect<.75?78:62
    cam.updateProjectionMatrix()
   }
   visitor!.step(dt)
   if(signal.aborted)return
   const phase=visit.mount.dataset.view??''
   const still=host.still||dt<=0
   const moved=!camera.equals(cam.matrixWorld)
   if(!resize&&still&&!moved&&phase===last&&!w.expose)return
   if(!still&&w.quality.measure(dt))w.resize()
   art.step(still?0:dt)
   camera.copy(cam.matrixWorld)
   last=phase
   w.render.info.reset()
   w.art.time(art.uniforms.seconds.value,{day:1,mist:0,inside:true},cam.position,cam.getWorldDirection(forward))
   w.finish.u.throughGlass.value=0
   lake!.reflect(resize||still)
   w.finish.draw(w.render,art.scene,cam)
   if(w.expose){const expose=w.expose;w.expose=undefined;expose(w.render.domElement)}
   first=false
  }
  await pause(.91)
  return {frame,dispose}
 }catch(error){dispose();throw error}
}

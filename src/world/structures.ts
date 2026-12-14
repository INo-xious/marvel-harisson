import * as T from 'three'
import {Casement} from './casement'
import {storedGame} from '../chess/stored'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {places,type House,plans,toWorld,type Vec} from '../geo'
import {Painter} from './shade'
import {P} from './mesh'

const gltf=new GLTFLoader()
const glass=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.235,side:T.DoubleSide,depthWrite:false})
glass.name='Greenhouse glass'
type Transfer=(fraction:number)=>void
// A binary glTF carries its uncompressed byte length in the header. Use
// that even when a CDN serves compressed data or omits Content-Length.
async function readModel(response:Response,report?:Transfer){
 if(!report||!response.body||typeof TransformStream==='undefined')return response.arrayBuffer()
 const header=new Uint8Array(12)
 let seen=0,total=0
 const body=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
  transform(bytes,stream){
   if(seen<header.length){
    header.set(bytes.subarray(0,header.length-seen),seen)
    if(seen+bytes.length>=12)total=new DataView(header.buffer).getUint32(8,true)
   }
   seen+=bytes.byteLength
   // Keep the final part of each model for parsing and material binding.
   if(total)report(Math.min(1,seen/total)*.94)
   stream.enqueue(bytes)
  }
 }))
 return new Response(body).arrayBuffer()
}
export async function asset(p:Painter,url:string,inside=false,report?:Transfer){
 // Our GLBs contain all their data. Bound a stalled request so an
 // unavailable doorway cannot leave the visitor waiting indefinitely.
 const response=await fetch(url,{signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw new Error('Failed to load scenery ('+response.status+')')
 const {scene}=await gltf.parseAsync(await readModel(response,report),'/')
 const windows=!inside&&/\/(library|cottage|observatory|mill|post)\.glb$/.test(url)
 const insidePaint=inside&&url.endsWith('/observatory-inside.glb')?'HOUSE INSIDE DOME':'HOUSE INSIDE'
 const glassLight=windows?'WINDOW':url.endsWith('/crossing.glb')?'LAMP':'GLOW'
 scene.traverse(obj=>{
  if(obj instanceof T.Mesh){
   if(obj.name.startsWith('Glass')){
    obj.material=glass;obj.castShadow=false
    return
   }
   const glow=obj.name.toLowerCase().includes('glow')
   const token=inside&&(obj.name.startsWith('Prize')||obj.name==='Orrery')
   const paint=token?'TOKEN INSIDE':inside?insidePaint:'HOUSE'
   const metal=obj.name==='Lanterns'&&url.endsWith('/crossing.glb')
   obj.material=p.ink(obj.name==='GuardianEyesGlow'?'ENAMEL':metal?'BRASS':glow?glassLight:paint)
   obj.castShadow=!glow
  }
 })
 return scene
}
export async function installBridge(p:Painter,report?:Transfer){
 const group=await asset(p,'/landscape/crossing.glb',false,report)
 group.name='Lantern Bridge'
 p.scene.add(group)
 return group
}
export class Structures{
 outside=new Map<House,T.Group>()
 inside=new Map<House,T.Group>()
 private pending=new Map<string,Promise<T.Group>>()
 private minute?:T.Object3D
 private hour?:T.Object3D
 private bell?:T.Object3D
 private record?:T.Object3D
 casement?:Casement
 owns?:(id:string)=>boolean
 workbench?:ReturnType<typeof import('../play/workshop')['installBench']>
 book?:typeof import('./atlas-print')['atlas']
 press?:typeof import('./postmark')['letterpress']
 private speed=0
 private previous=0
 recordOn=false
 private epoch=-90
 private open=false
 unlock(open:boolean){
  this.open=open
  for(const group of [this.outside.get('tree'),this.inside.get('tree')]){
   const seal=group?.getObjectByName('TreeGlow')
   if(seal)seal.visible=open
  }
 }
 tick(t:number,day:number,still:boolean){
  const dt=Math.min(.07,Math.max(0,t-this.previous))
  this.previous=t
  const hearth=this.inside.get('cottage')
  if(hearth?.visible)this.casement?.pose(t,0)
  if(hearth?.visible&&!still){
   this.record??=hearth.getObjectByName('Record')
   this.speed+=(Number(this.recordOn)-this.speed)*(1-Math.exp(-dt*(this.recordOn?4.8:1.93)))
   if(this.record)this.record.rotation.y-=this.speed*dt*3.49
  }
  const box=this.outside.get('post')
  if(!box)return
  this.minute??=box.getObjectByName('Minute')
  this.hour??=box.getObjectByName('Hour')
  this.bell??=box.getObjectByName('Bell')
  // Keep one continuous village clock across frames at a standstill. The tour
  // itself advances from 4:10 in the afternoon to 9:25 at the south bank.
  const mins=16*60+10+day*315+t/60
  if(this.minute)this.minute.rotation.z=-mins*Math.PI/30
  if(this.hour)this.hour.rotation.z=-mins*Math.PI/360
  if(this.bell){
   const dt=t-this.epoch
   this.bell.rotation.z=still?0:.219*Math.sin(dt*6.3)*Math.exp(-1.12*dt)
  }
 }
 arrive(t:number){this.epoch=t}
 constructor(public art:Painter,public dirty:()=>void,private active:()=>House|undefined=()=>undefined){}
 load(id:House,interior=false,report?:Transfer){
  const url='/houses/'+id+(interior?'-inside':'')+'.glb'
  if(this.pending.has(url))return this.pending.get(url)!
  if(interior&&id==='library')void import('./atlas-print').then(m=>this.book=m.atlas).catch(()=>{})
  if(interior&&id==='post')void import('./postmark').then(m=>this.press=m.letterpress).catch(()=>{})
  const bench=interior&&id==='mill'?import('../play/workshop').catch(()=>undefined):undefined
  const game=interior&&id==='library'&&storedGame()
    ?import('../chess/library').catch(()=>undefined):undefined
  const out=asset(this.art,url,interior,report).then(async group=>{
   if(game){
    // The chess module is optional. A blocked or delayed download may
    // never keep the library door closed. A late load can still dress
    // the board, unless a visitor has taken it over in the meantime.
    const board=group.getObjectByName('ChessBoard')
    const placed=game.then(module=>{
     if(module&&board?.visible){module.setLibraryBoard(board);this.dirty()}
    })
    await Promise.race([placed,new Promise(resolve=>setTimeout(resolve,220))])
   }
   group.name=id+(interior?' · inside':'')
   const [x,z,y,a]=places[id].house
   group.position.set(x,y,z);group.rotation.y=a
   if(bench){
    const mechanism=await bench
    if(mechanism)this.workbench=mechanism.installBench(this.art,group,this.owns)
   }
   this.art.scene.add(group)
   group.updateMatrixWorld(true)
   // A visitor can follow a direct article link before the exterior finishes.
   // Never install an opaque window in front of the current interior.
   group.visible=!interior&&id!==this.active()
   ;(interior?this.inside:this.outside).set(id,group)
   if(interior&&id==='cottage')this.casement=new Casement(group,this.art)
   if(id==='tree')this.unlock(this.open)
   group.traverse(item=>{
    if(!item.name.startsWith('Light_'))return
    const strength=item.name.includes('Ceiling')?.79:.41
    // The letter desk is just over a metre below a lantern. Let the
    // postage and the folds hold their colour in the smaller room.
    const power=interior&&id==='post'?strength*.61:strength
    this.art.lamp(item.getWorldPosition(P()).toArray(),interior?power:1.45,interior)
   })
   this.dirty()
   return group
  }).catch(e=>{this.pending.delete(url);throw e})
  this.pending.set(url,out)
  return out
 }
}

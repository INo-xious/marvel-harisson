import * as T from 'three'
import {Brush,P} from './mesh'
import {clampYaw,claw,type Demonstrator} from './demonstrator'
import {castings,gripHeight,sockets,station,type ArmControl} from '../play/arm-control'
import type {SceneView} from '../play/views'
import {localLens} from './lenses'
import type {Lens} from './valley'

const iron='#373140',wood='#653a2c',bronze='#99552f',teal='#195354'
const copper='#ff7853',gold='#ffca45',blue='#50d8df'
const hues=[copper,blue,gold],shade=['#8e331e','#12636b','#ac610e']
const ivory='#ffe2a1',flat:[number,number,number]=[Math.PI/2,0,0]
const {PI,sin,cos}=Math

// A casting and its negative share the same radial outline. The shape
// remains readable in the lamplight even without relying on its enamel.
function outline(b:Brush,id:number,x:number,y:number,z:number,cut=false){
 const n=[32,24,12][id]
 const rim=(i:number)=>id===0?(i%4<2?1:.74):id===1?1:i%2?.54:1
 const point=(i:number,scale:number,h:number)=>{
  const t=2*PI*i/n+(cut?clampYaw-PI/2:0)
  return P(x+scale*rim(i)*sin(t),y+h,z+scale*rim(i)*cos(t))
 }
 const r=cut?.109:.123
 const top=cut?.003:.027
 const center=P(x,y+top,z)
 for(let i=0;i<n;i++){
  const j=(i+1)%n
  const a=point(i,r,0),d=point(j,r,0)
  const u=point(i,r*.91,top),v=point(j,r*.91,top)
  if(!cut)b.face(point(i,r,-.028),point(j,r,-.028),d,a,shade[id])
  b.face(a,d,v,u,cut?hues[id]:i%3?shade[id]:ivory)
  b.face(u,v,center,null,hues[id])
 }
 b.pole(iron,x,y+top+.0016,z,id===1?.061:.032,.004,16)
 if(cut)return
 if(id===1){
  b.ring(ivory,x,y+top+.002,z,.062,flat)
  for(let i=0;i<8;i++){
   const a=i*PI/4
   b.rock('#deffff',x+.085*cos(a),y+top+.004,z+.085*sin(a),.013,.013,.013,undefined,1)
  }
 }else{
  b.pole(ivory,x,y+top+.006,z,.024,.009,id?6:8)
  b.box(shade[id],x,y+top+.011,z,.028,.003,.005,[0,-.51,0])
 }
}

function jig(material:T.Material,parent:T.Group){
 const b=new Brush()
 b.box(wood,.733,.018,0,.714,.041,1.119)
 b.box(bronze,.733,.033,0,.695,.024,1.112)
 b.box(iron,.733,.041,0,.685,.021,1.096)
 b.box(teal,.883,.052,0,.327,.011,1.083)
 b.box('#b77b44',.734,.056,0,.005,.009,1.084)
 for(const x of [.416,1.05])for(const z of [-.511,0,.511]){
  b.pole(ivory,x,.06,z,.012,.011,8)
  b.box(wood,x,.067,z,.017,.002,.003,[0,.471,0])
 }
 for(let i=0;i<6;i++){
  const {x,z}=station(i),token=sockets[i-3]
  b.pole(wood,x,.057,z,.147,.014,28)
  b.pole(i<3?bronze:shade[token],x,.066,z,.143,.012,28)
  b.pole(iron,x,.073,z,.137,.012,28)
  b.ring(i<3?'#bf8651':hues[token],x,.075,z,.124,flat,32)
  if(i>=3)outline(b,token,x,.079,z,true)
  else b.ring('#805132',x,.081,z,.062,flat,20)
 }
 return b.end(material,parent,'Millwright’s jig',false)!
}

function casting(material:T.Material,parent:T.Group,id:number){
 const b=new Brush()
 // Two parallel lands 274 mm apart take the original gripper pads.
 b.pole(iron,0,-.04,0,.116,.044,24)
 b.pole(shade[id],0,-.019,0,.134,.027,24)
 b.pole(hues[id],0,.002,0,.131,.022,24)
 b.pole(iron,0,.018,0,.133,.014,24)
 for(const s of [-1,1]){
  b.box('#5a4045',0,0,s*.13,.079,.063,.014)
  b.box(ivory,0,.028,s*.127,.056,.005,.012)
 }
 outline(b,id,0,.042,0)
 const mesh=b.end(material,parent,castings[id],false)!
 mesh.rotation.y=clampYaw-PI/2
 return mesh
}

/** The cup and foot were exported as one mesh. For this attachment use a
 * copy of the packed foot without the cup. The GLB itself stays untouched. */
function foot(item:T.Mesh,parent:T.Group){
 const model=item.geometry.clone()
 const {position}=model.attributes
 const index=model.index!
 const keep:number[]=[]
 for(let i=0;i<index.count;i+=3){
  if(position.getX(index.getX(i))*item.scale.x<.38)keep.push(index.getX(i),index.getX(i+1),index.getX(i+2))
 }
 model.setIndex(keep)
 const base=new T.Mesh(model,item.material)
 base.scale.copy(item.scale)
 base.name='Pivot'
 parent.add(base)
}

export function benchLens(view:Lens):Lens{
 const ratio=innerWidth/innerHeight
 const side=ratio>=1.23
 const compact=T.MathUtils.clamp((568-innerHeight)/100,0,1)
 const eye=[2.539,3.038,-3.228]
 const at=side?[1.46,1.236,-4.654]:[1.889,1.236-.122*compact,-4.533+.134*compact]
 const distance=Math.hypot(...eye.map((v,i)=>v-at[i]))
 const width=side?3.71:1.923
 const height=side?2.566:3.03+.28*compact
 const fov=2*Math.atan(Math.max(height,width/ratio)/(2*distance))*180/PI
 return localLens('mill',eye,at,fov,view.day)
}

export class SortingBench{
 readonly root=new T.Group()
 private plane=new T.Plane(P(0,1,0))
 private cursor=P()
 private parts:T.Mesh[]
 private pointer:T.Mesh
 private halo:T.Mesh
 private old:{part:T.Object3D;visible:boolean}[]
 constructor(view:SceneView,room:T.Group,private arm:Demonstrator){
  const base=room.getObjectByName('ArmStand') as T.Mesh
  const ink=view.art.ink('HOUSE INSIDE')
  const stand=new T.Group()
  room.updateWorldMatrix(true,false)
  stand.applyMatrix4(room.matrixWorld)
  this.root.position.copy(base.position)
  this.root.name='Sorting attachment'
  stand.add(this.root)
  view.group.add(stand)
  this.old=['ArmStar','ArmStarGlow','ArmStand'].map(name=>{
   const part=room.getObjectByName(name)!
   return {part,visible:part.visible}
  })
  foot(base,this.root)
  jig(ink,this.root)
  this.parts=castings.map((_,id)=>casting(ink,this.root,id))
  const b=new Brush()
  for(let i=0;i<4;i++){
   const a=i*PI/2
   b.box('#ffe497',.134*sin(a),0,.134*cos(a),.062,.009,.009,[0,a,0])
   b.box('#ffe497',.142*sin(a),0,.142*cos(a),.017,.008,.017,[0,a+PI/4,0])
  }
  this.pointer=b.end(view.art.ink('GLOW'),this.root,'Plumb marker',false)!
  for(let i=0;i<12;i++){
   const a=i*PI/6
   b.box('#ffd88c',.139*sin(a),0,.139*cos(a),.035,.007,.009,[0,a,0])
  }
  this.halo=b.end(view.art.ink('GLOW'),this.root,'Matching mould',false)!
 }
 show(on:boolean){
  this.root.visible=on
  for(const {part,visible} of this.old)part.visible=!on&&visible
 }
 // Intersect the camera ray at the height the visitor actually grabbed.
 // Holding this plane constant prevents feedback as the wrist descends.
 project(view:SceneView,e:PointerEvent,y:number){
  this.plane.constant=-y
  const pointer=view.sight(e.clientX/innerWidth,e.clientY/innerHeight).ray.intersectPlane(this.plane,this.cursor)
  if(pointer)return this.root.worldToLocal(pointer)
 }
 frame(control:ArmControl){
  const {angles,slots,gap}=control.state
  const travel=this.arm.drive(angles,gap)
  const {x,height,z}=claw(angles)
  this.parts.forEach((item,index)=>{
   const slot=slots[index]
   if(slot<0)item.position.set(x,height,z)
   else{
    const p=station(slot)
    item.position.set(p.x,gripHeight,p.z)
   }
  })
  this.pointer.visible=!control.locked
  const target=control.nearest
  this.pointer.position.set(x,target>=0&&slots.includes(target)?.223:.098,z)
  const match=sockets.indexOf(control.held)+3
  this.halo.visible=!control.locked&&control.held>=0&&!slots.includes(match)
  if(this.halo.visible){
   const p=station(match)
   this.halo.position.set(p.x,.099,p.z)
  }
  return travel
 }
}

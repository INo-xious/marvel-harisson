import * as T from 'three'
import {TAU, type Vec,random} from '../geo'

/** A tiny mesh sketchbook. Positions in metres, paint in linear RGB. */
export type Paint = string | T.Color | number
export const P=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rgb=(c:Paint,f=1)=>c instanceof T.Color ? c.clone().multiplyScalar(f):new T.Color(c).multiplyScalar(f)
const up=P(0,1,0), down=P(0,-1,0),t=P(),q=new T.Quaternion()
const primitives=new Map<string,T.BufferGeometry>()
function shape(name:string,N=7){
 const key=name+N
 if(!primitives.has(key)){
  const g=name==='box'?new T.BoxGeometry():name==='rock'?new T.IcosahedronGeometry(1,N):name==='lump'?new T.DodecahedronGeometry(1,0):name==='ring'?new T.TorusGeometry(1,.122,5,N):new T.CylinderGeometry(1,1,1,N)
  primitives.set(key,g)
 }
 return primitives.get(key)!
}
export class Brush{
 pos:number[]=[]
 col:number[]=[]
 nor:number[]=[]
 uv:number[]=[]
 idx:number[]=[]
 normalCol=false
 get size(){return this.pos.length/3}
 add(p:T.Vector3,n:T.Vector3,c:T.Color,u=0,v=0){
  this.pos.push(p.x,p.y,p.z)
  this.nor.push(n.x,n.y,n.z)
  this.col.push(c.r,c.g,c.b)
  this.uv.push(u,v)
 }
 face(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3|null,tint:Paint,top?:Paint,normal?:T.Vector3,uv?:[number,number,number,number]){
  const n=normal||P().subVectors(b,a).cross(P().subVectors(c,a)).normalize()
  const k=this.size,C=rgb(tint),D=top!==undefined?rgb(top):C
  const [x,y,u,v]=uv||[0,0,1,1]
  this.add(a,n,C,x,y);this.add(b,n,C,u,y);this.add(c,n,D,d?u:(u+x)*.5,v)
  this.idx.push(k,k+1,k+2)
  if(d){this.add(d,n,D,x,v);this.idx.push(k,k+2,k+3)}
 }
 stamp(g:T.BufferGeometry,c:Paint,X:number,Y:number,Z:number,W:number,H:number,D:number,rot?:T.Quaternion|Vec,cap?:number){
  const start=this.size,C=rgb(c)
  const r=rot instanceof T.Quaternion?rot:rot?q.setFromEuler(new T.Euler(...rot,'YXZ')):undefined
  const pt=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=g.getAttribute('uv')
  for(let i=0;i<pt.count;i++){
   const y=pt.getY(i), a=cap!==undefined?1+cap*y:1
   t.set(pt.getX(i)*W,y*H,pt.getZ(i)*D)
   if(r)t.applyQuaternion(r)
   this.pos.push(X+t.x,Y+t.y,Z+t.z)
   t.set(normal.getX(i)/W,normal.getY(i)/H,normal.getZ(i)/D).normalize()
   if(r)t.applyQuaternion(r)
   this.nor.push(t.x,t.y,t.z)
   this.col.push(C.r*a,C.g*a,C.b*a)
   this.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0)
  }
  const index=g.getIndex()
  if(index)for(let i=0;i<index.count;i++)this.idx.push(start+index.getX(i))
  else for(let i=0;i<pt.count;i++)this.idx.push(start+i)
 }
 box(c:Paint,x:number,y:number,z:number,w:number,h:number,d:number,rot?:Vec|T.Quaternion){this.stamp(shape('box'),c,x,y,z,w,h,d,rot)}
 rock(c:Paint,x:number,y:number,z:number,w:number,h=w,d=w,rot?:Vec|T.Quaternion,k=0,cap=.22){this.stamp(shape(k===-1?'lump':'rock',k),c,x,y,z,w,h,d,rot,cap)}
 pole(c:Paint,x:number,y:number,z:number,w:number,h:number,N=9,rot?:Vec|T.Quaternion){this.stamp(shape('cyl',N),c,x,y,z,w,h,w,rot)}
 ring(c:Paint,x:number,y:number,z:number,w:number,rot?:Vec|T.Quaternion,N=20){this.stamp(shape('ring',N),c,x,y,z,w,w,w,rot)}
 bar(c:Paint,a:T.Vector3,b:T.Vector3,w:number,d=w,round=0){
  const m=a.clone().lerp(b,.5),l=b.clone().sub(a)
  if(l.lengthSq()<1e-10)return
  this.stamp(shape(round?'cyl':'box',round),c,m.x,m.y,m.z,w,l.length(),d,q.setFromUnitVectors(up,l.normalize()))
 }
 /** A continuous tube. Unequal radii, flutes and occasional mossy facets. */
 limb(c:Paint,pts:T.Vector3[],radii:number[],sides=8,twist=.14,flute=.09,uneven=.08){
  const {sin,cos}=Math
  const C=rgb(c),n=this.size,H=pts.length
  let prev=Math.abs(pts[1].x-pts[0].x)<.1?P(1,0,0):P(0,0,1)
  for(let j=0;j<H;j++){
   const dir=P().subVectors(pts[Math.min(j+1,H-1)],pts[Math.max(0,j-1)]).normalize()
   let v=dir.clone().cross(prev)
   if(v.lengthSq()<.01)v=dir.clone().cross(up)
   if(v.lengthSq()<.01)v=P(0,0,1)
   v.normalize()
   const u=v.clone().cross(dir).normalize()
   prev=u
   for(let i=0;i<sides;i++){
    const a=TAU*i/sides+j*twist, rad=radii[j]*(1+flute*sin(5*a+.73*j))
    const norm=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a))
    const k=n+j*sides+i,l=n+j*sides+(i+1)%sides
    this.add(pts[j].clone().addScaledVector(norm,rad),norm,rgb(C,1+uneven*(sin(i*5+j*.61)+cos(i*1.73))),i/sides,j/(H-1))
    if(j>0)this.idx.push(k-sides,l-sides,l,k-sides,l,k)
   }
  }
  for(let i=2;i<sides;i++){
   this.idx.push(n,n+i,n+i-1)
   const o=n+(H-1)*sides
   this.idx.push(o,o+i-1,o+i)
  }
 }
 end(mat:T.Material,group:T.Object3D,name:string,cast=true){
  if(!this.size)return
  const g=new T.BufferGeometry()
  for(const [field,f,l] of [['position',this.pos,3],['normal',this.nor,3],['color',this.col,3],['uv',this.uv,2]] as const)g.setAttribute(field,new T.Float32BufferAttribute(f,l))
  g.setIndex(this.idx);g.computeBoundingSphere()
  const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.castShadow=cast
  group.add(mesh)
  this.pos=[];this.col=[];this.uv=[];this.nor=[];this.idx=[]
  return mesh
 }
}
// A cluster of stones, flower centres or crowns shares its source facets.
// Keep the blades and irregular branches merged per area, so they can be
// culled independently. The instance tint includes the lighter top faces.
const transform=new T.Matrix4(),centre=P(),axis=P(),rotation=new T.Quaternion()
// Mesh positions and the physical picking surface stay in metres. Only the
// ancillary data of static batches is packed. Half floats preserve pigments
// brighter than white and the continuous transition through lamplight.
export function pack(g:T.BufferGeometry,tiled=false){
 const a=g.attributes
 // TypedArray.from with a mapper materializes each source as an iterable.
 // These three buffers account for millions of values on the first visit.
 const c=a.color.array,n=a.normal.array,t=a.uv.array
 const tint=new Uint16Array(c.length),normal=new Int8Array(n.length),uv=new Uint16Array(t.length)
 for(let i=0;i<c.length;i++)tint[i]=T.DataUtils.toHalfFloat(c[i])
 for(let i=0;i<n.length;i++)normal[i]=Math.round(n[i]*127)
 if(tiled)for(let i=0;i<t.length;i++)uv[i]=T.DataUtils.toHalfFloat(t[i])
 else for(let i=0;i<t.length;i++)uv[i]=Math.round(t[i]*65535)
 g.setAttribute('color',new T.Float16BufferAttribute(tint,3))
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
 g.setAttribute('uv',tiled?new T.Float16BufferAttribute(uv,2):new T.BufferAttribute(uv,2,true))
}
export class Scatter extends Brush{
 private repeats=new Map<T.BufferGeometry,{poses:number[],tints:number[]}>()
 override rock(c:Paint,x:number,y:number,z:number,w:number,h=w,d=w,rot?:Vec|T.Quaternion,k=0,cap=.22){
  const base=shape(k===-1?'lump':'rock',k)
  let batch=this.repeats.get(base)
  if(!batch)this.repeats.set(base,batch={poses:[],tints:[]})
  const r=rot instanceof T.Quaternion?rot:rot?rotation.setFromEuler(new T.Euler(...rot,'YXZ')):rotation.identity()
  transform.compose(centre.set(x,y,z),r,axis.set(w,h,d))
  const tint=rgb(c)
  transform.toArray(batch.poses,batch.poses.length)
  batch.tints.push(tint.r,tint.g,tint.b,cap)
 }
 gather(p:import('./shade').Painter,ink:string,host:T.Object3D,name:string,cast=true){
  const out:T.Mesh[]=[]
  const unique=this.end(p.ink(ink),host,name,cast)
  if(unique){pack(unique.geometry);out.push(unique)}
  for(const [base,{poses,tints}] of this.repeats){
   const g=new T.BufferGeometry()
   for(const attr of ['position','normal','uv'])g.setAttribute(attr,base.getAttribute(attr))
   g.setIndex(base.index)
   g.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(tints),4))
   const mesh=new T.InstancedMesh(g,p.ink(ink+' COPIES'),poses.length/16)
   mesh.name=name;mesh.castShadow=cast
   mesh.instanceMatrix.array.set(poses)
   mesh.computeBoundingBox()
   mesh.boundingSphere=mesh.boundingBox!.getBoundingSphere(new T.Sphere())
   mesh.boundingSphere.radius+=.12
   host.add(mesh)
   out.push(mesh)
  }
  this.repeats.clear()
  return out
 }
}
export function tiles(name:string,p:import('./shade').Painter,ink:string,host:T.Object3D,span=12,cast=true){
 const parts=new Map<string,Scatter>()
 return {
  at(x:number,z:number){
   const k=Math.floor(x/span)+'/'+Math.floor(z/span)
   if(!parts.has(k))parts.set(k,new Scatter())
   return parts.get(k)!
  },
  finish(sight=Infinity,reflection=sight){
   const out:T.Mesh[]=[]
   for(const [k,brush] of parts)out.push(...brush.gather(p,ink,host,name+' '+k,cast))
   for(const mesh of out)p.regions.add(mesh,sight,reflection)
   parts.clear()
   return out
  }
 }
}

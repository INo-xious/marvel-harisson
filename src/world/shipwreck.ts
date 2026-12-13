import * as T from 'three'
import {clamp,smooth} from '../geo'
import {P} from './mesh'

/** Split the very same painted triangles at two plank joints. Share
 * vertex data and ink. No extra boat models or draws until an impact. */
export class Timbers{
 private parts:T.Mesh[]=[]
 constructor(private hull:T.Mesh,private mast:T.Group){
  const g=hull.geometry,pos=g.getAttribute('position'),index=g.getIndex()!
  const splits:number[][]=[[],[],[]]
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3
   splits[x<-.03557?0:x>.03557?2:1].push(a,b,c)
  }
  for(let i=0;i<3;i++){
   const geo=new T.BufferGeometry()
   for(const k in g.attributes)geo.setAttribute(k,g.attributes[k])
   geo.setIndex(splits[i])
   geo.computeBoundingSphere()
   geo.boundingSphere!.radius+=.42
   const part=new T.Mesh(geo,hull.material)
   part.name=['Stern boards','Keel','Bow'][i]
   this.parts.push(part)
   hull.parent!.add(part)
  }
 }
 fall(q:number,reef:number){
  const open=smooth(0,.318,q),sink=smooth(.24,.958,q)
  this.hull.visible=false
  this.mast.rotation.z=.543*reef+1.18*open+.246*sink
  this.mast.rotation.x=-open*.427
  this.mast.position.set(.003-.006*open,.022+.008*open-.207*sink,.005+.013*open)
  for(let i=0;i<3;i++){
   const mesh=this.parts[i],s=i-1
   mesh.visible=true
   const p=clamp(q-.055*s)
   const pitch=open*(s===-1?.27:s===1?-.467:.101)+s*sink*.446
   const roll=open*(i===0?1.41:i===1?-.383:-1.053)
   mesh.rotation.set(roll,s*.387*open,pitch)
   const pivot=P(.054*s,.014,0)
   mesh.position.copy(pivot).sub(pivot.applyEuler(mesh.rotation))
   mesh.position.x+=s*.047*open
   mesh.position.z+=(s===-1?.052:s===0?.011:-.046)*open
   mesh.position.y+=.031*Math.sin(Math.PI*clamp(p/.341))*(s===0?.363:1)-.216*smooth(.189,.966,p)
  }
 }
 restore(){
  this.hull.visible=true
  for(const mesh of this.parts)mesh.visible=false
  this.mast.rotation.set(0,0,0)
  this.mast.position.set(.003,.022,.005)
 }
}

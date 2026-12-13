import {Raycaster,Vector2} from 'three'
import type {PerspectiveCamera} from 'three'
import {boxEdge,clamp,localXZ,places,smooth,type House,type Pair} from '../geo'
import type {Floor,Rect,Upper,UpperFloor} from './contracts'
import mesh from './footprints.json'

const {floor,hypot,round,min,max,abs}=Math
const step=1/mesh.rate
const bands:Partial<Record<Floor,number[][]>>=mesh.rooms
const offset=80,span=160
const key=(x:number,z:number)=>(round(x/step)+offset)+span*(round(z/step)+128)
const xy=(q:number):Pair=>[(q%span-offset)*step,(floor(q/span)-128)*step]
const stepDirs=[[1,0],[-1,0],[0,-1],[0,1],[1,1],[1,-1],[-1,-1],[-1,1]]
const layouts=new Map<Floor,Map<number,number[]>>()
for(const [floorId,rows] of Object.entries(bands)){
 const byZ=new Map<number,number[]>()
 for(const [z,Z,...segments] of rows)for(let v=z;v<=Z;v++)byZ.set(v,segments)
 layouts.set(floorId as Floor,byZ)
}
export const up=(level:Floor):level is Upper=>level==='attic'||level==='gallery'||level==='cellar'||level==='crown'

/** The same floor in house space serves touch walking, keyboard, doors and pads.
 * Narrow shelves and the curved tree come from the GLBs. Movable or added props
 * carry their own footprint. An interior only allocates a route grid on a tap. */
export class Footing{
 readonly floors=new Map<Upper,UpperFloor>()
 readonly extra=new Map<Floor,Rect[]>()
 private raycast=new Raycaster()
 private cursor=new Vector2()
 block(id:Floor,bounds:Rect){
  let list=this.extra.get(id)
  if(!list)this.extra.set(id,list=[])
  list.push(bounds)
 }
 open(id:Floor,x:number,z:number){
  if(up(id)){
   if(!this.floors.get(id)?.areas.some(rect=>boxEdge(x,z,rect)<=0))return false
  }else{
   const row=layouts.get(id)?.get(round(z*mesh.rate))
   if(!row)return false
   const u=round(x*mesh.rate)
   let ok=false
   for(let n=0;n<row.length;n+=2)if(row[n]<=u&&u<=row[n+1]){ok=true;break}
   if(!ok)return false
  }
  const props=this.extra.get(id)
  if(props)for(const rect of props)if(boxEdge(x,z,rect)<.22)return false
  return true
 }
 height(level:Floor,x:number,z:number){
  if(up(level))return this.floors.get(level)!.height
  return level==='mill'?.245*smooth(-1.82,-2.2,z)*smooth(-.31,-.58,x):0
 }
 pick(id:House,level:Floor,camera:PerspectiveCamera,x:number,y:number):Pair|undefined{
  const r=this.raycast
  r.setFromCamera(this.cursor.set(x/innerWidth*2-1,1-y/innerHeight*2),camera)
  const {direction:d,origin:o}=r.ray
  if(d.y>-.035)return
  let ground=places[id].house[2]+(up(level)?this.height(level,0,0):0)
  let scale=(ground-o.y)/d.y
  if(scale<=0||scale>16)return
  let p=localXZ(id,o.x+scale*d.x,o.z+scale*d.z)
  if(level==='mill'){
   scale=(ground+this.height(level,...p)-o.y)/d.y
   p=localXZ(id,o.x+scale*d.x,o.z+scale*d.z)
  }
  return p
 }
 clear(id:Floor,x:number,z:number,a:number,b:number){
  const n=Math.ceil(hypot(x-a,z-b)*mesh.rate*2.25)
  for(let i=1;i<=n;i++)if(!this.open(id,x+(a-x)*i/n,z+(b-z)*i/n))return false
  return true
 }
 nearest(id:Floor,x:number,z:number,range=.85):Pair|undefined{
  if(this.open(id,x,z))return [x,z]
  const limit=Math.ceil(range/step)
  let closest:Pair|undefined,dist=range
  for(let j=-limit;j<=limit;j++)for(let i=-limit;i<=limit;i++){
   const d=hypot(i,j)*step
   if(d>dist)continue
   const u=x+i*step,v=z+j*step
   if(this.open(id,u,v)){closest=[u,v];dist=d}
  }
  return closest
 }
 step(id:Floor,x:number,z:number,u:number,v:number):Pair{
  if(this.clear(id,x,z,x+u,z+v))return [x+u,z+v]
  if(abs(u)>=abs(v)*.42&&this.clear(id,x,z,x+u,z))return [x+u,z]
  if(abs(v)>=abs(u)*.42&&this.clear(id,x,z,x,z+v))return [x,z+v]
  // On round walls keep a stone's breadth of sliding room, without
  // sideways drift when walking squarely at a desk.
  for(const c of [.48,-.48]){
   const a=x+.51*u-c*v,b=z+.51*v+c*u
   if(this.clear(id,x,z,a,b))return [a,b]
  }
  return [x,z]
 }
 route(id:Floor,x:number,z:number,X:number,Z:number):Pair[]{
  const dest=this.nearest(id,X,Z,1.16)
  if(!dest)return []
  if(this.clear(id,x,z,...dest))return [dest]
  const start=key(x,z),end=key(...dest)
  if(start===end)return []
  const last=new Int32Array(span*192).fill(-1),q=new Int32Array(last.length)
  let head=0,tail=0
  q[tail++]=start
  last[start]=start
  while(head<tail){
   const id0=q[head++]
   if(id0===end)break
   const [a,b]=xy(id0)
   for(const [dx,dz] of stepDirs){
    const j=id0+dx+dz*span
    if(last[j]!==-1)continue
    const u=a+dx*step,v=b+dz*step
    if(!this.open(id,u,v)||dx&&dz&&(!this.open(id,a,v)||!this.open(id,u,b)))continue
    last[j]=id0;q[tail++]=j
   }
  }
  if(last[end]===-1)return []
  const path:Pair[]=[dest]
  for(let i=last[end];i!==start;i=last[i])path.push(xy(i))
  const out:Pair[]=[]
  for(let i=path.length-1;i>=0;){
   let j=0
   while(j<=i&&!this.clear(id,x,z,...path[j]))j++
   if(j>i)return []
   ;[x,z]=path[j]
   out.push([x,z]);i=j-1
  }
  return out
 }
}

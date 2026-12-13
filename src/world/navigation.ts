import * as T from 'three'
import {underLedge,ledgeFloor,onLedge,fallPortal,nearSeat,signClearance,distance,places,height,walkY,walkBounds,path,localXZ,boxEdge,houseEdge,plans,houses,waterline,crosses,smooth,clamp,pathLights,readingLamp,branch,type Vec,type Pair} from '../geo'
import type {Tree} from './grove'
const {floor,round,abs,min,max,hypot}=Math

/** Footprint tests shared by keyboard steps, touch controls and the click pathfinder. */
export class Footpaths{
 private passage=false
 get hollowOpen(){return this.passage}
 set hollowOpen(value:boolean){
  if(this.passage===value)return
  this.passage=value
  this.grid.fill(0);this.edges.fill(0)
 }
 private opened=false
 get fallsOpen(){return this.opened}
 set fallsOpen(value:boolean){
  if(value===this.opened)return
  this.opened=value
  // Rebuild only on a physical change in the crossing.
  this.grid.fill(0);this.edges.fill(0)
 }
 surface(x:number,z:number){
  if(this.opened&&x< -21&&z> -9&&z<6){
   const [u,v]=underLedge(x,z)
   if(onLedge(u,v,-.18,this.passage))return fallPortal.y+ledgeFloor(v)
  }
  return walkY(x,z)
 }
 private trees=new Map<number,Tree[]>()
 private grid=new Int8Array(216*216)
 private edges=new Int8Array(216*216*9)
 private idx(x:number,z:number){return (floor(x/5)+20)*50+floor(z/5)}
 constructor(wood:Tree[]){
  for(const t of wood)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const k=this.idx(t.x+i*5,t.z+j*5)
   if(!this.trees.has(k))this.trees.set(k,[])
   this.trees.get(k)!.push(t)
  }
 }
 open(x:number,z:number,pad=0){
  if(x< -21&&z> -9&&z<6){
   const [u,v]=underLedge(x,z)
   if(this.opened&&onLedge(u,v,pad,this.passage))return true
   if(boxEdge(u,v,[-3.26,-6.211,2.266,.44])<.25+pad||hypot(u-1.67,v-1.03)<.403+pad)return false
   // Keep the walking camera off the upper stream's sloping shoulders.
   if(v<-.36&&u>1.89&&u<8.85&&v<.54-.614*u+pad)return false
   if(v< -2.55&&u< -2.34&&u> -4.25-pad)return false
  }
  if(x<walkBounds[0]||z<walkBounds[1]||x>walkBounds[2]||z>walkBounds[3])return false
  // Keep the eye outside the four posts, where the lamp brackets rise
  // higher than the rest of the railing.
  if((abs(x)-1.205)**2+(abs(z)-5)**2<(.47+pad)**2)return false
  if(crosses(x,z))return true
  if(waterline(x,z)<.56+pad)return false
  if(abs(z)<5.19+pad&&abs(x)<1.49+pad)return false
  if(abs(z)<1.42+pad&&x>1-pad&&x<3.77+pad)return false
  if(signClearance(x,z)<pad)return false
  for(const [a,b] of pathLights)if((x-a)**2+(z-b)**2<(.45+pad)**2)return false
  if(x<-17&&x>-22){
   if(boxEdge(...nearSeat(x,z),[-1.16,-.48,1.16,.36])<.21+pad)return false
   if(distance(x,z,...readingLamp)<.55+pad||distance(x,z,branch[0],branch[2])<.82+pad)return false
  }
  const ts=this.trees.get(this.idx(x,z))
  if(ts)for(const t of ts)if(distance(x,z,t.x,t.z)<t.r*1.41+.21+pad)return false
  for(const id of houses){
   const [X,Z]=places[id].house
   if(abs(x-X)>11||abs(z-Z)>11)continue
   const [u,v]=localXZ(id,x,z)
   // The shrine has rounded steps and no door swing. Leave room for
   // shoulders round the lantern, following the curve of the paving.
   if(id==='shrine'){
    const [l,b,r,f]=plans.shrine.footprint
    if(hypot(max(l-u,0,u-r),max(b-v,0,v-f))<.61+pad)return false
    // The basin projects beyond the shrine. A rounded apron keeps a
    // straight approach clear of the stone without cutting off the bend
    // towards the tree at the right-hand end of the step.
    if(hypot(max(abs(u)-.92,0),v-.61)<1.07+pad)return false
    continue
   }
   if(houseEdge(id,x,z)<.61+pad)return false
   // A standing viewpoint needs room for the whole door, especially
   // below the overhang of the tree, where the bark swells above the roots.
   if(v>-.16-pad&&v<pad+(id==='tree'?2.28:id==='tea'?1.25:1.94)
     &&abs(u)<pad+(id==='mill'?1.28:2.28))return false
   const obs=plans[id].obstacles
   if(obs){
    if(obs.some(r=>boxEdge(u,v,r)<.24+pad))return false
   }
  }
  return true
 }
 clear(x:number,z:number,X:number,Z:number){
  const n=Math.ceil(hypot(X-x,Z-z)*12)
  for(let i=1;i<=n;i++)if(!this.open(x+(X-x)*i/n,z+(Z-z)*i/n,i===n?0:.037))return false
  return true
 }
 step(x:number,z:number,dx:number,dz:number):Pair{
  if(this.open(x+dx,z+dz))return [x+dx,z+dz]
  // Brush past the inner corner of the plinth on the way across.
  if(abs(x)<1.21&&abs(abs(z)-5)<.57&&abs(dz)>abs(dx)&&x*dx<=0){
   const u=x-Math.sign(x)*min(abs(x),abs(dz)*.78)
   if(this.open(u,z+dz*.44))return [u,z+dz*.44]
   if(this.open(u,z))return [u,z]
  }
  // Avoid skating sideways along a facade on a nearly head-on approach.
  if(abs(dx)>=abs(dz)*.68&&this.open(x+dx,z))return [x+dx,z]
  if(abs(dz)>=abs(dx)*.68&&this.open(x,z+dz))return [x,z+dz]
  return [x,z]
 }
 // A tap on water belongs to the bank in front of us. Keep short bends
 // around trees and onto a crossing, but don't start a long trip around
 // the pond or through the valley to reach a point just across the stream.
 toward(x:number,z:number,X:number,Z:number):Pair[]{
  const d=hypot(X-x,Z-z)
  if(d<.025)return []
  if(this.clear(x,z,X,Z))return [[X,Z]]
  const n=Math.ceil(d*12)
  let near:Pair|undefined,blocked=false,water=false
  for(let i=1;i<=n;i++){
   const a=x+(X-x)*i/n,b=z+(Z-z)*i/n
   if(!crosses(a,b)&&waterline(a,b)<.56){water=true;break}
   if(this.open(a,b,.04)){if(!blocked)near=[a,b]}
   else blocked=true
  }
  const front=near?[near]:[]
  if(!this.open(X,Z))return front
  const limit=water?1.35*d+1.25:1.65*d+2.5
  const path=this.route(x,z,X,Z,limit)
  if(!path.length)return front
  let u=x,v=z,walk=0
  for(const [a,b] of path){walk+=hypot(a-u,b-v);u=a;v=b}
  return walk<=limit?path:front
 }
 // Grid nodes are cached and the result is smoothed with the same collision tests.
 route(x:number,z:number,X:number,Z:number,limit=Infinity):Pair[]{
  const k=.33333333333333,w=216
  const xi=(i:number)=>((i%w)-108)*k,zi=(i:number)=>(floor(i/w)-130)*k
  const score=new Float32Array(w*w).fill(Infinity),prev=new Int32Array(w*w).fill(-1)
  const ok=(i:number)=>{
   if(i<=0||i>=w*w)return false
   if(!this.grid[i])this.grid[i]=this.open(xi(i),zi(i),.045)?1:-1
   return this.grid[i]>0
  }
  const closest=(a:number,b:number,start:boolean)=>{
   const c=round(a/k)+108+(round(b/k)+130)*w
   let best=-1,d=Infinity
   for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
    const q=c+i+j*w,v=distance(a,b,xi(q),zi(q))
    if(v<d&&ok(q)&&(!start||this.clear(a,b,xi(q),zi(q)))){best=q;d=v}
   }
   return best
  }
  if(this.clear(x,z,X,Z))return [[X,Z]]
  const start=closest(x,z,true),end=closest(X,Z,false)
  if(start===-1||end===-1)return []
  const tx=xi(end),tz=zi(end)
  // Binary heap of total estimated cost.
  const queue:number[][]=[]
  const push=(a:number,c:number)=>{
   let i=queue.length
   while(i){const j=(i-1)>>1;if(queue[j][0]<=c)break;queue[i]=queue[j];i=j}
   queue[i]=[c,a]
  }
  const pop=()=>{
   const first=queue[0],tail=queue.pop()!
   if(queue.length){let i=0
    while(i*2+1<queue.length){
     let j=i*2+1
     if(j+1<queue.length&&queue[j+1][0]<queue[j][0])j++
     if(tail[0]<=queue[j][0])break
     queue[i]=queue[j];i=j
    }
    queue[i]=tail
   }
   return first[1]
  }
  score[start]=0;push(start,0)
  const seen=new Uint8Array(w*w)
  // A tap has a travel budget. Ignore candidates whose best possible
  // cost already exceeds that budget even with the full off-path penalty.
  while(queue.length){
   if(queue[0][0]*k>limit*1.47)return []
   const a=pop()
   if(a===end)break
   if(seen[a])continue
   seen[a]=1
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const b=a+i+j*w
    if(seen[b]||!ok(b)||(i&&j&&(!ok(a+i)||!ok(a+j))))continue
    const xx=xi(b),zz=zi(b)
    const edge=a*9+4+i+j*3
    if(!this.edges[edge]){
     const safe=this.clear(xi(a),zi(a),xx,zz)
     this.edges[edge]=this.edges[b*9+4-i-j*3]=safe?1:-1
    }
    if(this.edges[edge]<0)continue
    const s=score[a]+(i*j?1.414:1)*(1+clamp(path(xx,zz),0,.9)*.52)
    if(s>=score[b])continue
    score[b]=s;prev[b]=a;push(b,s+distance(xx,zz,tx,tz)/k)
   }
  }
  if(!Number.isFinite(score[end]))return []
  const pathNodes:Pair[]=[]
  for(let i=end;i!==-1;i=prev[i])pathNodes.unshift([xi(i),zi(i)])
  const out:Pair[]=[]
  for(let i=0;i<pathNodes.length;){
   let j=pathNodes.length-1
   while(j>=i&&!this.clear(x,z,...pathNodes[j]))j--
   if(j<i)return []
   ;[x,z]=pathNodes[j];out.push([x,z]);i=j+1
  }
  return out
 }
 pick(camera:T.PerspectiveCamera,clientX:number,clientY:number){
  const ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2(clientX/innerWidth*2-1,1-clientY/innerHeight*2),camera)
  return this.ground(ray.ray)
 }
 ground(ray:T.Ray,cutoff=42,underPier=false){
  const pt=new T.Vector3()
  const surface=underPier?height:(x:number,z:number)=>this.surface(x,z)
  for(let s=.28;s<cutoff;s+=.09){
   ray.at(s,pt)
   if(pt.y<Math.max(0,surface(pt.x,pt.z)))return [pt.x,pt.z] as Pair
  }
 }
}

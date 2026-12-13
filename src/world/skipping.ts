import * as T from 'three'
import {clamp,pond,random} from '../geo'
import {P,Brush,rgb} from './mesh'
import {surface} from './drift'
import {Skimmer} from './skimmer'
import type {Painter} from './shade'
import type {Brook} from './water'
const {sin,cos}=Math

type Contact={point:T.Vector3;at:number}
const durations=[.366,.421,.318,.23,.149]
const gravity=9.81

/**
 * Solve the flight backwards from the chosen patch of water. Every hop
 * loses forward velocity and airtime. The end of a hop is the beginning
 * of the next one, including the height of the actual passing wave.
 */
export function trajectory(start:T.Vector3,aim:T.Vector3,t:number){
 const horizontal=aim.clone().sub(start).setY(0)
 const distance=horizontal.length()
 const count=clamp(Math.floor((distance+.11)/1.53),1,durations.length)
 const lengths=durations.slice(0,count).map((span,i)=>span*.83**i)
 const normalization=1/lengths.reduce((a,b)=>a+b)
 let at=t,f=0
 const points:Contact[]=[{point:start.clone(),at}]
 for(let i=0;i<count;i++){
  at+=durations[i]
  f+=lengths[i]*normalization
  const point=start.clone().addScaledVector(horizontal,f)
  point.y=.008+surface(point.x,point.z,at)
  points.push({point,at})
 }
 return points
}
export function airborne(p:T.Vector3,a:Contact,b:Contact,t:number){
 const duration=b.at-a.at
 const f=clamp((t-a.at)/duration)
 p.lerpVectors(a.point,b.point,f)
 p.y+=.5*gravity*duration*duration*f*(1-f)
 return p
}
function pebble(p:Painter){
 const b=new Brush()
 b.rock('#595064',0,0,0,.116,.027,.085,[0,.19,0],1)
 b.rock('#998475',.014,.011,.002,.099,.023,.081,[0,.19,0])
 b.limb('#eed5a4',[P(.033,0,-.074),P(.027,.026,-.048),P(.001,.033,.035),P(.009,.001,.079)],[.004,.008,.009,.005],5)
 return b.end(p.ink('HOUSE'),p.scene,'A quartz seam in slate',false)!
}
const r=random(7892)
const jets=Array.from({length:18},(_,i)=>{
 const a=i*2.4+r.range(-.31,.41),s=r.range(.37,1.36)
 return {dx:cos(a)*s,dz:sin(a)*s,vy:r.range(.46,2.36),size:r.range(.007,.017)}
})
export class Skipping{
 private visitor?:Skimmer
 private watching=false
 private stone
 private drops
 private v=new T.Object3D()
 private spray=P()
 private marks
 private path:Contact[]=[]
 private ray=new T.Raycaster()
 private aim=P()
 private start=P()
 private direction=P()
 private hits=0
 private held=false
 private done=-100
 onStrike:(index:number)=>void=()=>{}
 get contacts(){return this.hits}
 get goal(){return this.path.at(-1)?.point}
 get inFlight(){return this.stone.visible}
 constructor(private p:Painter,brook:Brook){
  this.stone=pebble(p)
  this.marks=brook.u.ripples.value
  const mesh=this.drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),p.ink('WET'),jets.length*3)
  for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,rgb('#bce7ed',r.range(.68,1.36)))
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='Pebble spray'
  mesh.frustumCulled=false
  p.scene.add(mesh)
  this.clear()
 }
 watch(on:boolean){
  this.watching=on
  if(on)this.visitor??=new Skimmer(this.p)
  else{this.visitor?.hide();this.clear()}
 }
 clear(){
  this.stone.visible=this.drops.visible=false
  this.path=[]
  this.hits=0
  this.held=false
  this.done=-100
  for(const v of this.marks)v.z=-10
 }
 pick(camera:T.PerspectiveCamera,x:number,y:number,save:boolean){
  this.ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
  const ray=this.ray.ray
  if(ray.direction.y>-.03)return false
  const point=ray.at(-ray.origin.y/ray.direction.y,this.spray)
  if(pond(point.x,point.z)>-.39||point.z>-9.73)return false
  if(save)this.aim.copy(point)
  return true
 }
 throw(t:number,still:boolean,lens?:readonly [number,number]){
  if(this.inFlight||t<this.done&&!still)return 0
  if(lens){
   // Aiming with the keys uses the centre of the seated view. If the
   // visitor is looking up, skim to the last point before the reeds.
   const [yaw,pitch]=lens
   let d=clamp(1.49/Math.tan(-pitch),3.4,9.65)
   do{
    this.aim.set(24.09+d*sin(yaw),0,-8.1-d*cos(yaw))
    d-=.09
   }while(pond(this.aim.x,this.aim.z)>-.45&&d>3.3)
  }
  this.clear()
  this.start.set(24.39,.716,-8.946)
  this.direction.subVectors(this.aim,this.start).setY(0).normalize()
  this.path=trajectory(this.start,this.aim,t)
  this.held=still
  this.stone.visible=!still
  this.done=this.path.at(-1)!.at+.24
  if(!still)this.visitor?.follow(this.goal!,t)
  this.stepStone(t,still)
  return this.path.length-1
 }
 step(t:number,still:boolean,day:number){
  if(this.watching)this.visitor?.step(t,still,day)
  this.stepStone(t,still)
 }
 private stepStone(t:number,still:boolean){
  if(!this.path.length)return
  const end=this.path.length-1
  if(still){
   this.held=true
   for(let i=0;i<end;i++){
    const q=this.path[i+1].point
    this.marks[i].set(q.x,q.z,.23+(end-i)*.081)
   }
   if(!this.hits)this.onStrike(0)
   this.hits=end
   this.stone.visible=this.drops.visible=false
   return
  }
  if(this.held||t>this.done+1.47){this.clear();return}
  let count=0
  for(let i=0;i<end;i++){
   const {point:q,at}=this.path[i+1],age=t-at
   if(age<0)break
   this.marks[i].set(q.x,q.z,age)
   if(this.hits<=i){this.hits=i+1;this.onStrike(i)}
   if(age>.5)continue
   const force=1-.105*i
   for(const jet of jets){
    const y=age*(jet.vy*force-.5*gravity*age)
    if(y<0)continue
    const m=this.v
    m.position.copy(q).addScaledVector(this.direction,.91*age*force)
    m.position.add(this.spray.set(jet.dx*age,y,jet.dz*age))
    m.rotation.set(jet.dz,0,jet.dx)
    const s=jet.size*force
    m.scale.set(s,s*(1.54+age),s)
    m.updateMatrix()
    this.drops.setMatrixAt(count++,m.matrix)
   }
  }
  this.drops.visible=count>0
  this.drops.count=count
  if(count)this.drops.instanceMatrix.needsUpdate=true
  this.stone.visible=this.hits!==end
  if(this.stone.visible){
   const a=this.path[this.hits],b=this.path[this.hits+1]
   airborne(this.stone.position,a,b,t)
   const spin=t-this.path[0].at
   this.stone.rotation.set(.103*sin(spin*17),spin*27,.086*cos(spin*12),'ZXY')
  }
 }
}

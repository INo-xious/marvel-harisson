import * as T from 'three'
import {clamp,random,smooth,TAU} from '../geo'
import {Swimmer} from '../play/swimmers'
import {surface} from './drift'
import {P,rgb} from './mesh'
import type {Painter} from './shade'
import type {Brook} from './water'

// Metres and seconds. The gills travel between two moving points on
// the surface. The lips touch it slightly earlier in each direction.
const g=9.81,flight=.535,speed=2.11,size=.59
const {cos,sin,atan,exp}=Math
const r=random(8143)
const beads=Array.from({length:19},()=>{
 const a=r.next()*TAU,d=r.range(.32,1.07)
 return {x:cos(a)*d,z:sin(a)*d,up:r.range(.77,2.38),size:r.range(.008,.024),delay:r.range(0,.047)}
})
export function dacePath(t:number,launch:number){
 const y0=surface(2.01,1.57,launch),y1=surface(2.01+speed*flight,1.57,launch+flight)
 const v0=(y1-y0)/flight+.5*g*flight
 let x=2.01+speed*t,y=y0+t*(v0-.5*g*t),vx=speed,vy=v0-g*t
 if(t<0||t>flight){
  const sign=t<0?-1:1,dt=t<0?-t:t-flight
  const v=t<0?v0:g*flight-v0
  // The water slows the dive more quickly than the forward stroke.
  const wet=exp(-dt*v/.61),push=exp(-dt*1.82)
  x=2.01+(t<0?0:speed*flight)+sign*speed*(.32*dt+.68*(1-push)/1.82)
  y=(t<0?y0:y1)-.61*(1-wet)
  vx=speed*(.32+.68*push);vy=-sign*v*wet
 }
 return {x,y,z:1.57,pitch:atan(vy/vx),vx,vy}
}
function touch(launch:number,returning:boolean){
 let lo=(returning?flight:0)-.23,hi=lo+.24
 const tip=size*.482
 for(let k=0;k<14;k++){
  const t=(lo+hi)/2,p=dacePath(t,launch)
  const up=p.y+tip*sin(p.pitch)>surface(p.x+tip*cos(p.pitch),p.z,launch+t)
  if(up===returning)lo=t
  else hi=t
 }
 const at=(lo+hi)/2,p=dacePath(at,launch),x=p.x+tip*cos(p.pitch)
 return {at,x,z:p.z,y:surface(x,p.z,launch+at)}
}

export class Rise {
 private group=new T.Group()
 private swimmer?:Swimmer
 private spray?:T.InstancedMesh
 private drop=new T.Object3D()
 private marks:T.Vector3[]
 private launch?:number
 private points:ReturnType<typeof touch>[]=[]
 private struck=0
 private held=false
 private cycle=0
 age=-10
 onStrike:(landing:boolean)=>void=()=>{}
 constructor(private art:Painter,brook:Brook){
  this.marks=brook.u.rises.value
  this.group.name='Below the jetty'
  this.group.visible=false
  art.scene.add(this.group)
 }
 private make(){
  const {art,group}=this
  const swimmer=this.swimmer=new Swimmer(0,{art,group,own:g=>g})
  swimmer.mesh.scale.setScalar(size)
  // Draw beneath the transparent river. Its surface hides the dive and
  // reflects only the part that has come up into the air.
  const material=swimmer.mesh.material as T.ShaderMaterial
  material.transparent=false
  const spray=this.spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),art.ink('WET'),2*beads.length)
  for(let i=0;i<spray.count;i++)spray.setColorAt(i,rgb(i%3?'#d6f7ff':'#fff6c7',.97+.24*sin(i*4.1)))
  spray.frustumCulled=false
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
  spray.name='Silver drops'
  group.add(spray)
 }
 private start(at:number){
  this.launch=at
  this.points=[touch(at,false),touch(at,true)]
  this.struck=0
 }
 step(clock:number,watching:boolean,still:boolean){
  if(!watching){
   if(this.launch!==undefined){
    this.group.visible=false;this.launch=undefined;this.age=-10;this.cycle=0
    for(const m of this.marks)m.z=-1
   }
   return
  }
  if(!this.swimmer)this.make()
  if(this.launch===undefined||this.held!==still)this.start(clock+(still?0:1.77))
  this.held=still
  if(clock-this.launch!>3.3)this.start(this.launch!+[9.85,12.41,8.67][this.cycle++%3])
  const t=this.age=still?.045:clock-this.launch!
  this.group.visible=t>=-1.39&&t<=2.21
  let count=0
  const spray=this.spray!,m=this.drop
  for(const [i,h] of this.points.entries()){
   const age=t-h.at
   this.marks[i].set(h.x,h.z,age)
   if(still||age<0||age>.65)continue
   if(i===this.struck){this.struck++;this.onStrike(i===1)}
   for(const b of beads){
    const dt=age-b.delay,vy=b.up*(i?1:.78),height=dt*(vy-.5*g*dt)
    if(dt<0||height<0)continue
    const dx=b.x+(i?.44:-.29)
    m.position.set(h.x+dt*dx,h.y+height,h.z+dt*b.z)
    m.rotation.set(.28*b.z,0,-.46*dx)
    const s=b.size*(i?1:.76)
    m.scale.set(s,s*(1+.52*Math.abs(vy-g*dt)),s)
    m.updateMatrix()
    spray.setMatrixAt(count++,m.matrix)
   }
  }
  spray.visible=count>0
  spray.count=count
  if(count)spray.instanceMatrix.needsUpdate=true
  if(!this.group.visible)return
  const fish=this.swimmer!,p=dacePath(t,this.launch!)
  const kick=smooth(-.36,-.13,t)*(1-smooth(.084,.26,t))
  const dive=smooth(.33,.58,t)*(1-smooth(.64,1.03,t))
  fish.mesh.position.set(p.x,p.y,p.z)
  fish.mesh.rotation.set((.23+.16*kick)*sin(8*t),0,p.pitch,'YZX')
  fish.bend(11*t+.42*sin(t*6),.58+.69*kick+.76*dive,clamp(p.y*6+.34))
  return {x:p.x,y:p.y,z:p.z,weight:smooth(-1.3,-.39,t)*(1-smooth(.88,1.74,t))}
 }
}

import {clamp,smooth} from '../geo'
import {P} from '../world/mesh'
import {tap} from '../rooms/fittings'
import {at,bath,bite,confine,footing,shore,spring,start,soak} from './path'
import type {PerspectiveCamera,Vector3} from 'three'
import type {Living} from '../living/village'
import type {CavernPaint} from './pigment'

const {atan2,hypot,abs,sin,cos}=Math
const turn=(a:number,b:number)=>atan2(sin(b-a),cos(b-a))
const height=1.554
const firstView=P(-1.7,4.341,-8.61)
const pool=bath.clone().add(P(1.891,.408,-.397))
const fishView=bite.clone().add(P(.21,.321,-.523))
const foot=at(start).p
const home=P(2.6,5.938,19.261)
export class Trail{
 private yaw=atan2(firstView.x-foot.x,foot.z-firstView.z)
 private pitch=-.074
 private guide?:number
 private step=0
 private resting=0
 private rod=0
 private fishing=false
 private standing?:{yaw:number,pitch:number}
 private rise?:{from:number,tilt:number,age:number,duration:number}
 private looking?:Vector3
 private glow=false
 private pan=0
 private time=0
 private facing=0
 private homeTime=0
 private origin=foot.clone()
 private peak=P()
 private last=P()
 private back=false
 private finish=false
 private strides=0
 private still=false
 s=start
 seated=false
 aligned(goal:number){return abs(this.s-goal)<.1&&this.origin.distanceToSquared(footing(at(goal),0,height))<.014}
 get walking(){return this.guide!==undefined}
 get returning(){return this.guide===0}
 get place(){return this.s<start+1.34?'rim':abs(this.s-shore)<2.42?'lake':this.s>spring-2.11?'spring':this.s<shore?'path':'pass'}
 get soaking(){return this.seated&&this.resting===1}
 get atRest(){return this.seated||this.resting>0}
 constructor(private art:CavernPaint,private host:Living,private leave:()=>void){
  this.still=host.still
  this.origin.y+=height
  this.updateCamera()
 }
 private updateCamera(){
  const eye=this.art.camera
  const dip=smooth(0,1,this.resting)
  eye.position.copy(this.origin).lerp(soak,dip)
  // Step over the stone lip before lowering the shoulders into the water.
  eye.position.y+=.31*Math.sin(Math.PI*dip)
  if(this.art.uniforms)this.art.uniforms.bather.value.z=smooth(.37,.864,dip)
  const lean=smooth(0,1,this.rod)
  if(lean){
   eye.position.x+=.391*lean
   eye.position.z-=.127*lean
   eye.position.y-=.268*lean+.042*Math.sin(Math.PI*lean)
  }
  eye.rotation.set(this.pitch-.069*Math.sin(Math.PI*lean),-this.yaw,0,'YXZ')
 }
 resume(camera:PerspectiveCamera){
  this.halt()
  const dir=camera.getWorldDirection(P())
  this.yaw=atan2(dir.x,-dir.z)
  this.pitch=atan2(dir.y,hypot(dir.x,dir.z))
  this.updateCamera()
 }
 follow(to:number){
  this.halt()
  this.seated=false
  this.back=to<this.s
  this.peak.copy(this.origin).sub(at(this.s).p)
  this.peak.y=0
  this.guide=to
  this.homeTime=clamp(this.peak.length()*.46,.06,.762)
  this.time=0
 }
 halt(){
  this.rise=undefined
  this.guide=undefined
  this.pan=0
  this.looking=undefined
 }
 look(x:number,y:number){
  this.halt()
  this.yaw+=x
  this.pitch=clamp(this.pitch-y,-1.37,1.343)
 }
 fish(value:boolean){
  this.halt()
  this.fishing=value
  if(value){
   this.standing={yaw:this.yaw,pitch:this.pitch}
   this.focus(bite.clone().add(P(.14,.096,0)),1.612)
  }else if(this.standing){
   const angle=abs(turn(this.yaw,this.standing.yaw))
   this.rise={from:this.yaw,tilt:this.pitch,age:0,duration:Math.max(.893,1.22*angle,1.35*abs(this.pitch-this.standing.pitch))}
  }
 }
 get ready(){return this.rod>=1&&!this.looking}
 sit(value:boolean){
  this.halt()
  this.seated=value
  this.focus(value?pool:bath,2.531)
  this.host.io.cue(value?'splash':'close')
 }
 focus(point:Vector3,duration=.91){
  this.looking=point
  const eye=this.art.camera.position
  const yaw=atan2(point.x-eye.x,eye.z-point.z)
  const pitch=atan2(point.y-eye.y,hypot(point.x-eye.x,point.z-eye.z))
  this.facing=Math.max(duration,.91+abs(turn(this.yaw,yaw))/1.237,.57+abs(this.pitch-pitch)/.58)
 }
 private aim(p:Vector3,dt:number,k=1){
  const {x,y,z}=this.art.camera.position
  const a=atan2(p.x-x,z-p.z)
  const e=clamp(atan2(p.y-y,hypot(p.x-x,p.z-z)),-1.12,1.18)
  const d=turn(this.yaw,a)
  const w=1-Math.exp(-4.35*k*dt)
  const spin=clamp(d*4.31*k,-1.237,1.237)
  this.pan+=clamp(spin-this.pan,-dt*4.13,dt*4.13)
  this.yaw+=this.still?d:clamp(this.pan*dt,-abs(d),abs(d))
  this.pitch+=this.still?e-this.pitch:clamp((e-this.pitch)*w,-.58*dt,.58*dt)
 }
 private stride(meters:number){
  if(meters<.0001)return
  if(!this.glow){
   this.glow=true
   if(!this.still)this.art.wave(this.origin)
   if(this.host.sound())for(const [i,hz] of [392,587.33,783.99].entries())tap(this.host.audio(),hz,1.61,.014,.19*i)
  }
  if(this.still)return
  this.strides+=meters
  if(this.strides>.894){
   this.strides%=.894
   if(this.host.sound())tap(this.host.audio(),this.step++%2?111:98,.119,.022)
  }
 }
 private arrive(s:number){
  const pan=this.pan
  this.halt()
  this.pan=pan
  if(s<.3){this.finish=true;return}
  if(s===shore)this.focus(fishView,1.3)
  else if(s===spring)this.focus(bath,1.94)
  else if(s===start)this.focus(firstView,1.722)
 }
 private advance(to:number,dt:number){
  const d=abs(to-this.s),sign=this.back?-1:1
  if(to===0&&d<4.31&&!this.still){
   const target=atan2(home.x-this.origin.x,this.origin.z-home.z)
   // If the exit is just behind the visitor, finish facing it before
   // walking into the narrow throat. A short walk cannot absorb a U-turn.
   if(abs(turn(this.yaw,target))>.461){
    this.aim(home,dt)
    return
   }
  }
  this.time+=dt
  const remain=this.still?0:Math.max(0,d-Math.min(3.61,.42+Math.sqrt(d)*2.49)*smooth(0,.81,this.time)*dt)
  this.s=remain<.009?to:to-sign*remain
  const p=at(this.s).p
  const center=this.still?1:smooth(0,this.homeTime,this.time)
  this.origin.copy(p).addScaledVector(this.peak,1-center)
  this.origin.y+=height
  this.updateCamera()
  if(this.s===to){if(center===1)this.arrive(to);return}
  const look=footing(at(this.s+sign*4.86),0,1.261)
  if(to===shore)look.lerp(fishView,1-smooth(0,6.391,remain))
  if(to===spring)look.lerp(bath,1-smooth(0,6.472,remain))
  if(to===0)look.lerp(home,1-smooth(0,4.213,remain))
  this.aim(look,dt,.742)
 }
 walk(dt:number,side:number,forward:number,rotate:number,running:boolean){
  this.still=this.host.still
  if(!dt||this.finish)return
  this.last.copy(this.origin)
  this.rod=this.still?Number(this.fishing):clamp(this.rod+(this.fishing?dt/1.142:-dt/.893))
  if(this.standing&&this.rise){
   const r=this.rise
   r.age+=dt
   const f=this.still?1:smooth(0,r.duration,r.age)
   this.yaw=r.from+f*turn(r.from,this.standing.yaw)
   this.pitch=r.tilt+f*(this.standing.pitch-r.tilt)
   if(f>=1){this.rise=undefined;this.standing=undefined}
  }
  if(rotate!==0)this.look(rotate*dt*1.81,0)
  const goal=this.seated?1:0
  this.resting=this.still?goal:clamp(this.resting+(this.seated?1:-1)*dt*.524)
  if((side||forward)&&!this.atRest){
   this.halt()
   const q=(running?4.511:2.784)*dt/Math.max(1,hypot(side,forward))
   const pos=confine(this.origin.x+(forward*sin(this.yaw)+side*cos(this.yaw))*q,
     this.origin.z+(-forward*cos(this.yaw)+side*sin(this.yaw))*q)
   this.s=pos.s
   this.origin.copy(pos.p)
   this.origin.y+=height
   if(pos.s<.316)this.finish=true
   }else if(this.guide!==undefined&&!this.atRest)this.advance(this.guide,dt)
  const moved=this.origin.distanceTo(this.last)
  this.stride(moved)
  this.updateCamera()
  if(this.looking){
   this.aim(this.looking,dt,1.24)
   this.updateCamera()
   this.facing-=dt
   if(this.still||this.facing<=0)this.looking=undefined
  }
  if(this.finish)this.leave()
 }
}

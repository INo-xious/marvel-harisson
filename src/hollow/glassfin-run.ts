import {Quaternion,Vector3} from 'three'
import {clamp,smooth} from '../geo'
import {P} from '../world/mesh'
import {bite} from './path'

const {sin,cos,atan2}=Math
const up=P(0,1,0)

// Each row is a separate slow current: centre, breadth, depth, speed and
// initial bearing. The local clock keeps running when the rod is put away.
const currents=[
 [.24,.31,1.21,1.16,.312,.383,2.531],
 [1.86,-.418,1.47,1.668,.644,.343,.61],
 [.623,1.658,1.46,.92,.42,-.417,4.731],
 [.762,-1.562,1.516,1.284,.521,-.352,1.23],
 [2.339,1.791,1.848,1.539,.841,.372,3.841],
 [.173,-.791,.967,1.216,.847,.411,3.341],
 [3.62,-1.486,1.615,1.852,.539,-.421,2.753]
] as const

export class GlassfinRun{
 static readonly count=currents.length
 private axis=P()
 private bearing=new Quaternion()
 private offset=P()
 private recovery=0
 private risen=1
 private returning=new Quaternion()
 private from=P()
 private picked=false
 private forward=P()
 private bend=P()
 private strike=0
 private last=0
 readonly position=P()
 readonly attitude=new Quaternion()
 readonly size:number
 get opacity(){return this.risen}
 constructor(private index:number){
  this.size=index===0?.642:.542+.077*sin(2.141*index)
  this.cruise(0,0)
 }
 // A broken line and a release both lead back into the stream where the
 // fish is now, even if the visitor has immediately cast a second time.
 leave(offered:boolean,still:boolean){
  if(!this.picked)return
  this.picked=false
  this.recovery=offered||still?0:1
  this.risen=offered&&!still?0:1
  this.returning.copy(this.attitude)
  this.from.copy(this.position)
  this.forward.set(1,0,0).applyQuaternion(this.attitude)
 }
 take(where:Vector3){
  this.picked=true
  this.recovery=0
  this.from.copy(this.position)
  this.forward.set(1,0,0).applyQuaternion(this.attitude)
  const dir=this.axis.subVectors(where,this.position)
  const extent=clamp(dir.length()*.53,.269,.891)
  this.bend.copy(this.from).addScaledVector(this.forward,extent)
  this.bend.y=Math.min(-.22,this.position.y)
  // Give even a bait drop behind the tail a turn radius. A collinear
  // curve would send the swimmer back through itself.
  if(dir.dot(this.forward)<0){
   const turn=dir.z*this.forward.x-dir.x*this.forward.z<0?-1:1
   this.bend.x-=.47*this.forward.z*turn
   this.bend.z+=.47*this.forward.x*turn
  }
  this.strike=atan2(this.bend.z-where.z,where.x-this.bend.x)
 }
 approach(goal:Vector3,fraction:number,dt:number,still:boolean,fighting:boolean,t:number){
  const f=clamp(fraction)
  // Swim into the hook along a bowed course, carrying the old heading
  // through the turn. The last half-body length places the mouth on it.
  const a=this.strike
  const yaw=fighting?atan2(still?0:-.617*cos(t*4.68),-1):a
  const end=this.offset.set(cos(a),0,-sin(a)).multiplyScalar(-.465*this.size).add(goal)
  const dir=this.axis.subVectors(this.bend,this.from).multiplyScalar(1-f)
  dir.x+=f*(end.x-this.bend.x);dir.z+=f*(end.z-this.bend.z)
  const path=atan2(-dir.z,dir.x)
  const face=path+atan2(sin(yaw-path),cos(yaw-path))*smooth(.5,.914,f)
  this.attitude.slerp(this.bearing.setFromAxisAngle(up,face),still?1:-Math.expm1(-dt*(fighting?7:5)))
  // The mouth, rather than the body centre, stays on the hook as the
  // fish flexes back and forth. Use the actual orientation after damping.
  end.set(-.465*this.size,0,0).applyQuaternion(this.attitude).add(goal)
  this.position.copy(this.from).multiplyScalar((1-f)**2).addScaledVector(this.bend,2*f*(1-f)).addScaledVector(end,f*f)
 }
 cruise(t:number,dt:number){
  const [x,z,w,h,depth,speed,phase]=currents[this.index]
  const a=t*speed+phase,drift=.15*sin(a*1.77+phase)
  this.position.set(bite.x+x+w*cos(a),-depth+.107*sin(a*1.49+phase),bite.z+z+h*sin(a)+drift)
  this.attitude.setFromAxisAngle(up,atan2(-speed*(h*cos(a)+.2655*cos(a*1.77+phase)),-speed*w*sin(a)))
  if(this.recovery){
   this.recovery=Math.max(0,this.recovery-dt*.414)
   const q=1-this.recovery,e=smooth(.01,1,q)
   this.position.lerp(this.from,1-e).addScaledVector(this.forward,q*(1-e)*1.35)
   this.position.y-=.23*sin(q*Math.PI)
   this.attitude.slerp(this.returning,1-smooth(.04,.61,q))
  }
  this.risen=Math.min(1,this.risen+dt*.287)
  this.position.y-=(1-this.risen)*1.42
  this.last=t
 }
 visibility(goggles:number){
  const deep=smooth(.18,1.046,-this.position.y)
  const glint=(.5+.5*cos(this.last*1.647+2.18*this.index))**5
  const shimmer=(1-.403*deep)*(.203+.161*glint)
  return (shimmer+(1-shimmer)*goggles)*smooth(.09,.79,this.risen)
 }
}

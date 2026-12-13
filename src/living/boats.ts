import * as T from 'three'
import {clamp,pond,shore,stream,type Vec,type Pair} from '../geo'
import {Brush,P} from '../world/mesh'
import {surface} from '../world/drift'
import type {Travel} from '../world/travel'
import type {Lens} from '../world/valley'
import type {Living} from './village'
import {Skiff,paperBird} from './skiff'

const {cos,sin,abs,hypot,atan2,min,max,PI}=Math
const diff=(r:number)=>atan2(sin(r),cos(r))
const level=new T.Plane(P(0,1,0),0)
const craneAt:Pair=[23.64,-15.75]
type Boat=NonNullable<Travel['boat']>
/** Shoreline constraints include the entire bow when turning in place.
 * The eastern reach is bounded by the jetty posts and the stepping stones. */
export function afloat(kind:Boat,x:number,z:number){
 return kind==='skiff'?pond(x,z)<-1.23:x>=4.58&&x<=17.47&&shore(x,z)<-.9
}
export class Boats {
 private skiff?:Skiff
 private crane=new T.Group()
 private anchorage?:{mode:Travel['mode'];view:Lens}
 private boat?:T.Group
 private heading=0
 private sight=0
 private tilt=0
 private speed=0
 private spin=0
 private boost=0
 private steering?:number
 private course?:Pair
 private found=0
 private warn=false
 private ray=new T.Raycaster()
 private aim=P()
 private get t(){return this.host.t}
 constructor(private host:Living){
  host.prop({id:'board-skiff',floor:'outside',label:'Row the boat',center:[25.43,.35,-11.49],size:[3.92,1.29,3.92],
   surface:ray=>this.skiff?.hit(this.ray,ray)??Infinity,
   pin:[25.43,1.04,-11.49],reach:7,enabled:()=>!this.t.rest,act:()=>this.board('skiff')})
 }
 private harbour(){
  const {world}=this.host
  this.skiff=new Skiff(world)
  if(!this.host.has('paper-crane')){
   const b=new Brush()
   paperBird(b)
   b.end(world.art.ink('PLAIN'),this.crane,'A folded note',false)
   this.crane.position.set(craneAt[0],0,craneAt[1])
   this.crane.rotation.y=-.68
   this.crane.scale.setScalar(1.18)
   world.scene.add(this.crane)
  }
 }
 tick(dt:number){
  const t=this.t,w=t.world
  if(!this.skiff&&w.camera.position.x>4)this.harbour()
  if(!this.skiff)return
  const show=!t.room&&w.camera.position.x>1&&w.camera.position.z<7
  this.skiff.boat.visible=show
  const stamp=w.time+(t.reduced?0:dt),aboard=t.boat==='skiff'
  if(show)this.skiff.pose(stamp,dt,t.reduced,aboard?this.speed:0,aboard?this.spin:0)
  if(!this.crane.parent)return
  if(this.found){
   this.found+=dt
   this.crane.position.y=.45*Math.sin(this.found*3.91)+.62*this.found
   this.crane.rotation.y+=dt*3.6
   this.crane.scale.setScalar(1.18*clamp(1.8-2.16*this.found))
   if(this.found>.84||!aboard)this.crane.removeFromParent()
  }else{
   this.crane.visible=show
   const [x,z]=craneAt
   this.crane.position.y=surface(x,z,stamp)
   this.crane.rotation.z=.067*sin(2*stamp)
   if(aboard&&hypot(this.skiff.boat.position.x-x,this.skiff.boat.position.z-z)<1.42){
    this.host.collect('paper-crane','Folded crane','Inside one wing a pencilled arrow points upstream. Look behind the falling water, past the bench on Riverside Walk.')
    this.found=.001
   }
   if(this.host.has('paper-crane')&&(!this.found||t.reduced))this.crane.removeFromParent()
  }
 }
 board(kind:Boat){
  const t=this.t,w=t.world
  if(t.boat||t.room||t.rest||t.busy||t.active||t.motion?.stop)return
  if(kind==='sail'&&!w.sail.painted)return
  t.reset()
  t.motion=undefined
  this.host.io.release()
  this.anchorage={mode:t.mode,view:t.current}
  t.boat=kind;t.mode='walk';t.world.art.uniforms.atHelm.value=1
  const sail=kind==='sail'
  if(sail){
   this.boat=w.sail.boat;w.sail.helm=true
   const p=this.boat.position
   if(!afloat('sail',p.x,p.z))p.set(5.98,0,stream(5.98)+.35)
   this.heading=PI*.5
  }else{
   if(!this.skiff)this.harbour()
   this.boat=this.skiff!.boat
   this.heading=PI*.5-this.boat.rotation.y
  }
  this.course=undefined;this.steering=undefined
  this.sight=this.heading;this.tilt=0
  this.boost=0;this.speed=0;this.spin=0;this.warn=false
  this.steer(0)
  w.pose(t.current)
  this.host.io.cue('water')
  this.host.redraw()
  t.stateChanged=true
  document.getElementById('landscape')?.focus({preventScroll:true})
 }
 land(){
  const t=this.t
  if(!this.anchorage||!t.boat)return
  if(t.boat==='sail')t.world.sail.helm=false
  else this.skiff?.moor()
  t.boat=undefined;t.world.art.uniforms.atHelm.value=0;t.reset()
  this.host.io.release()
  t.current=this.anchorage.view;t.mode=this.anchorage.mode
  t.world.pose(t.current)
  this.anchorage=undefined;this.boat=undefined
  this.host.redraw()
  t.stateChanged=true
  document.getElementById('landscape')?.focus({preventScroll:true})
 }
 paddle(){
  this.course=undefined
  this.steering=undefined
  this.boost=1.12
  this.host.io.cue('water')
 }
 about(){
  this.boost=0
  this.course=undefined
  this.steering=this.heading+PI
  if(this.t.reduced)this.heading=this.sight=this.steering
 }
 tap(x:number,y:number){
  if(!this.boat||!this.t.boat)return
  const w=this.t.world,p=this.boat.position
  this.ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),w.camera)
  if(!this.ray.ray.intersectPlane(level,this.aim))return
  const target=this.aim
  const dx=target.x-p.x,dz=target.z-p.z
  const dist=hypot(dx,dz)
  if(dist<.2){this.paddle();return}
  // Follow this ray to the last safe point, even on a tap right at
  // the edge of the water. Never cut a corner on the winding reach.
  let u=0
  const steps=Math.ceil(min(18,dist)/.108)
  const step=min(18,dist)/steps/dist
  for(let i=1;i<=steps;i++){
   if(!afloat(this.t.boat,p.x+dx*i*step,p.z+dz*i*step))break
   u=i*step
  }
  this.course=[p.x+dx*u,p.z+dz*u]
  this.steering=u?undefined:atan2(dx,-dz)
  if(u===0)this.course=undefined
  this.boost=0
 }
 turn(dx:number,dy:number){
  if(!this.boat)return
  this.sight+=dx;this.heading+=dx
  this.tilt=clamp(this.tilt+dy,-.56,.57)
  this.course=undefined;this.steering=undefined
  this.steer(0)
  this.t.world.pose(this.t.current)
 }
 steer(dt:number){
  const t=this.t,boat=this.boat
  if(!t.boat||!boat||!this.anchorage)return
  const sail=t.boat==='sail',key=(code:string)=>+t.keys.has(code)
  const p=boat.position
  const side=clamp(key('KeyD')+key('ArrowRight')-key('KeyA')-key('ArrowLeft')+t.thumb[0],-1,1)
  let power=clamp(key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-t.thumb[1],-1,1)
  if(power||side){this.course=undefined;this.steering=undefined;this.boost=0}
  if(this.boost>0){power=1;this.boost-=dt}
  this.tilt=clamp(this.tilt+(key('KeyE')-key('KeyQ'))*.75*dt,-.56,.57)
  if(this.course){
   const dx=this.course[0]-p.x,dz=this.course[1]-p.z
   const d=hypot(dx,dz)
   if(d<.14){this.course=undefined;this.steering=undefined}
   else{
    this.steering=atan2(dx,-dz)
    power=clamp(d*.94)*clamp((1.099-abs(diff(this.steering-this.heading)))*2.1)
   }
  }
  const automatic=this.steering!==undefined
  let turn=side*1.76
  if(automatic){
   const delta=diff(this.steering!-this.heading)
   turn=clamp(4.5*delta,-1.51,1.51)
   if(abs(delta)<.012&&!this.course)this.steering=undefined
  }
  this.spin+=(turn-this.spin)*(1-Math.exp(-dt*(automatic?11:14)))
  this.heading+=this.spin*dt
  this.speed+=(power*(sail?1.94:1.52)-this.speed)*(1-Math.exp(-dt*(power?3.4:5.4)))
  const x=p.x+sin(this.heading)*this.speed*dt,z=p.z-cos(this.heading)*this.speed*dt
  if(afloat(t.boat,x,z)){
   p.set(x,0,z)
   if(abs(this.speed)>.34)this.warn=false
  }else{
   if(afloat(t.boat,x,p.z))p.x=x
   else if(afloat(t.boat,p.x,z))p.z=z
   this.speed*=.55;this.boost=0
   if(this.course){this.course=undefined;this.steering=undefined}
   if(!this.warn&&power){
    this.warn=true
    this.host.notify(sail&&p.x>17.2?'Stepping stones ahead. Turn back towards the bridge.':'Shallow water. Turn or back away from the bank.')
   }
  }
  // No banking or wave-following in the camera. The oars and keel
  // follow the surface independently while the horizon stays level.
  boat.rotation.y=PI*.5-this.heading
  this.sight+=diff(this.heading-this.sight)*(t.reduced?1:1-Math.exp(-dt*7.83))
  const portrait=innerWidth/innerHeight<.82
  const size=sail?.76:1.09
  const reach=size*(portrait?3.97:3.18)
  const pitch=(sail?.49:.614)-this.tilt*.53
  const y=reach*sin(pitch)+.35+(portrait?.26:0)
  const arm=reach*cos(pitch)
  const dx=sin(this.sight),dz=-cos(this.sight)
  const eye:Vec=[p.x-dx*arm,y,p.z-dz*arm]
  const lead=sail?.55:.54
  const target:Vec=[p.x+dx*lead,sail?.57:.36,p.z+dz*lead]
  t.current={eye,target,day:this.anchorage.view.day,mist:0,fov:portrait?75:59}
 }
}

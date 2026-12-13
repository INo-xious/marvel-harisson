import * as T from 'three'
import {clamp,mix,smooth,pond,shore,type Vec,type Pair} from '../geo'
import {Brush,P} from '../world/mesh'
import {surface} from '../world/drift'
import type {Travel} from '../world/travel'
import type {Lens} from '../world/valley'
import type {Living} from './village'
import {btn} from '../ui/destinations'
import {RiverPost} from './river-post'
import {Skiff,paperBird} from './skiff'

const {cos,sin,abs,hypot,atan2,min,max,PI}=Math
const diff=(r:number)=>atan2(sin(r),cos(r))
const level=new T.Plane(P(0,1,0),0)
const craneAt:Pair=[23.64,-15.75]
type Boat=NonNullable<Travel['boat']>
// The bridge runs north-south. Its central span is open. Only the two
// round jetty piles at x=3.4 and the braces near either bank meet water.
export function obstruction(x:number,z:number){
 if(x>18.219||x< -21.662)return 'end'
 if((x-3.4)**2+(abs(z)-1.11)**2<.355**2||
  abs(abs(x)-1.14)<.31&&abs(z)>2.781)return 'wood'
 if(shore(x,z)>-.204)return 'bank'
}
export function afloat(kind:Boat,x:number,z:number){
 return kind==='skiff'?pond(x,z)<-1.23:!obstruction(x,z)
}
export class Boats {
 private post?:RiverPost
 private pilot?:Pair[]
 private wreck=0
 private clearPilot(){
  if(!this.pilot)return
  this.pilot=undefined
  this.host.redraw()
 }
 sailRoute(){
  const b=this.boat
  if(!b||this.t.boat!=='sail'||this.wreck||!this.post)return
  this.course=undefined;this.steering=undefined;this.boost=0
  if(this.pilot)this.clearPilot()
  else{
   this.pilot=this.post.route(b.position.x,b.position.z)
   this.course=this.pilot.shift()
   this.host.io.cue('water')
   this.host.redraw()
  }
 }
 panel():[string,string,string?]{
  if(this.wreck)return ['Taking on water','','Your painting is safe.']
  if(this.t.boat==='sail'&&this.post)return this.post.panel(!!this.pilot)
  return ['Hidden Lake',btn('paddle','Row')+btn('boat-turn','Turn around'),matchMedia('(pointer:coarse)').matches?'Tap the water to steer.':'W A S D to steer, or click the water.']
 }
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
    this.host.collect('paper-crane','Folded crane','There’s a wheel sketched on the wing. Follow the bank upstream from the bench on Riverside Walk.')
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
   this.boat=w.sail.boat
   const p=this.boat.position
   if(w.sail.sunk||!afloat('sail',p.x,p.z))w.sail.launch()
   w.sail.helm=true
   this.wreck=0;this.pilot=undefined
   this.post??=new RiverPost(this.host)
   this.post.begin()
   const [x,z]=this.post.route(p.x,p.z)[0]
   this.heading=atan2(x-p.x,p.z-z)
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
  const wrecked=!!this.wreck
  if(t.boat==='sail'){
   if(wrecked)t.world.sail.wreck(1)
   t.world.sail.helm=false
   this.wreck=0;this.post?.close();this.pilot=undefined
  }else this.skiff?.moor()
  t.boat=undefined;t.world.art.uniforms.atHelm.value=0;t.reset()
  this.host.io.release()
  t.current=this.anchorage.view;t.mode=this.anchorage.mode
  t.world.pose(t.current)
  this.anchorage=undefined;this.boat=undefined
  if(wrecked){t.fadeIn();this.host.notify('The boat sank. Relaunch it at Lantern Bridge.')}
  this.host.redraw()
  t.stateChanged=true
  document.getElementById('landscape')?.focus({preventScroll:true})
 }
 paddle(){
  if(this.wreck)return
  this.clearPilot()
  this.course=undefined
  this.steering=undefined
  this.boost=1.12
  this.host.io.cue('water')
 }
 about(){
  if(this.wreck)return
  this.clearPilot()
  this.boost=0
  this.course=undefined
  this.steering=this.heading+PI
  if(this.t.reduced)this.heading=this.sight=this.steering
 }
 tap(x:number,y:number){
  if(!this.boat||!this.t.boat||this.wreck)return
  const w=this.t.world,p=this.boat.position
  this.ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),w.camera)
  if(!this.ray.ray.intersectPlane(level,this.aim))return
  const target=this.aim
  this.clearPilot()
  if(this.t.boat==='sail'&&this.post?.hit(target)&&this.post.stage!=='delivered'){
   this.sailRoute()
   return
  }
  const dx=target.x-p.x,dz=target.z-p.z
  const dist=hypot(dx,dz)
  if(dist<.2){this.paddle();return}
  // The skiff stops in the shallows. The painted boat sails all the way
  // to the point you indicated, including an impact with the bank.
  const reach=min(18,dist)
  let u=reach/dist
  if(this.t.boat==='skiff'){
   const steps=Math.ceil(reach/.108),step=u/steps
   u=0
   for(let i=1;i<=steps;i++){
    if(!afloat('skiff',p.x+dx*i*step,p.z+dz*i*step))break
    u=i*step
   }
  }
  this.course=[p.x+dx*u,p.z+dz*u]
  this.steering=u?undefined:atan2(dx,-dz)
  if(u===0)this.course=undefined
  this.boost=0
 }
 turn(dx:number,dy:number){
  if(!this.boat||this.wreck)return
  this.clearPilot()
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
  if(this.wreck){
   this.wreck+=dt
   const f=t.reduced?1:clamp(this.wreck/1.935)
   t.world.sail.wreck(f)
   if(f>=1){
    this.land()
    return
   }
   this.lens()
   return
  }
  const side=clamp(key('KeyD')+key('ArrowRight')-key('KeyA')-key('ArrowLeft')+t.thumb[0],-1,1)
  let power=clamp(key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-t.thumb[1],-1,1)
  if(power||side){this.clearPilot();this.course=undefined;this.steering=undefined;this.boost=0}
  if(this.boost>0){power=1;this.boost-=dt}
  this.tilt=clamp(this.tilt+(key('KeyE')-key('KeyQ'))*.75*dt,-.56,.57)
  if(this.course){
   const dx=this.course[0]-p.x,dz=this.course[1]-p.z
   const d=hypot(dx,dz)
   if(d<(this.pilot?.486:.14)){
    this.course=this.pilot?.shift();this.steering=undefined
    if(!this.course)this.clearPilot()
   }
   else{
    this.steering=atan2(dx,-dz)
    power=(this.pilot?.length?1:clamp(d*.94))*clamp((1.099-abs(diff(this.steering-this.heading)))*2.1)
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
  this.speed+=(power*(sail?2.528:1.52)-this.speed)*(1-Math.exp(-dt*(power?3.4:5.4)))
  const x=p.x+sin(this.heading)*this.speed*dt,z=p.z-cos(this.heading)*this.speed*dt
  const rx=.495*sin(this.heading),rz=-.495*cos(this.heading)
  const hit=sail&&(obstruction(x,z)||obstruction(x+rx,z+rz)||obstruction(x-rx,z-rz))
  if(hit==='bank'){
   // Keep the boat at the last wet point. The camera stays on the
   // fractured hull until the last piece and pennant have disappeared.
   this.speed=this.spin=this.boost=0
   this.course=this.pilot=this.steering=undefined
   this.wreck=.001
   this.post?.close()
   t.world.brook.u.impact.value.set(p.x,p.z,t.world.time)
   t.world.sail.wreck(this.wreck)
   this.host.io.cue('water')
   this.host.io.release()
   this.host.redraw()
   return
  }
  if(!hit&&afloat(t.boat,x,z)){
   p.set(x,0,z)
   if(abs(this.speed)>.34)this.warn=false
  }else{
   if(!sail){
    if(afloat(t.boat,x,p.z))p.x=x
    else if(afloat(t.boat,p.x,z))p.z=z
   }
   if(hit==='wood'&&abs(x-3.4)<.914){
    // Let the hull turn free after the side has brushed a jetty pile.
    const dz=p.z-Math.sign(p.z)*1.11,dx=p.x-3.4
    const d=hypot(dx,dz)||.001
    p.x+=dx/d*dt*.54;p.z+=dz/d*dt*.54
   }
   this.clearPilot()
   this.speed*=.55;this.boost=0
   if(this.course){this.course=undefined;this.steering=undefined}
   if(!this.warn&&power){
    this.warn=true
    this.host.notify(hit==='wood'?'A timber post. Back up and steer between the buoys.':hit==='end'?
     p.x>0?'Stepping stones ahead. Turn back towards the bridge.':'The water is too shallow by the falls.':'Shallow water. Turn or back away from the bank.')
   }
  }
  // No banking or wave-following in the camera. The oars and keel
  // follow the surface independently while the horizon stays level.
  boat.rotation.y=PI*.5-this.heading
  this.sight+=diff(this.heading-this.sight)*(t.reduced?1:1-Math.exp(-dt*7.83))
  if(sail&&this.post?.tick()){
   this.course=this.steering=undefined
   this.clearPilot()
   this.speed=this.boost=this.spin=0
  }
  this.lens()
 }
 private lens(){
  const t=this.t,boat=this.boat!
  const sail=t.boat==='sail',p=boat.position
  const portrait=innerWidth/innerHeight<.82
  const size=sail?.76:1.09
  const reach=size*(portrait?3.97:3.18)
  const pitch=(sail?.49:.614)-this.tilt*.53
  let y=reach*sin(pitch)+.35+(portrait?.26:0)
  let arm=reach*cos(pitch)
  const dx=sin(this.sight),dz=-cos(this.sight)
  let low=0
  if(sail){
   // Lower both ends of the sight line before the eye, mast or bow
   // can reach the beams. Keep it low until the camera itself is clear.
   const back=p.x-dx*arm
   low=smooth(-3.762,-1.711,max(p.x,back))*(1-smooth(3.816,5.962,min(p.x,back)))
   const sink=smooth(0,1.816,this.wreck)
   y=mix(y+.327*sink,.722,low)
   arm=mix(arm,portrait?2.139:1.742,low)
   // Stop the lens short of piles and rocks behind a reversing helm.
   for(let d=.774;d<arm;d+=.083){
    const x=p.x-dx*d,z=p.z-dz*d
    if((x-3.4)**2+(abs(z)-1.11)**2<.306**2||shore(x,z)>.265){
     arm=d
     break
    }
   }
  }
  const eye:Vec=[p.x-dx*arm,y,p.z-dz*arm]
  const lead=sail?.55:.54
  const target:Vec=[p.x+dx*lead,sail?mix(.536-.467*smooth(.108,1.243,this.wreck),.279,low):.36,p.z+dz*lead]
  t.current={eye,target,day:this.anchorage!.view.day,mist:0,fov:(portrait?75:59)+low*4}
 }
}

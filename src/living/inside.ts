import {clamp,distance,localXZ,places,toWorld,type House,type Vec,type Pair} from '../geo'
import {angles,localLens,point,spin,type Side} from '../world/lenses'
import type {Travel} from '../world/travel'
import type {Lens} from '../world/valley'
import type {Pose,Upper} from './contracts'
import {Footing} from './footing'
import {ladderRide,spiralStair} from './climb'

/** A room keeps the outdoor walk and tour bookmarks. Positions inside are in
 * local floor coordinates so a rotated building uses exactly the same controls. */
export class Indoors{
 readonly ground=new Footing()
 upper?:Upper
 moved=false
 private paused?:{pose:Lens;side:Side;moved:boolean;free:boolean}
 private walkingOut=false
 constructor(private t:Travel){}
 get level(){return this.upper??this.t.room}
 get plan(){return this.upper?this.ground.floors.get(this.upper):undefined}
 resetPath(){this.walkingOut=false}
 reset(){
  this.upper=undefined;this.paused=undefined;this.walkingOut=this.moved=false
 }
 layer(ground:boolean){
  const level=ground?undefined:this.upper
  for(const [key,part] of this.ground.floors)part.group.visible=level===key
  return level
 }
 pose(p:Pose){
  const y=this.plan?.height??0
  const offset=(v:Vec)=>[v[0],v[1]+y,v[2]]
  return localLens(this.t.room!,offset(p.eye),offset(p.target),p.fov??(innerWidth<600?73:62),this.t.light)
 }
 change(level:Upper|'down'){
  const t=this.t
  if(!t.room||t.active||t.crossing||t.busy)return false
  const up=level!=='down'
  const plan=up?this.ground.floors.get(level):this.plan
  if(!plan||plan.house!==t.room||(up?!!this.upper:!this.paused))return false
  const start={pose:t.current,side:t.side,moved:this.moved,free:!t.roomView}
  const change=()=>{
   const motion=t.motion
   if(level==='down'){
    const back=this.paused!
    this.reset()
    this.moved=back.moved
    t.setRoomPose(back.pose,back.side,back.free)
   }else{
    this.paused=start
    this.upper=level;this.moved=true
    t.setRoomPose(this.pose(plan.spawn),'middle',true)
   }
   // setRoomPose also restores visible meshes and the room controls.
   // Keep the climb in charge of the lens until both feet have landed.
   if(motion?.passage)t.motion=motion
   return t.current
  }
  if(t.reduced)change()
  else if(plan.house==='tree')spiralStair(t,up,change)
  else ladderRide(t,plan,up,change)
  return true
 }
 private location(){
  const t=this.t,[x,,z]=t.current.eye
  const p=localXZ(t.room!,x,z)
  return this.ground.nearest(this.level!,...p)??p
 }
 private put(p:Pair,yaw:number,pitch:number,dt:number){
  const t=this.t,id=t.room!,level=this.level!
  const current=t.current
  const y=this.ground.height(level,...p)+(this.plan?.eyeHeight??1.53)
  const eye=toWorld(id,[p[0],y,p[1]])
  eye[1]=current.eye[1]+clamp((eye[1]-current.eye[1])*(1-Math.exp(-10*dt)),-dt*1.12,dt*1.12)
  const fov=innerWidth<575?74:64
  t.current={eye,target:point(eye,yaw,clamp(pitch,-1.19,1.15)),day:current.day,mist:0,
   fov:current.fov+clamp(fov-current.fov,-dt*19,dt*19)}
  this.moved=true
  t.ownLook()
 }
 look(side:Side):Lens{
  const t=this.t,here=t.current,id=t.room!
  const [a,b]=angles(here)
  const offset=side==='left'?-1:side==='right'?1:0
  const aim=this.plan?this.pose(this.plan.exit).target:toWorld(id,[0,1.28,.12])
  const desired=side==='exit'?angles({...here,target:aim})[0]:a+offset*1.13
  return {...here,target:point(here.eye,desired,side==='exit'?-.093:clamp(b,-.38,.21))}
 }
 get facingExit(){
  if(this.upper)return false
  const t=this.t
  const [yaw,pitch]=angles(t.current)
  if(pitch>.63)return false
  if(!this.moved)return -Math.cos(yaw+places[t.room!].house[3])>.64
  const aim=angles({...t.current,target:toWorld(t.room!,[0,1.19,.05])})[0]
  return Math.cos(yaw-aim)>.8
 }
 get directStep(){
  if(!this.t.facingDoor)return false
  if(!this.moved)return true
  const [x,z]=this.location()
  return Math.abs(x)<.42&&z>-.95
 }
 /** First walk around the furniture. The last segment passes through the
  * opening centred, so an oblique approach cannot clip a door jamb. */
 prepareExit(){
  const t=this.t
  if(!this.moved||t.reduced)return false
  const p=this.location()
  if(Math.abs(p[0])<.42&&p[1]>-1.61)return false
  const path=this.ground.route(t.room!,...p,0,-.53)
  if(!path.length)return false
  t.reset()
  this.walkingOut=true
  t.route=path
  return true
 }
 tap(x:number,y:number){
  const t=this.t,id=t.room
  if(!id||t.busy||t.motion||t.active)return false
  const goal=this.ground.pick(id,this.level!,t.world.camera,x,y)
  if(!goal)return false
  const path=this.ground.route(this.level!,...this.location(),...goal)
  if(!path.length)return false
  t.reset()
  if(t.reduced){
   this.put(path.at(-1)!,...angles(t.current),Infinity)
   t.world.pose(t.current)
  }else t.route=path
  return true
 }
 update(dt:number){
  const t=this.t,id=t.room!,level=this.level!
  const key=(k:string)=>+t.keys.has(k)
  const forward=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-t.thumb[1]
  const side=key('KeyD')-key('KeyA')+t.thumb[0]
  const spinDir=key('ArrowRight')-key('ArrowLeft'),tilt=key('KeyE')-key('KeyQ')
  const power=Math.hypot(side,forward)
  if(!power&&!t.route.length&&!spinDir&&!tilt)return
  const start=this.location()
  const [x,z]=start
  let [yaw,pitch]=angles(t.current)
  const step=dt*(key('ShiftLeft')||key('ShiftRight')?2.45:1.79)
  yaw+=spinDir*dt*1.74;pitch+=tilt*dt*1.05
  let end:Pair=start
  if(power){
   t.route=[];this.walkingOut=false
   // Local positive z points at the door. Screen left follows the
   // camera heading even on a landing set diagonally to the road.
   const heading=yaw+places[id].house[3]
   const c=Math.cos(heading),s=Math.sin(heading),d=step/Math.max(1,power)
   const u=d*(forward*s+side*c),v=d*(side*s-forward*c)
   if(id==='tree'){
    // The upper landing lies directly above the vestibule. Keep the
    // thresholds distinct so a trip to the locket never starts a climb.
    if(!this.upper&&u>.0001&&x+u>1.08&&z+v< -1.14&&z+v> -1.81){
     t.life?.go('crown')
     return
    }
    if(level==='crown'&&v<-.0001&&z+v<.526&&Math.abs(x+u-.39)<.48){
     t.life?.go('down')
     return
    }
   }
   if(!this.upper&&v>.001&&Math.abs(x+u)<.377&&z+v>-.49){
    const keys=t.keys,held=[...keys],thumb=t.thumb
    if(t.walkThrough()){
     for(const k of held)keys.add(k)
     t.thumb=thumb
     return
    }
   }
   end=this.ground.step(level,x,z,u,v)
  }else if(t.route.length){
   const [a,b]=t.route[0],len=distance(x,z,a,b),f=Math.min(1,step/Math.max(len,.0001))
   end=[x+(a-x)*f,z+(b-z)*f]
   if(this.walkingOut){
    const target=angles({...t.current,target:toWorld(id,[0,1.4,.36])})[0]
    yaw+=clamp(spin(yaw,target,1)-yaw,-dt*1.87,dt*1.87)
   }
   if(f===1)t.route.shift()
  }
  this.put(end,yaw,pitch,dt)
  t.speed=distance(x,z,...end)/Math.max(.0001,dt)
  if(this.walkingOut&&!t.route.length){
   this.walkingOut=false
   t.walkThrough()
  }
 }
}

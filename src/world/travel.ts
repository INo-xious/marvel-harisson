import { portraitFrame } from './framing'
import {tap} from '../rooms/fittings'
import {crossStep,footRoute,type Footfall} from './footfalls'
import {onSteps,places,placeIds,plans,isHouse,toWorld,smooth,mix,clamp,distance,walkY,localXZ,type Place,type House,type Vec,type Pair} from '../geo'
import {type Rest,vista,balcony,angles,point,spin,journey,between,postcard,roomLens,stops,maximum,activityView,localLens,chessLens,overBoard,type Side} from './lenses'
import {BodyMotion} from './posture'
import {Indoors} from '../living/inside'
import type {Living} from '../living/village'
import {Footpaths} from './navigation'
import type {Lens,Valley} from './valley'
import type {Activity} from '../play'
const {min,max,abs,cos,sin,hypot,PI}=Math
type Turn={start:number;end:number;hold:number;blend:number;captured:boolean}
export type Passage={
 frame:(u:number)=>Lens
 shade:(u:number)=>number
 finish:()=>void
 cancel?:()=>void
}
type Transition={age:number;duration:number;from:Lens;to:Lens;kind:'enter'|'exit'|'walk'|'turn'|'arrive'|'through'|'stop'|'climb';passage?:Passage;rail?:[number,number,number];stop?:Turn}
const leafTime=.665
const limit=(a:number)=>clamp(a,-1.089,1.09)
// Limit automatic camera changes independently of the speed of a
// visitor's own turn. Reduced motion uses the destination directly.
const pan=(a:number,b:number,k:number,dt:number)=>k===1?b:a+clamp(spin(a,b,k)-a,-1.18*dt,1.18*dt)
const tilt=(a:number,b:number,k:number,dt:number)=>k===1?b:a+clamp((b-a)*k,-.48*dt,.48*dt)
const bridgeLine:Vec=[.13,2.4,0]
export class Travel{
 mode:'tour'|'walk'='tour'
 id:Place='forest'
 room?:House
 readonly body:BodyMotion
 readonly inside=new Indoors(this)
 life?:Living
 aimUpdate?:()=>void
 get upper(){return this.inside.upper}
 boat?:'sail'|'skiff'
 rest?:Rest
 arc=0
 private tilt=0
 side:Side='middle'
 private freeLook=false
 get roomView(){return this.freeLook?undefined:this.side}
 pos=0;goal=0
 private override?:number
 private lightChange?:{from:number;age:number;duration:number}
 current:Lens=journey(0)
 route:Pair[]=[]
 private stride?:Footfall
 motion?:Transition
 keys=new Set<string>()
 thumb:Pair=[0,0]
 speed=0
 paths:Footpaths
 stateChanged=true
 reduced=false
 autoLook=false
 busy=false
 private waiting=0
 private bearing=0
 private detour?:Lens
 private table?:{from:Lens;u:number}
 private releasePieces?:()=>void
 private focusLock?:Vec
 private overlay?:Activity
 private cutAge=1
 fadeIn(){this.cutAge=0}
 private previous?:Place
 private entryTurn?:{age:number;from:number;to:number}
 private approach?:House|'bridge'|'signpost'
 constructor(public world:Valley,private status:(s:string)=>void,private latch?:()=>void){
  this.body=new BodyMotion(world.finish)
  this.paths=new Footpaths(world.trees)
  world.moth?.bind?.(this,status)
 }
 get day(){return this.override}
 set day(v:number|undefined){
  this.world.magic.guide.light.invite(this.world.time,this.reduced)
  this.lightChange=undefined
  this.override=v
 }
 get evening(){return (this.day??this.current.day)>.64}
 get light(){
  const goal=this.day??this.current.day
  const fade=this.lightChange
  return fade&&!this.reduced?mix(fade.from,goal,smooth(0,fade.duration,fade.age)):goal
 }
 nightfall(){
  // The sky over the dome, brass lamps, window light and the view through
  // the eyepiece all share this clock. Begin at the actual light level,
  // including a lantern fade already underway.
  const from=this.light
  this.day=1
  if(this.reduced||from>=.999)return 0
  const duration=.58+3.08*Math.sqrt(1-from)
  this.lightChange={from,age:0,duration}
  return duration
 }
 ring(index:number){
  if(this.room||this.rest||this.active||this.busy)return false
  const from=this.light,towardNight=!this.evening
  // Ring again at the same location to give the sun back to the tour.
  // When a visitor changes their mind, start from the current colour.
  this.day=(this.current.day>.64)===towardNight?undefined:towardNight?1:0
  if(!this.reduced)this.lightChange={from,age:0,duration:.51+5.4*Math.abs(from-(this.day??this.current.day))}
  this.world.lamps.ring(index,this.world.time)
  if(index===5&&towardNight)this.world.magic.guide.light.invite(this.world.time,this.reduced,this.world.wheels?.perch)
  if(index>=5&&!this.reduced)this.world.wheels?.wind(index-5,this.world.time)
  return true
 }
 get active(){return this.overlay}
 clearTable(){
  this.releasePieces?.()
  this.releasePieces=undefined
 }
 departing(release:()=>void){
  this.clearTable()
  if(this.table&&this.table.u>.065&&!this.reduced)this.releasePieces=release
  else release()
 }
 approachTable(){
  this.body.cancel()
  this.clearTable()
  // A direct visit from the article starts at the board. From a different
  // wall of the room, skip a long swivel through the bookcases.
  if(this.reduced||this.motion||this.room!=='library'||this.side!=='left')return
  const v=this.world.camera.position.clone().fromArray(chessLens(this.light).target).project(this.world.camera)
  if(Math.abs(v.x)>.87||Math.abs(v.y)>.83||v.z>=1||v.z<=0)return
  if(this.table?.from!==this.current)this.table={from:this.current,u:0}
 }
 cameraView(dt:number,atBoard:boolean){
  if(this.table&&(this.current!==this.table.from||this.motion||this.reduced||this.active||this.room!=='library'))this.table=undefined
  if(!this.table){
   this.clearTable()
   return atBoard?chessLens(this.light):this.lens
  }
  this.table.u=clamp(this.table.u+dt*(atBoard?1/1.06:-1/.736))
  const lens=overBoard(this.table.from,this.light,this.table.u)
  if(!atBoard&&this.table.u===0)this.table=undefined
  if(!this.table)this.clearTable()
  return lens
 }
 get tableProgress(){return this.table?.u}
 get lens(){
  const base={...this.current,day:this.light}
  if(!this.overlay)return base
  const meal=this.world.views.offering
  if(this.overlay==='fish'&&meal){
   // Match the fish held above the stream, then settle over the creel.
   const f=smooth(0,1.18,meal.age),aspect=innerWidth/innerHeight,n=portraitFrame(aspect)
   const fov=n?Math.max(54,360/PI*Math.atan(.27/aspect)):innerHeight<481?53:46
   return {...base,eye:[1.565-f*.054,3.08+f*.074,1.87+.224*f] as Vec,target:[2.551-.035*f,1.84+.029*f,.659-(n?.088:.034)*f] as Vec,fov,mist:0}
  }
  if(this.overlay==='cat'){
   const near=this.world.moth.lens(base)
   if(near)return near
  }
  const view=activityView(this.overlay,this.id,base,this.world.room,this.world.views.skyTilt,this.world.views.azimuth)
  if(this.overlay==='garden'&&this.world.views.active?.gardenLens)return this.world.views.active.gardenLens(view)
  if((this.overlay==='paint'||this.overlay==='arm')&&this.world.views.active?.paintLens)return this.world.views.active.paintLens(view)
  if(this.cutAge>=.43||this.reduced||this.overlay==='journal')return view
  // A small settling motion keeps the lens on the prop across the edit. Moving
  // through a wall or over a pond from an arbitrary free view is disorienting.
  const d=1-smooth(0,.43,this.cutAge)
  return {...view,fov:view.fov+4.5*d}
 }
 get canMove(){return !this.room&&!this.rest&&!this.busy&&!this.overlay&&!this.boat}
 get shade(){
  const m=this.motion
  if(this.cutAge<.25&&!this.reduced)return .89*(1-smooth(0,.25,this.cutAge))
  if(!m||this.overlay)return 0
  const f=m.age/m.duration
  if(m.passage)return m.passage.shade(f)
  return m.kind==='arrive'||m.kind==='enter'||m.kind==='exit'?1-smooth(0,m.kind==='enter'?.145:.28,f):0
 }
 reset(){
  if(this.motion?.stop)this.settle(this.pos)
  if(this.stride){
   const [x,z]=this.stride.to
   this.stride=undefined
   if(this.canMove&&this.mode==='walk')this.put(x,z,...angles(this.current))
  }
  this.inside.resetPath()
  this.arrival=undefined
  this.route=[];this.keys.clear();this.autoLook=false;this.thumb=[0,0];this.speed=0
  this.entryTurn=undefined
  this.approach=undefined
 }
 togglePlay(activity?:Activity,exhibit?:'mill'|'library'){
  this.reset()
  if(activity&&activity!=='journal'&&activity!=='sky'||exhibit)this.lightChange=undefined
  if(this.rest==='lake'&&activity!=='journal')this.world.stones.watch(!activity)
  const change=activity??this.overlay
  if(change==='fish'&&!exhibit){
   this.cutAge=1
   this.body.start('rod',!!activity,this.current,this.reduced)
  }else if(change!=='journal'){
   this.body.cancel()
   this.cutAge=0
  }
  this.overlay=activity
  const id=activity==='mill'?'mill':activity==='sky'?'observatory':activity==='paint'?'cottage':
    activity==='fish'||activity==='garden'?undefined:this.room
  if((exhibit??id)!==this.world.room||this.upper)this.showSurfaces(exhibit??id,!!exhibit)
  this.stateChanged=true
  this.world.n=0
  if(activity)this.goal=this.pos
  else this.world.pose(this.current)
 }
 private moveTo(from:Lens,to:Lens,kind:Transition['kind'],duration=.68){
  this.body.cancel()
  this.motion=this.reduced?undefined:{from,to,age:0,duration,kind}
  this.current=this.reduced?to:from
  this.world.pose(this.current)
  this.stateChanged=true
 }
 cancelWait(){this.waiting++;this.busy=false}
 // Temporarily show an interior for a book or a demo without changing
 // the visitor's saved room, location, heading or tour stop.
 showSurfaces(id?:House,borrowed=false){
  const upper=this.inside.layer(borrowed||id!==this.room)
  this.world.room=id;this.world.indoors=!!id
  this.world.weather.cover=upper?this.inside.plan?.rainCover:undefined
  for(const [key,shell] of this.world.structures.outside){
   shell.visible=key!==id
   const door=shell.getObjectByName('Door')
   if(door)door.rotation.y=0
  }
  for(const [key,inside] of this.world.structures.inside){
   inside.visible=key===id&&!upper
   const door=inside.getObjectByName('Door')
   if(door)door.rotation.y=1.52
  }
  this.world.dirty=true
 }
 private hinge(f:number){
  if(!this.room)return
  const door=this.world.structures.inside.get(this.room)?.getObjectByName('Door')
  if(door)door.rotation.y=1.52*smooth(.041,.417,f)+.037*sin((f-.394)*29)*smooth(.31,.39,f)*(1-smooth(.393,.62,f))
 }
 async prepare(id:House,inside=true){
  if(this.busy||inside&&!plans[id].inside)return false
  this.busy=true;this.reset();this.goal=this.pos
  const n=++this.waiting
  this.stateChanged=true
  try{
   if(inside)await this.world.structures.load(id,true)
   else if(!await this.world.exterior(id)){
    if(n===this.waiting)this.status('The building is still unavailable. Please try again in a moment.')
    return false
   }
   return n===this.waiting
  }catch{
   if(n===this.waiting)this.status('The door didn’t open. You can try again or continue down the path.')
   return false
  }finally{
   if(n===this.waiting){this.busy=false;this.stateChanged=true}
  }
 }
 sit(place:Rest){
  if(!this.canMove)return
  if(place==='lake')this.world.stones.watch(true)
  this.arc=this.tilt=0
  this.reset();this.goal=this.pos
  this.previous=this.id;this.detour=this.current;this.rest=place;this.id=place
  const v=vista(place,this.light)
  this.body.start('seat',true,this.current,this.reduced)
  this.motion=undefined
  this.current=v
  this.stateChanged=true
 }
 followWhistle(){
  if(this.rest!=='river'||this.overlay)return
  // While sitting, the lens still sees the path. A player may have
  // turned the destination view away from the perch before whistling.
  if(!this.body.moving&&this.world.bird.inSight(this.world.camera))return
  const view=vista('river',this.current.day)
  const [a,b]=angles(this.current),[c,d]=angles(view)
  const delta=hypot(spin(a,c,1)-a,b-d)
  if(delta>.0001)this.moveTo(this.current,view,'turn',.38+.26*delta)
 }
 alongRail(next:number){
  if(this.rest!=='observatory'||this.overlay)return
  const end=clamp(next,-1,1)
  const lens=balcony(end,this.current.day)
  this.moveTo(this.current,lens,'turn',.49+.68*abs(end-this.arc))
  if(this.motion)this.motion.rail=[this.arc,end,this.tilt]
  else{this.arc=end;this.tilt=0}
 }
 reframe(){
  if(this.motion?.stop)this.settle(this.goal)
  if(this.crossing)return
  // A resized viewport changes the projection. After a drag the visitor
  // owns the direction, even if the last preset faced the opposite wall.
  if(this.room&&this.roomView&&!this.inside.moved)this.lookAt(this.side)
  if(this.rest==='observatory'&&!this.motion?.rail){
   this.motion=undefined
   this.current=balcony(this.arc,this.current.day,this.tilt)
  }
 }
 async enter(id:House,view?:'door'){
  if(this.room||this.rest||!await this.prepare(id))return false
  this.previous=this.id;this.detour=this.current
  const day=this.light
  // The book and the letter sit on the centreline. Keep them in reach
  // on a tall screen as soon as the visitor crosses the threshold.
  this.side=portraitFrame()&&id!=='post'&&id!=='library'&&id!=='tree'?'left':'middle'
  this.freeLook=false
  this.inside.reset()
  this.room=this.id=id
  this.life?.arrive(id)
  this.showSurfaces(id)
  if(view==='door'){
   this.side='exit'
   const exit=roomLens(id,'exit',day)
   this.moveTo(exit,exit,'arrive',.42)
   return true
  }
  const start=localLens(id,[.064,1.49,1.385],[0,1.25,-2.03],portraitFrame()?75:62,day)
  this.moveTo(start,roomLens(id,this.side,day),'enter',1.33)
  if(!this.reduced)this.hinge(0)
  return true
 }
 ownLook(){this.freeLook=true}
 setRoomPose(pose:Lens,side:Side,free:boolean){
  this.reset();this.side=side;this.freeLook=free
  this.showSurfaces(this.room)
  const next={...pose,day:this.light}
  this.moveTo(next,next,'arrive',.49)
 }
 lookAt(side:Side){
  if(!this.room||this.crossing)return
  this.hinge(1)
  this.freeLook=false
  this.side=side
  this.route=[];this.inside.resetPath()
  const next=this.inside.moved?this.inside.look(side):roomLens(this.room,side,this.light)
  const a=angles(this.current)[0],b=angles(next)[0]
  // Looking back at the door used to spin the room through half a turn.
  if(abs(spin(a,b,1)-a)>.97)this.moveTo(next,next,'arrive',.55)
  else this.moveTo(this.current,next,'turn',.52)
 }
 passage(duration:number,path:Passage){
  this.body.cancel()
  this.reset()
  this.motion={from:this.current,to:this.current,age:0,duration,kind:'climb',passage:path}
  this.stateChanged=true
 }
 get crossing(){return this.motion?.kind==='through'||this.motion?.kind==='climb'}
 get facingDoor(){
  if(!this.room||this.motion?.kind==='enter'||this.crossing||this.overlay)return false
  return this.inside.facingExit
 }
 // Take the path in front of the visitor. Escape and the return control
 // keep their separate promise to restore the view from before the visit.
 walkThrough(){
  const id=this.room
  if(!id||this.crossing||this.busy||this.overlay||this.motion?.kind==='enter')return false
  if(this.upper)return this.inside.change('down')
  if(this.inside.prepareExit())return true
  const here=this.current
  const depth=id==='tree'?2.42:2.14
  const [x,,z]=toWorld(id,[0,0,depth])
  if(!this.paths.open(x,z))return false
  const eye:Vec=[x,walkY(x,z)+1.64,z]
  const yaw=PI-places[id].house[3]
  const next={...here,eye,target:point(eye,yaw,-.089),fov:portraitFrame()?69:62,mist:0}
  this.hinge(1)
  this.reset()
  const from=this.facingDoor||this.inside.moved?here:roomLens(id,'exit',here.day)
  const length=distance(from.eye[0],from.eye[2],x,z)
  this.moveTo(from,next,'through',.29+length*.235)
  if(this.reduced)this.outside(next)
  return true
 }
 private outside(next:Lens){
  this.inside.reset()
  this.room=this.detour=this.previous=undefined
  this.motion=undefined
  this.side='middle'
  this.current=next
  this.showSurfaces()
  this.mode='walk'
  this.focusLock=next.eye
  this.stateChanged=true
  this.latch?.()
 }
 leave(){
  if(!this.room&&!this.rest)return
  if(this.rest==='lake')this.world.stones.watch(false)
  const standing=!!this.rest
  const id=this.room||this.rest!,d=this.detour??postcard(id)
  this.motion?.passage?.cancel?.()
  if(this.room){this.inside.reset();this.room=undefined;this.showSurfaces()}
  this.rest=undefined
  this.reset()
  this.detour=undefined
  if(standing){
   this.body.start('seat',false,this.current,this.reduced)
   this.motion=undefined
   this.current=d
   this.stateChanged=true
  }else this.moveTo(d,d,'exit',.51)
  this.id=this.previous??(this.mode==='tour'?stops[Math.round(this.pos)]:id);this.previous=undefined
  this.focusLock=d.eye
 }
 stepOutside(id:Place,view:Lens){
  if(this.room||this.rest)this.leave()
  this.reset();this.mode='walk';this.id=id
  const next={...view,day:this.light}
  this.focusLock=next.eye
  this.moveTo(next,next,'exit',.51)
 }
 warp(id:Place){
  this.life?.directions.clear()
  this.cancelWait()
  if(this.boat)this.life?.disembark()
  if(this.room||this.rest)this.leave()
  this.reset();this.mode='walk';this.id=id;this.stateChanged=true
  if(isHouse(id)&&!this.world.structures.outside.has(id))void this.world.exterior(id)
  const next=postcard(id)
  if(id==='forest')next.target=bridgeLine
  if(isHouse(id)||id==='bridge'||id==='signpost')this.approach=id
  this.focusLock=next.eye
  this.moveTo(next,next,'arrive',.52)
 }
 walk(align=true){
  if(!this.canMove||this.mode==='walk')return
  this.reset()
  this.mode='walk';this.stateChanged=true;this.goal=this.pos;this.motion=undefined
  const [x,y,z]=this.current.eye
  if(!this.paths.open(x,z)){
   const corrected=this.paths.route(0,5,x,z).at(-1)
   if(corrected){
    const [yaw,pitch]=angles(this.current),eye:Vec=[corrected[0],y,corrected[1]]
    this.current={...this.current,eye,target:point(eye,yaw,pitch)}
   }
  }
  this.focusLock=this.current.eye
  if(align&&(isHouse(this.id)||this.id==='bridge'||this.id==='signpost')&&abs(this.pos-Math.round(this.pos))<.05)this.approach=this.id
  if(align&&this.pos<.003&&this.id==='forest'){
   const next={...this.current,target:bridgeLine}
   if(this.reduced)this.current=next
   else this.entryTurn={age:0,from:angles(this.current)[0],to:angles(next)[0]}
  }
 }
 resume(){
  this.life?.directions.clear()
  if(this.boat)this.life?.disembark()
  if(this.room||this.rest)this.leave()
  this.cancelWait();this.reset()
  this.mode='tour';this.goal=this.pos;this.id=stops[Math.round(this.pos)]
  const next=journey(this.pos)
  this.moveTo(next,next,'arrive',.46)
 }
 restart(){
  this.pos=0;this.resume()
 }
 // The tour uses two stationary shots. Keep the camera on a real
 // landmark even while an input arrives or an article interrupts a cut.
 private settle(index:number){
  this.world.finish.clearCut()
  this.motion=undefined
  this.pos=this.goal=index
  this.id=stops[index]
  this.current=journey(index)
  this.stateChanged=true
  this.world.n=0
  this.world.pose(this.current)
 }
 jump(v:number){
  if(!this.canMove)return
  this.body.cancel()
  this.life?.directions.clear()
  if(this.mode!=='tour')this.resume()
  const next=clamp(Math.round(v),0,maximum)
  if(next===this.goal&&this.motion?.stop&&!this.reduced)return
  if(next===this.pos||this.reduced){
   this.settle(next)
   return
  }
  if(this.motion?.stop)this.settle(this.pos)
  const start=this.pos
  this.goal=next
  const opening=start===0&&next===1,closing=start===1&&next===0
  const hold=opening?leafTime:0,blend=.34
  if(opening)this.world.magic.guide.light.lead(this.world.time,false)
  this.motion={kind:'stop',age:0,duration:hold+blend+(closing?leafTime:0),from:this.current,to:journey(next),
    stop:{start,end:next,hold,blend,captured:false}}
 }
 private progressStop(m:Transition,stop:Turn){
  if(this.reduced||m.age>=m.duration){
   this.settle(stop.end)
   return
  }
  if(!stop.captured){
   if(m.age>=stop.hold){
    this.world.finish.hold()
    stop.captured=true
    m.age=stop.hold
   }
   return
  }
  if(this.pos!==stop.end){
   this.current=m.to
   this.pos=stop.end
   this.id=stops[stop.end]
   this.world.n=0
   this.stateChanged=true
  }
  this.world.finish.reveal(smooth(stop.hold,stop.hold+stop.blend,m.age))
 }
 get leafPhase(){
  const m=this.motion,s=m?.stop
  if(!m||!s||this.pos!==0)return 0
  if(s.hold)return this.world.openingLeaf.end*clamp(m.age/leafTime)
  if(s.end===0&&s.start===1)return this.world.openingLeaf.end*clamp((m.duration-m.age)/leafTime)
  return 0
 }
 get caption(){
  const m=this.motion,s=m?.stop
  if(!m||!s)return 1
  if(this.pos===s.start)return 1
  return smooth(.038,s.blend,m.age-s.hold)
 }
 targetStop(dir:number){return this.pos+Math.sign(dir)}
 advance(dir:number){
  const s=this.motion?.stop
  // One continuous input cannot skip the landmark currently arriving.
  if(s){
   if((s.end-s.start)*dir<0)this.jump(s.start)
   return
  }
  this.jump(this.targetStop(dir))
 }
 orbit(dx:number,dy:number){
  if(this.overlay||this.busy)return
  if(this.room&&(this.motion?.kind==='enter'||this.crossing))return
  if(this.boat){this.life?.turnBoat(dx,dy);return}
  if(!this.room)this.walk(false)
  else if(dx||dy){this.freeLook=true;this.route=[];this.inside.resetPath()}
  this.entryTurn=undefined
  this.approach=undefined
  this.arrival=undefined
  this.motion=undefined;this.autoLook=false
  if(this.rest==='observatory'){
   this.arc=clamp(this.arc+dx*1.17,-1,1)
   this.tilt=clamp(this.tilt+dy*.46,-.118,.275)
   this.current=balcony(this.arc,this.current.day,this.tilt)
  }else{
   const [yaw,pitch]=angles(this.current)
   const lake=this.rest==='lake'
   const target=point(this.current.eye,lake?clamp(yaw+dx,-.42,.59):yaw+dx,lake?clamp(pitch+dy,-.415,-.14):limit(pitch+dy))
   this.current={...this.current,target}
  }
  // A turn and the next tap can arrive in the same frame on either side
  // of a doorway. Update the ray now and leave rendering to the frame loop.
  this.world.pose(this.current)
 }
 faceObject(at:Vec,fov:number){
  if(!this.canMove)return
  const from=this.current,eye=from.eye
  const yaw=Math.atan2(at[0]-eye[0],eye[2]-at[2])
  const pitch=Math.atan2(at[1]-eye[1],Math.max(1,distance(eye[0],eye[2],at[0],at[2])))
  const next={...from,target:point(eye,yaw,clamp(pitch,-.54,.54)),fov}
  const a=angles(from)[0],turn=abs(spin(a,yaw,1)-a)
  if(turn>1.14)this.moveTo(next,next,'arrive',.51)
  else this.moveTo(from,next,'turn',.51+turn*.51)
 }
 /** Keep narrow walks on their boards. A return from a cul-de-sac
  * faces the exit before the first step, with the same brief cut as
  * looking at a room door. Walking and looking still interrupt it. */
 follow(path:Pair[],aim:Vec,pitch=-.13){
  if(!this.canMove||!path.length)return
  this.walk(false)
  this.reset()
  const [x,,z]=this.current.eye
  const [a,b]=path[0]
  this.bearing=Math.atan2(aim[0]-x,z-aim[2])
  const [yaw]=angles(this.current),start=Math.atan2(a-x,z-b)
  if(abs(spin(yaw,start,1)-yaw)>1.26){
   this.current={...this.current,target:point(this.current.eye,start,pitch)}
   this.cutAge=0
  }
  this.route=footRoute(x,z,path);this.autoLook=true
  this.arrival={aim,pitch}
  if(this.reduced){
   const [u,v]=this.route.at(-1)??[x,z]
   this.put(u,v,Math.atan2(aim[0]-u,v-aim[2]),pitch)
   this.route=[];this.arrival=undefined;this.updatePlace()
  }
 }
 private arrival?:{aim:Vec,pitch:number}
 click(x:number,z:number){
  this.arrival=undefined
  if(!this.canMove)return
  this.walk(false)
  this.entryTurn=undefined
  this.approach=undefined
  const [u,v]=this.stride?.to??[this.current.eye[0],this.current.eye[2]]
  const path=footRoute(u,v,this.paths.toward(u,v,x,z))
  this.bearing=Math.atan2(x-u,v-z)
  this.route=path;this.autoLook=true
  if(!path.length)this.status('Try the footpath or choose a stop on the map.')
  else if(this.reduced){
   const [a,b]=path.at(-1)!
   this.stride=undefined
   this.put(a,b,Math.atan2(a-u,v-b),-.081)
   this.route=[];this.updatePlace()
  }
 }
 press(code:string){
  if(this.overlay||this.busy)return
  if(!this.room&&!this.boat)this.walk()
  if(this.room)this.inside.resetPath()
  this.arrival=undefined;this.route=[];this.keys.add(code)
 }
 private facePath(x:number,z:number,yaw:number,dt:number){
  // Follow the curve a few footsteps ahead. A short grid edge beside
  // a post should not be able to turn the visitor's head away from the tap.
  let remaining=2.4
  const startX=x,startZ=z
  for(const [a,b] of this.route){
   const length=hypot(a-x,b-z)
   if(length>=remaining){x=mix(x,a,remaining/length);z=mix(z,b,remaining/length);break}
   x=a;z=b;remaining-=length
  }
  const aim=this.bearing,toward=Math.atan2(x-startX,startZ-z)
  const side=clamp(spin(aim,toward,1)-aim,-.48,.48)
  return pan(yaw,aim+side,1-Math.exp(-3.75*dt),dt)
 }
 private put(x:number,z:number,yaw:number,pitch:number,dt=Infinity,strideY?:number){
  // The view from the map can start well above the ground. Ease down
  // to eye level as we walk. Leave the lens still when the input stops.
  const c=this.current,y=c.eye[1],surface=this.paths.surface(x,z),ease=1-Math.exp(-dt*8)
  const rise=clamp(strideY===undefined?(surface+1.64-y)*ease:strideY-y,-dt*1.65,dt*2.55)
  const fov=c.fov+clamp(((innerWidth<615?69:62)-c.fov)*ease*.44,-dt*16,dt*16)
  const eye:Vec=[x,max(surface+1.25,y+rise),z]
  this.current={eye,target:point(eye,yaw,limit(pitch)),fov,day:c.day,mist:mix(c.mist,.83*smooth(8,20,z),ease*.62)}
 }
 private updatePlace(){
  const [x,,z]=this.current.eye
  if(this.focusLock&&distance(x,z,this.focusLock[0],this.focusLock[2])<2.4)return
  this.focusLock=undefined
  const best=(id:Place)=>{
   let [a,b]=places[id].pin
   if(isHouse(id)){const p=toWorld(id,[0,0,1.16]);a=p[0];b=p[2]}
   return distance(x,z,a,b)*(id==='forest'?.75:id==='bridge'?.7:id==='river'?.83:1)
  }
  let closest=this.id,cost=best(closest)
  for(const id of placeIds){
   const score=best(id)
   if(score<cost-.59){closest=id;cost=score}
  }
  if(this.id!==closest){this.id=closest;this.stateChanged=true}
 }
 update(dt:number,atTable=false){
  this.speed=0
  if(this.lightChange){
   const f=this.lightChange
   f.age+=dt
   if(this.reduced||f.age>=f.duration)this.lightChange=undefined
  }
  // The paw, envelope and lens share one instant, including the redraw
  // when a journal interrupts the transfer.
  const meal=this.world.views.offering
  if(meal&&!meal.still&&!this.world.views.active?.ctx.paused())meal.age+=dt
  this.cutAge+=dt
  if(this.overlay||this.busy||atTable)return
  const m=this.motion
  if(m){
   // A preference change can arrive while the door is opening or the
   // visitor is crossing. Run the last frame, including its exit action.
   m.age=this.reduced ? m.duration : m.age+dt
   if(m.stop){this.progressStop(m,m.stop);return}
   if(m.passage){
    const progress=clamp(m.age/m.duration)
    this.current=m.passage.frame(progress)
    if(progress===1){
     this.motion=undefined
     m.passage.finish()
     this.stateChanged=true
    }
    return
   }
   if(m.kind==='through'){
    const f=clamp(m.age/m.duration)
    // Level steps in the middle, slowing only at the two ends.
    const ease=(q:number)=>q<.2?q*q/.32:(q-.1)/.8
    const u=f<.5?ease(f):1-ease(1-f)
    this.current=between(m.from,m.to,u)
    this.speed=clamp(Math.min(f,1-f)*5)
    if(f>=1)this.outside(m.to)
    return
   }
   const entering=m.kind==='enter'
   if(entering)this.hinge(m.age/m.duration)
   const f=smooth(entering?.17*m.duration:0,m.duration,m.age)
   if(m.rail){
    const [start,end,tilt]=m.rail
    this.arc=mix(start,end,f);this.tilt=tilt*(1-f)
    this.current=balcony(this.arc,m.from.day,this.tilt)
   }else this.current=between(m.from,m.to,f)
   if(f===1){this.motion=undefined;this.current=m.to}
   return
  }
  if(this.room){this.inside.update(dt);return}
  if(this.rest)return
  if(this.boat){this.life?.steer(dt);return}
  const [x,,z]=this.current.eye
  if(this.mode==='tour'){
   this.current=journey(this.pos)
  }else{
   const key=(k:string)=>+this.keys.has(k)
   const forward=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-this.thumb[1]
   const side=key('KeyD')-key('KeyA')+this.thumb[0]
   let [yaw,pitch]=angles(this.current)
   const yawDelta=(key('ArrowRight')-key('ArrowLeft'))*dt*1.81
   const pitchDelta=(key('KeyE')-key('KeyQ'))*dt*1.055
   // The title framing looks across the path. Face up the bridge when
   // leaving it, without locking the first step or fighting a manual turn.
   const turn=this.entryTurn
   if(yawDelta||pitchDelta||side||forward<0)this.entryTurn=undefined
   if(this.entryTurn){
    const a=this.entryTurn
    a.age=this.reduced ? .347 : a.age+dt
    yaw=spin(a.from,a.to,smooth(0,.347,a.age))
    if(a.age>=.347)this.entryTurn=undefined
   }
   yaw+=yawDelta;pitch+=pitchDelta
   const d=Math.min(1,hypot(side,forward)),step=dt*((key('ShiftLeft')||key('ShiftRight'))?5.9:3.23)
   // The high shots show the roof. A first walk straight in looks towards
   // the handle. A sideways step, drag or arrow immediately owns the gaze.
   if(side||forward<0||pitchDelta||yawDelta||this.id!==this.approach)this.approach=undefined
   if(this.approach==='signpost'){
    // The small-screen postcard has to centre the arrows to fit all three.
    // Leave that view along the library path when walking straight ahead.
    // A manual look or sidestep cancels this alignment immediately.
    if(x< -4.9)this.approach=undefined
    else if(forward>0){
     const k=this.reduced?1:1-Math.exp(-dt*6.8)
     yaw=pan(yaw,Math.atan2(-6.8-x,z+6.69),k,dt)
     pitch=tilt(pitch,-.04,k,dt)
    }
   }else if(this.approach==='bridge'){
    // From the fishing reveal the axis points over the water. Follow
    // the last bend in the footpath, then straighten between the lights.
    if(z<3.5)this.approach=undefined
    else if(forward>0){
     const k=this.reduced?1:1-Math.exp(-dt*6.8)
     yaw=pan(yaw,Math.atan2(.18-x,max(1.24,z-5.56)),k,dt)
     pitch=tilt(pitch,-.022,k,dt)
    }
   }else if(this.approach&&forward>0){
    const id=this.approach
    const [a,h,b]=toWorld(id,[0,id==='tea'?1.09:id==='shrine'?1.25:1.44,id==='tea'?-1.55:.05])
    const toward=Math.atan2(a-x,z-b)
    const k=this.reduced?1:1-Math.exp(-dt*5.9)
    const [localX,localZ]=localXZ(id,x,z)
    if(abs(spin(yaw,toward,1)-yaw)>.67||localZ<.6||abs(localX)>8)this.approach=undefined
    else{
     yaw=pan(yaw,toward,k,dt)
     pitch=tilt(pitch,Math.atan2(h-this.current.eye[1],Math.max(2,hypot(x-a,z-b))),k,dt)
    }
   }
   let u=x,v=z,complete=false
   const stepping=this.stride||onSteps(x,z)
   if(this.stride){
    if(this.route.length&&this.autoLook){
     yaw=this.facePath(x,z,yaw,dt)
     pitch=tilt(pitch,-.473,1-Math.exp(-dt*3.6),dt)
    }
   }else if(d>0){
    const length=step/max(1,hypot(side,forward))
    ;[u,v]=this.paths.step(x,z,(sin(yaw)*forward+cos(yaw)*side)*length,(-cos(yaw)*forward+sin(yaw)*side)*length)
   }else if(this.route.length){
    const [a,b]=this.route[0],len=hypot(a-x,b-z)||1e-5
    // Shorten the stride on steep banks. A direct aim over a bump
    // should climb at walking pace, even close to the landing.
    let c=clamp(step/len)
    const lift=Math.abs(this.paths.surface(mix(x,a,c),mix(z,b,c))-this.paths.surface(x,z))
    if(lift>dt*2.12)c*=max(.35,dt*2.12/lift)
    u=mix(x,a,c);v=mix(z,b,c)
    if(this.autoLook){
     if(this.arrival&&this.route.length===1){
      const {aim}=this.arrival
      const direction=Math.atan2(aim[0]-a,b-aim[2])
      yaw=pan(yaw,direction,1-Math.exp(-dt*5.3),dt)
     }else yaw=this.facePath(x,z,yaw,dt)
     const overWater=stepping||abs(x-19)<1.05&&z>-2.43&&z<7.59
     pitch=tilt(pitch,this.arrival?.pitch??(overWater?-.473:-.11),1-Math.exp(-dt*3.6),dt)
    }
    complete=c>=1
   }
   // A crossing is made of committed strides. Releasing a key, lifting a
   // thumb or looking around still lets the leading foot find its stone.
   if(!this.stride&&(u!==x||v!==z)&&(stepping||onSteps(u,v))){
    this.stride=crossStep(this.current.eye,u,v,step>dt*4)
    if(!this.stride&&stepping){
     u=x;v=z
    }
   }
   const crossing=this.stride
   if(crossing){
    const [a,y,b]=crossing.advance(dt,this.reduced)
    this.put(a,b,yaw,pitch,dt,y)
    this.updatePlace()
    complete=false
    if(crossing.done){
     this.stride=undefined
     if(crossing.stone&&!this.reduced){
      this.world.brook?.u.impact.value.set(a,b,this.world.time)
      tap(this.life?.audio(),193+crossing.index%3*17,.089,.029)
     }
     const next=this.route[0]
     if(next&&distance(a,b,...next)<.007)complete=true
    }
   }
   if(complete){
    this.route.shift()
    if(!this.route.length)this.arrival=undefined
   }
   if(!crossing){
    if(x===u&&z===v&&!d&&(turn||yawDelta||pitchDelta)){
     this.current={...this.current,target:point(this.current.eye,yaw,limit(pitch))}
    }else if(d>0||x!==u||z!==v){
     this.put(u,v,yaw,pitch,dt)
     this.updatePlace()
    }
   }
  }
  this.speed=Math.min(7,distance(x,z,this.current.eye[0],this.current.eye[2])/max(.0001,dt))
 }
}

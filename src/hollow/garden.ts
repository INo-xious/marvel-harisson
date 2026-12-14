import * as T from 'three'
import {clamp,smooth,mix} from '../geo'
import {P} from '../world/mesh'
import {tap} from '../rooms/fittings'
import type {Living} from '../living/village'
import {Axolotl} from './axolotl'
import type {CavernPaint} from './pigment'
import {button,type Panel} from './line'
import {hatch,lilies,nursery,lost,course,confineSwimmer,waterline} from './channels'
import type {Lake} from './lake'
import {Dive} from './dive'
import {Flooded} from './flooded'
import {Choir} from './choir'
import {paddles} from './paddles'
import {reefs} from './shoals'

const {PI,atan2,abs,min,max,cos,sin,hypot}=Math
const turn=(from:number,to:number)=>atan2(sin(to-from),cos(to-from))
const centre=(o:T.Vector3,to:T.Vector3)=>atan2(to.x-o.x,o.z-to.z)
const pitch=(o:T.Vector3,to:T.Vector3)=>atan2(to.y-o.y,hypot(o.x-to.x,o.z-to.z))
const childStart=lost.clone().add(P(0,-.152,-.147))
const notes=[392,493.883,587.33,784]

export class Garden{
 readonly cam=new T.PerspectiveCamera(61,1,.043,80)
 readonly scene:T.Scene
 readonly choir:Choir
 readonly air:Dive
 private pool:Flooded
 private bedding?:Generator<void>
 private player:Axolotl
 private hands
 private bloom?:T.Vector3
 private child:Axolotl
 private hatchlings:Axolotl[]=[]
 private pos=hatch.clone()
 private velocity=P()
 private buddy=childStart.clone()
 private dir=P()
 private trail:T.Vector3[]=[]
 private guided:T.Vector3[]=[]
 private deferred?:T.Vector3
 private waiting=false
 private recall:T.Vector3[]=[]
 private separated=false
 private light=0
 private coaxed=false
 private heading=0
 private tilt=0
 private yaw=0
 private bank=0
 private lean=0
 private paddle=0
 private pulse=0
 private time=0
 private reunion=0
 private prompt=0
 private homeward=false
 private surface=false
 private remembering=false
 private crossing?:Axolotl
 private former=new T.Quaternion()
 private celebration=0
 private focus=0
 private answered=0
 private reef=P()
 private found=0
 private side=P()
 private guidedView=false
 private atReef=false
 get aboveWater(){return this.pos.y+.051>waterline}
 get friend(){return !this.coaxed?'':this.waiting?'Come along':'Wait here'}
 get returning(){return this.homeward}
 get ashore(){return this.surface}
 get stamp(){
  return [this.light,this.coaxed,this.reunited,this.ready,this.guided.length>0,this.homeward,this.prompt>0,this.remembering,this.waiting,this.separated,this.choir.stamp].join('.')
 }
 get panel():Panel{
  if(this.homeward)return ['',button('pause','Stay below'),'Swimming back to the tide pool.']
  if(this.guided.length&&this.choir.engaged)return ['',button('pause','Swim freely'),'Follow the lanternfish to the coral.']
  if(this.guided.length)return ['',button('pause','Swim freely'),this.waiting?'Your friend is waiting.':this.coaxed?'The little one is following.':'Follow the golden lights.']
  if(this.reunited){
   const school=this.choir.panel
   if(school)return school
   const choir=button(this.choir.complete?'chorus':'seek',this.choir.label)
   if(this.remembering)return ['',button('visit','Visit the nursery')+choir,this.waiting?'Your friend is waiting.':this.separated?'Here comes your little friend.':'Your little friend remembers you.']
   return ['The nursery',button('surface',this.waiting?'Surface':'Swim up together')+choir,'A crystal lily has put out a new shoot.']
  }
  if(this.coaxed){
   if(this.waiting)return ['',button('recall','Call the hatchling'),'Your friend will stay here.']
   if(this.separated)return ['',button('lead','Lead it home'),'Your friend is catching up.']
   return ['',button('lead','Lead it home'),'Follow the lights back to the nursery.']
  }
  if(this.light>=3){
   if(this.ready)return ['',button('sing','Sing to the hatchling'),'It peeks out from under the roots.']
   return ['',button('lead','Follow the call'),'A little voice answers the last lily.']
  }
  const first=this.light===0
  const line=this.prompt>0?['','A second lily stirs in deeper water.','One more, high among the roots.'][this.light]:
   first?'Brush past the three crystal lilies.':this.light===1?'The amber lily grows near the bottom.':'The pink lily is up among the roots.'
  return [first?'The crystal garden':'',button('lead','Swim to the light'),line]
 }
 get ready(){return !this.coaxed&&this.light===3&&this.pos.distanceTo(lost)<2.868}
 private get destination(){
  if(this.homeward)return hatch
  if(this.reunited)return this.choir.goal??(this.guided.length?nursery:undefined)
  if(this.coaxed)return nursery
  if(this.light===3)return lost
  return lilies[this.light]
 }
 constructor(private art:CavernPaint,private host:Living,public reunited:boolean){
  this.pool=new Flooded(art,()=>host.io.cue('splash'))
  this.scene=this.pool.scene
  this.air=new Dive(art.simple)
  this.bedding=this.pool.grow(art)
  this.hands=paddles(this.scene)
  this.choir=new Choir(this.scene,host,art.simple)
  const mirror={value:0}
  this.player=new Axolotl(this.scene,mirror,true,false,true)
  this.player.mesh.name='Your new gills'
  this.child=new Axolotl(this.scene,mirror,true,true,true)
  for(let i=0;i<3;i++){
   const small=new Axolotl(this.scene,mirror,true,i===1,true,i===1?this.child:this.player)
   small.mesh.scale.setScalar(.179+.021*i)
   small.mesh.name='Hatchling '+(i+1)
   this.hatchlings.push(small)
  }
 }
 // The player model is needed for its reflection immediately. Spread
 // the heavier work over the first second, before going underwater.
 prepare(now:boolean){
  if(!this.bedding)return
  const until=performance.now()+3.74
  do{
   if(this.bedding.next().done){
    this.bedding=undefined
    this.start()
    if(!now){
     const w=this.art.w,renderer=w.render
     const prev=renderer.getRenderTarget()
     try{
      renderer.setRenderTarget(w.finish.frame)
      this.air.compile(renderer)
      renderer.compile(this.scene,this.cam)
     }finally{renderer.setRenderTarget(prev)}
    }
    return
   }
  }while(now||performance.now()<until)
 }
 start(){
  this.pos.copy(hatch)
  this.pool.breach.reset()
  this.choir.reset()
  this.focus=this.answered=0
  this.bloom=undefined
  this.waiting=this.separated=false
  this.recall=[]
  this.deferred=undefined
  this.velocity.setScalar(0)
  this.heading=centre(this.pos,lilies[0])
  this.yaw=this.heading;this.tilt=-.137
  this.lean=this.bank=this.paddle=this.found=this.prompt=this.pulse=0
  this.homeward=this.surface=false
  this.guided=[]
  this.guidedView=this.atReef=false
  this.celebration=0
  this.remembering=this.reunited
  this.light=this.reunited?3:this.light
  this.coaxed=this.reunited
  this.trail=[]
  this.reunion=0
  try{this.waiting=this.reunited&&localStorage.getItem('willow.mooncap.wait.1')==='wait'}catch{}
  if(this.waiting)this.buddy.copy(nursery).add(P(-.261,.174,.433))
  else if(this.reunited)this.buddy.copy(this.pos).add(P(1.1,-.136,.12))
  else this.buddy.copy(childStart)
  this.child.mesh.rotation.y=.43
  this.arrive(0)
 }
 private sound(frequencies:number[],v=.021){
  if(!this.host.sound())return
  const audio=this.host.audio()
  frequencies.forEach((hz,i)=>tap(audio,hz,1.181,v,.124*i))
 }
 private route(p:T.Vector3){
  if(this.pool.breach.jumping){
   // Finish the landing before choosing a course round the columns.
   this.deferred=p
   this.guided=[p]
   return
  }
  this.bloom=undefined
  this.atReef=reefs.includes(p)
  const goal=p.clone()
  // Approach a blossom on its open side. The tip of a gill touches
  // the petals without sending the swimmer head-first through the stem.
  if(p===lost){
   // Leave room in front of the small arch for both heads, including
   // when reduced motion takes the visitor straight to a stopping point.
   goal.add(P(1.112,-.064,1.968))
  }else if(this.atReef){
   const a=centre(p,this.pos),d=min(2.682,this.pos.distanceTo(p))
   goal.add(P(d*sin(a),-.217,-d*cos(a)))
   confineSwimmer(goal)
  }else if(lilies.includes(p)||p===nursery){
   const yaw=centre(p,this.pos)
   const room=p===nursery?2.731:innerWidth/innerHeight<.73?2.423:1.861
   goal.add(P(room*sin(yaw),p===nursery?.561:.118,-room*cos(yaw)))
   confineSwimmer(goal)
  }
  this.guided=course(this.pos,goal)
  this.guidedView=true
  this.velocity.setScalar(0)
  if(!this.guided.length)this.homeward=false
 }
 private pause(){
  this.deferred=undefined
  this.guided=[]
  this.homeward=false
 }
 act(action:string){
  if((action==='follow'||action==='recall'&&this.waiting)&&this.coaxed){
   this.waiting=!this.waiting
   if(this.reunited)try{localStorage.setItem('willow.mooncap.wait.1',this.waiting?'wait':'follow')}catch{}
   this.trail=[]
   this.recall=this.waiting?[]:course(this.buddy,confineSwimmer(this.pos.clone()))
   this.separated=this.recall.length>0
   if(this.waiting&&!this.homeward&&!this.reunited)this.pause()
   this.sound(this.waiting?[587,392]:[392,587,784],.015)
   return
  }
  if(action==='pause'){this.takeOver();return}
  if(this.reunited){
   if(action==='seek'){
    const p=this.choir.seek(this.pos)
    if(p)this.route(p)
    return
   }
   if(action==='free'){
    this.choir.reset()
    this.takeOver()
    return
   }
   if(action==='chorus'||action==='sing-back'){this.choir.sing();return}
   if(action==='gentle'){
    this.host.io.timing(!this.choir.gentle)
    this.host.io.cue('click')
    return
   }
  }
  if(action==='surface'||action==='back'){
   if(this.homeward)return
   this.choir.reset()
   this.homeward=true
   this.route(hatch)
   return
  }
  if(action==='sing'&&this.ready){
   this.coaxed=true
   this.pause()
   this.trail=[this.pos.clone()]
   this.reunion=0
   this.child.mesh.rotation.y=PI-centre(this.buddy,this.pos)
   this.sound([587.33,493.883,392,493.883,587.33])
  }
  if(action==='lead'||action==='visit'){
   const to=action==='visit'?nursery:this.destination
   if(to)this.route(to)
  }
 }
 private takeOver(){
  if(this.guidedView){
   this.focus=this.found=this.celebration=0
   const focus=this.cam.getWorldDirection(this.dir)
   this.yaw=atan2(focus.x,-focus.z)
   this.tilt=clamp(Math.asin(clamp(focus.y,-1,1)),-1.254,1.182)
   this.guidedView=false
   this.bloom=undefined
  }
  this.pause()
 }
 look(x:number,y:number){
  this.takeOver()
  this.yaw+=x
  this.tilt=clamp(this.tilt-y,-1.254,1.182)
 }
 // A first glimpse of the visitor's own gills in the little pool. Use
 // the same skin as the playable swimmer on both sides of the waterline.
 reflection(post:T.Vector3,f:number,t:number){
  if(!this.crossing){
   this.crossing=new Axolotl(this.art.scene,this.art.uniforms.mirror,true,false,true,this.player)
   this.crossing.mesh.name='Reflection in the tide pool'
  }
  const {mesh}=this.crossing
  mesh.visible=f>.069&&f<2.358
  const show=smooth(.309,1.038,f)
  const dip=smooth(1.169,1.95,f)
  mesh.position.copy(post)
  mesh.position.y=-.838+.731*show-1.2*dip
  mesh.position.z+=.117-.482*dip
  mesh.rotation.set(-.637+1.38*dip,-.567+3.104*dip,.015,'YXZ')
  mesh.scale.setScalar(.244*show+.024)
  this.crossing.animate(t,.298,.216,.81,smooth(1.224,1.6,f))
  this.art.uniforms.threshold.value.set(post.x,post.z,show*(1-dip))
 }
 arrive(f:number,dt=0){
  if(!this.host.still)this.time+=dt
  this.pos.copy(hatch)
  this.pos.y+=.877*(1-f)
  this.heading=centre(this.pos,lilies[0])
  this.lean=.48*(1-f)
  this.paddle=.77*(1-f)
  this.choir.update(this.time,dt,this.pos,false)
  this.render(1,f)
 }
 rise(f:number,dt=0){
  if(!this.host.still)this.time+=dt
  // The only exterior shot on the way home. Follow the swimmer to the
  // light above the hatch, then the lakeside lens takes over at the lip.
  this.pos.copy(hatch).add(P(.72*f,3.042*f,-.217*f+.352*sin(PI*f)))
  this.heading=1.243-.934*f
  this.lean=-.312-.884*smooth(0,.87,f)
  this.paddle=.847
  this.bank=.194*sin(f*PI)
  this.choir.update(this.time,dt,this.pos,false)
  this.render(.02,f,true)
 }
 private swim(dt:number,side:number,forward:number,rotate:number,vertical:number){
  const moving=side||forward||rotate||vertical
  if(moving)this.takeOver()
  const breach=this.pool.breach
  if(this.deferred&&!breach.jumping){
   const p=this.deferred
   this.deferred=undefined
   this.route(p)
  }
  const a=this.deferred?undefined:this.guided[0],v=this.velocity
  const still=this.host.still
  if(a){
   const delta=this.dir.copy(a).sub(this.pos)
   const d=delta.length()
   if(still){
    const target=this.guided.at(-1)!,here=this.pos
    if(here.distanceTo(target)>.07){
     this.yaw=this.heading=this.destination===lost?centre(target,lost):centre(here,target)
     this.tilt=clamp(pitch(here,target)*.51,-.286,.137)
    }
    this.pos.copy(target)
    this.guided=[]
    return
   }
   if(d<.004){
    this.pos.copy(a)
    this.guided.shift()
    return
   }
   delta.normalize()
   const focus=this.guided.length===1?this.destination:undefined
   const watch=focus&&this.pos.distanceTo(focus)<4.7&&!this.homeward?focus:a
   const angle=turn(this.yaw,centre(this.pos,watch))
   this.yaw+=clamp(3.67*angle,-1.421,1.421)*dt
   this.tilt+=clamp(pitch(this.pos,a)*.714-this.tilt,-dt*.674,dt*.674)
   const t=1-smooth(.66,2.17,abs(angle))
   const speed=min(4.143,.851+1.582*d)*t
   v.lerp(delta.multiplyScalar(speed),1-Math.exp(-dt*4.78))
   if(v.length()*dt>=d||d<.121){this.pos.copy(a);this.guided.shift()}
   else this.pos.addScaledVector(v,dt)
   confineSwimmer(this.pos,.54,waterline-.37)
  }else{
   this.yaw+=rotate*dt*1.896
   const dx=side*cos(this.yaw)+forward*sin(this.yaw)*cos(this.tilt)
   const dz=side*sin(this.yaw)-forward*cos(this.yaw)*cos(this.tilt)
   const dy=vertical?-.978*vertical:forward*sin(this.tilt)
   const want=this.dir.set(dx,0,dz)
   const stride=4.048/max(1,want.length())
   want.multiplyScalar(stride)
   const propel=still?1:-Math.expm1(-dt*(breach.flying?1.37:moving?5.793:6.116))
   v.x+=(want.x-v.x)*propel
   v.z+=(want.z-v.z)*propel
   if(abs(v.x)+abs(v.z)<.0001)v.x=v.z=0
   this.pos.x+=v.x*dt
   this.pos.z+=v.z*dt
   breach.advance(dt,this.pos,v,dy*3.853,vertical<0,this.heading,still)
   const before=this.pos.y
   confineSwimmer(this.pos,.54,waterline+2.24)
   if(this.pos.y>before)v.y=max(0,v.y)
  }
  const k=v.length()
  const horizontal=hypot(v.x,v.z)
  const target=horizontal>.13?atan2(v.x,-v.z):this.yaw
  const swing=turn(this.heading,target)
  this.heading+=still?swing:clamp(swing*6.871,-4.783,4.783)*dt
  const relax=still?1:-Math.expm1(-(breach.jumping?8.31:4.361)*dt)
  this.bank+=((-clamp(swing,-.584,.584)*.704)-this.bank)*relax
  const inclination=atan2(v.y,max(breach.jumping?3.47:.551,horizontal))
  this.lean+=(-clamp(inclination,-.886,.886)-this.lean)*relax
  this.paddle+=(min(k/3.346,1)-this.paddle)*relax
 }
 private respond(dt:number){
  this.prompt=max(0,this.prompt-dt)
  if(this.homeward){
   if(this.pos.distanceTo(hatch)<.172){
    this.homeward=false
    this.surface=true
    this.pos.copy(hatch)
    this.guided=[]
   }
   return
  }
  if(this.reunited)return
  if(this.light<3){
   const d=this.pos.distanceTo(lilies[this.light])
   const radius=this.guidedView?(innerWidth/innerHeight<.73?2.525:1.994):1.498
   if(d<radius){
    if(this.guidedView)this.bloom=lilies[this.light]
    this.light++;this.pulse=1;this.prompt=2.51
    this.pause()
    this.sound([notes[this.light-1],notes[this.light],notes[this.light]*1.5])
    if(this.light===3)this.host.io.cue('chime',2)
   }
  }else if(this.ready&&this.guided.length){
   this.pause()
   this.sound([987.77,784],.015)
  }else if(this.coaxed&&!this.waiting&&!this.separated&&this.pos.distanceTo(nursery)<3.067&&this.buddy.distanceTo(nursery)<2.83){
   this.reunited=true;this.reunion=0
   this.pause()
   this.sound([293.66,392,493.88,587.33,784,987.77])
   this.host.io.cue('star',2)
  }
 }
 private follow(dt:number){
  if(!this.coaxed)return
  this.reunion+=dt
  const line=this.trail,buddy=this.buddy
  if(this.waiting){
   const face=PI-centre(buddy,this.pos)
   this.child.mesh.rotation.y+=turn(this.child.mesh.rotation.y,face)*(this.host.still?1:1-Math.exp(-dt*2.389))
   return
  }
  if(this.separated){
   const waypoint=this.recall[0],gap=waypoint.distanceTo(buddy)
   const face=PI-centre(buddy,waypoint)
   this.child.mesh.rotation.y+=turn(this.child.mesh.rotation.y,face)*(this.host.still?1:1-Math.exp(-dt*4.612))
   const close=this.recall.length===1&&buddy.distanceTo(this.pos)<1.51
   if(!close&&gap>.006){
    buddy.lerp(waypoint,this.host.still?1:min(1,dt*5.879/gap))
    confineSwimmer(buddy,.403)
   }
   if(close||buddy.distanceTo(waypoint)<.061)this.recall.shift()
   if(this.recall.length)return
   if(buddy.distanceTo(confineSwimmer(this.pos.clone()))>1.663){
    this.recall=course(buddy,confineSwimmer(this.pos.clone()))
    if(this.recall.length)return
   }
   this.separated=false
  }
  // Follow an actual wake around the roots rather than steering directly
  // through bark. Stop short of the player's moving tail.
  if(!line.length||line.at(-1)!.distanceToSquared(this.pos)>.051)line.push(this.pos.clone())
  if(line.length>38)line.shift()
  const family=!this.remembering&&this.pos.distanceTo(nursery)<3.112
  const p=line[0]
  const a=this.heading
  const side=this.side.set(cos(a),0,sin(a)).multiplyScalar(-.969)
  // Swim beside the tail, following the turns just behind the player.
  const target=family?nursery.clone().add(P(-.261,.271+.11*sin(this.time),.433)):
   confineSwimmer(p.clone().add(side).add(P(0,.067,0)),.413)
  const d=target.distanceTo(buddy)
  const speed=family?2.462:max(1.041,min(5.68,d*3.297+this.paddle*3.69))
  if(d>.002){
   buddy.lerp(target,this.host.still?1:min(1,dt*speed/d))
   confineSwimmer(buddy,.403)
  }
  if(line.length>1&&(d<.31||line.length>5))line.shift()
  const separation=buddy.clone().sub(this.pos)
  if(separation.length()<.89){
   buddy.copy(this.pos).addScaledVector(separation.normalize(),.89)
   confineSwimmer(buddy,.36)
  }
  const yaw=family||this.paddle<.18?PI-centre(buddy,this.pos):PI-this.heading
  this.child.mesh.rotation.y+=turn(this.child.mesh.rotation.y,yaw)*(this.host.still?1:min(1,5.44*dt))
 }
 frame(dt:number,side:number,forward:number,rotate:number,vertical:number){
  if(!this.host.still)this.time+=dt
  this.pool.breach.tick(dt,this.host.still)
  this.swim(dt,side,forward,rotate,vertical)
  this.follow(dt)
  this.respond(dt)
  this.choir.update(this.time,dt,this.pos,this.reunited&&!this.homeward)
  this.render(dt,1)
 }
 private render(dt:number,entry:number,returning=false){
  const {pos,time:t,cam,player,child}=this
  const compact=innerWidth/innerHeight<.73
  if(cam.aspect!==innerWidth/innerHeight){
   cam.aspect=innerWidth/innerHeight;cam.fov=compact?77:61;cam.updateProjectionMatrix()
  }
  const factor=this.host.still?1:-Math.expm1(-dt*3.07)
  const wait=this.coaxed&&!this.reunited?1-smooth(.25,1.987,this.reunion):0
  const found=this.guidedView&&(!this.coaxed&&this.light===3||wait>0)
   ?(1-smooth(2.91,5.44,pos.distanceTo(lost)))*(this.coaxed?wait:1):0
  this.found+=(found-this.found)*factor
  const sing=this.choir.focus
  const active=this.atReef&&this.guidedView&&this.reunited&&!this.homeward
  if(sing)this.reef.copy(sing)
  this.focus+=((active?1-smooth(3.131,5.316,pos.distanceTo(this.reef)):0)-this.focus)*factor
  this.answered+=((this.choir.answering?1:0)-this.answered)*factor
  const watch=!this.atReef&&!sing&&this.reunited&&!this.homeward&&this.guidedView?1-smooth(3.11,4.31,pos.distanceTo(nursery)):0
  this.celebration+=(watch-this.celebration)*factor
  const arc=this.pool.breach.arch
  const lift=smooth(6.371,8.61,pos.y)
  const tilt=mix(this.tilt,-.113+.033*this.velocity.y,this.host.still?0:.461*lift)
  const dir=this.dir.set(sin(this.yaw)*cos(tilt),sin(tilt),-cos(this.yaw)*cos(tilt))
  // The swimmer's eyes stay at its true position. The lens never trails
  // the character during free swimming, a jump or a guided journey.
  const eye=pos.clone().add(P(0,.051,0))
  const goal=eye.clone().addScaledVector(dir,2.418)
  if(this.bloom)goal.copy(this.bloom).add(P(0,-.177,0))
  goal.lerp(lost,this.found)
  goal.lerp(nursery,this.celebration)
  goal.lerp(this.reef,this.focus)
  goal.y+=this.focus*(.237+1.484*this.answered)
  const entryShot=1-smooth(.171,.982,entry)
  const external=returning||entryShot>.001
  if(returning){
   const length=compact?1.346:1
   eye.copy(hatch).add(P(2.263*length-.201*entry,.811+.491*entry,1.41*length-.162*entry))
   goal.copy(pos).add(P(-.198,-.112-.381*entry,.076))
  }else if(external){
   // Move from the last glimpse of the tail to eye level. Pass over the
   // top of the gills before easing the camera down to the waterline.
   const f=entryShot
   eye.add(P((compact?2.883:2.192)*f,.81*smooth(0,.423,f),1.899*f))
   goal.lerp(pos.clone().add(P(.027,-.171,.213)),f)
  }
  cam.position.copy(eye)
  this.former.copy(cam.quaternion)
  cam.lookAt(goal)
  if(!external&&!this.host.still&&dt<.1&&this.guidedView&&cam.quaternion.angleTo(this.former)>dt*1.55){
   cam.quaternion.copy(this.former.rotateTowards(cam.quaternion,dt*1.55))
  }
  cam.updateMatrixWorld()
  this.pulse=max(0,this.pulse-dt*.691)
  player.mesh.visible=returning||entryShot>.163
  if(player.mesh.visible){
   player.mesh.position.copy(pos)
   player.mesh.position.y+=.034*sin(1.541*t)-(returning?0:.517*(1-entryShot))
   player.mesh.rotation.set(this.lean,PI-this.heading,this.bank,'YXZ')
   player.mesh.scale.setScalar(compact?.276:.317)
   player.gesture(0,0,.091,.26)
   player.animate(t*1.13,this.paddle,.073*sin(PI*this.pulse),.319)
  }
  this.hands(cam,t,this.paddle,arc,returning?0:smooth(.693,1,entry))
  child.mesh.scale.setScalar(.246+this.found*(this.coaxed?.023:.073))
  child.mesh.position.copy(this.buddy)
  child.mesh.position.y+=.061*sin(t*2.113)
  if(!this.coaxed)child.mesh.rotation.y=mix(.392,PI-centre(this.buddy,cam.position),this.found)+.106*sin(.811*t)
  child.animate(t*1.537,this.waiting?.074:this.separated?.93:.22+this.paddle*.84,.039*sin(t*2.34),this.coaxed?.63:.137)
  this.hatchlings.forEach((baby,i)=>{
   const a=i*2.417+.418*t,r=1.061+.071*i
   baby.mesh.position.copy(nursery).add(P(r*sin(a),-.493+.127*sin(a*3.17+i),r*cos(a)))
   baby.mesh.rotation.y=a+PI*.5
   baby.animate(t*1.94+i,.657,.051,.427)
  })
  const target=this.ready?undefined:this.guided[0]??this.destination
  this.pool.update(t,pos,target,this.light,this.host.still?1:dt,this.reunited)
 }
 reflect(lake:Lake){this.pool.lake.view(this.cam,lake)}
 dispose(){this.pool.dispose();this.air.dispose()}
}

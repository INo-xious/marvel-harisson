import * as T from 'three'
import {clamp,smooth,mix} from '../geo'
import {P} from '../world/mesh'
import {tap} from '../rooms/fittings'
import type {Living} from '../living/village'
import {Axolotl} from './axolotl'
import type {CavernPaint} from './pigment'
import {button,type Panel} from './line'
import {hatch,lilies,nursery,lost,course,confineSwimmer} from './channels'
import {Flooded} from './flooded'

const {PI,atan2,abs,min,max,cos,sin,hypot}=Math
const turn=(from:number,to:number)=>atan2(sin(to-from),cos(to-from))
const centre=(o:T.Vector3,to:T.Vector3)=>atan2(to.x-o.x,o.z-to.z)
const pitch=(o:T.Vector3,to:T.Vector3)=>atan2(to.y-o.y,hypot(o.x-to.x,o.z-to.z))
const childStart=lost.clone().add(P(0,-.152,-.147))
const notes=[392,493.883,587.33,784]

export class Garden{
 readonly cam=new T.PerspectiveCamera(61,1,.043,80)
 readonly scene:T.Scene
 private pool:Flooded
 private player:Axolotl
 private child:Axolotl
 private hatchlings:Axolotl[]=[]
 private pos=hatch.clone()
 private velocity=P()
 private buddy=childStart.clone()
 private dir=P()
 private trail:T.Vector3[]=[]
 private guided:T.Vector3[]=[]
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
 private shoulder=0
 private found=0
 private side=P()
 private companion=0
 private guidedView=false
 get returning(){return this.homeward}
 get ashore(){return this.surface}
 get stamp(){
  return [this.light,this.coaxed,this.reunited,this.ready,this.guided.length>0,this.homeward,this.prompt>0,this.remembering].join('.')
 }
 get panel():Panel{
  if(this.homeward)return ['',button('pause','Stay below'),'Swimming back to the tide pool.']
  if(this.guided.length)return ['',button('pause','Swim freely'),this.coaxed?'The little one is following.':'Follow the golden lights.']
  if(this.reunited){
   if(this.remembering)return ['',button('visit','Visit the nursery'),'Your little friend remembers you.']
   return ['The nursery',button('surface','Swim up together'),'A crystal lily has put out a new shoot.']
  }
  if(this.coaxed)return ['',button('lead','Lead it home'),'Follow the lights back to the nursery.']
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
  if(this.reunited)return this.guided.length?nursery:undefined
  if(this.coaxed)return nursery
  if(this.light===3)return lost
  return lilies[this.light]
 }
 constructor(private art:CavernPaint,private host:Living,public reunited:boolean){
  this.pool=new Flooded(art)
  this.scene=this.pool.scene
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
 start(){
  this.pos.copy(hatch)
  this.velocity.setScalar(0)
  this.heading=centre(this.pos,lilies[0])
  this.yaw=this.heading;this.tilt=-.137
  this.lean=this.bank=this.paddle=this.shoulder=this.found=this.companion=this.prompt=this.pulse=0
  this.homeward=this.surface=false
  this.guided=[]
  this.guidedView=false
  this.celebration=0
  this.remembering=this.reunited
  this.light=this.reunited?3:this.light
  this.coaxed=this.reunited
  this.trail=[]
  this.reunion=0
  if(this.reunited)this.buddy.copy(this.pos).add(P(1.1,-.136,.12))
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
  const goal=p.clone()
  // Approach a blossom on its open side. The tip of a gill touches
  // the petals without sending the swimmer head-first through the stem.
  if(p===lost){
   // Leave room in front of the small arch for both heads, including
   // when reduced motion takes the visitor straight to a stopping point.
   goal.add(P(1.112,-.064,1.968))
  }else if(lilies.includes(p)||p===nursery){
   const yaw=centre(this.pos,p)
   const room=p===nursery?1.297:.937
   goal.add(P(room*cos(yaw),p===nursery?.353:-.072,room*sin(yaw)))
   confineSwimmer(goal)
  }
  this.guided=course(this.pos,goal)
  this.guidedView=true
  this.velocity.setScalar(0)
  if(!this.guided.length)this.homeward=false
 }
 private pause(){
  this.guided=[]
  this.homeward=false
 }
 act(action:string){
  if(action==='pause'){this.pause();return}
  if(action==='surface'||action==='back'){
   if(this.homeward)return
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
 look(x:number,y:number){
  this.pause()
  this.guidedView=false
  this.yaw+=x
  this.tilt=clamp(this.tilt-y,-.956,.923)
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
 arrive(f:number){
  this.pos.y=hatch.y+.877*(1-f)
  this.heading=centre(this.pos,lilies[0])
  this.lean=.48*(1-f)
  this.paddle=.77*(1-f)
  this.render(1,f)
 }
 rise(f:number){
  this.pos.y=hatch.y+1.32*f
  this.lean=-.81*f
  this.paddle=.69
  this.render(.02,1-.782*f)
 }
 private swim(dt:number,side:number,forward:number,rotate:number,vertical:number){
  const moving=side||forward||rotate||vertical
  if(moving){this.pause();this.guidedView=false}
  const a=this.guided[0],v=this.velocity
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
   confineSwimmer(this.pos)
  }else{
   this.yaw+=rotate*dt*1.896
   const dx=side*cos(this.yaw)+forward*sin(this.yaw)*cos(this.tilt)
   const dz=side*sin(this.yaw)-forward*cos(this.yaw)*cos(this.tilt)
   const dy=-vertical*.932+forward*sin(this.tilt)
   const want=this.dir.set(dx,dy,dz)
   want.multiplyScalar(3.486/max(1,want.length()))
   v.lerp(want,still?1:1-Math.exp(-dt*(moving?5.3:7.311)))
   if(v.lengthSq()<.000001)v.setScalar(0)
   this.pos.addScaledVector(v,dt)
   confineSwimmer(this.pos)
  }
  const k=v.length()
  const horizontal=hypot(v.x,v.z)
  const target=horizontal>.13?atan2(v.x,-v.z):this.yaw
  const swing=turn(this.heading,target)
  this.heading+=still?swing:clamp(swing*6.871,-4.783,4.783)*dt
  const relax=still?1:1-Math.exp(-4.361*dt)
  this.bank+=((-clamp(swing,-.584,.584)*.704)-this.bank)*relax
  this.lean+=(-clamp(atan2(v.y,max(.551,horizontal)),-.794,.794)-this.lean)*relax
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
   if(d<1.326){
    this.light++;this.pulse=1;this.prompt=2.51
    this.pause()
    this.sound([notes[this.light-1],notes[this.light],notes[this.light]*1.5])
    if(this.light===3)this.host.io.cue('chime',2)
   }
  }else if(this.ready&&this.guided.length){
   this.pause()
   this.sound([987.77,784],.015)
  }else if(this.coaxed&&this.pos.distanceTo(nursery)<1.762&&this.buddy.distanceTo(nursery)<2.76){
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
  // Follow an actual wake around the roots rather than steering directly
  // through bark. Stop short of the player's moving tail.
  if(!line.length||line.at(-1)!.distanceToSquared(this.pos)>.051)line.push(this.pos.clone())
  if(line.length>38)line.shift()
  const family=this.reunited&&!this.remembering&&this.pos.distanceTo(nursery)<2.861
  const p=line[0]
  const a=this.heading
  const side=this.side.set(cos(a),0,sin(a)).multiplyScalar(-.969)
  // Swim beside the tail, following the turns just behind the player.
  const target=family?nursery.clone().add(P(-.261,.174+.11*sin(this.time),.433)):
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
  this.swim(dt,side,forward,rotate,vertical)
  this.follow(dt)
  this.respond(dt)
  this.render(dt,1)
 }
 private render(dt:number,entry:number){
  const {pos,time:t,cam,player,child}=this
  const compact=innerWidth/innerHeight<.73
  if(cam.aspect!==innerWidth/innerHeight){
   cam.aspect=innerWidth/innerHeight;cam.fov=compact?77:61;cam.updateProjectionMatrix()
  }
  const dir=this.dir.set(sin(this.yaw)*cos(this.tilt),sin(this.tilt),-cos(this.yaw)*cos(this.tilt))
  const k=compact?1.154:1
  const factor=this.host.still?1:1-Math.exp(-dt*2.73)
  const wait=this.coaxed&&!this.reunited?1-smooth(.25,1.987,this.reunion):0
  const found=this.guidedView&&(!this.coaxed&&this.light===3||wait>0)
   ?(1-smooth(2.592,5.44,pos.distanceTo(lost)))*(this.coaxed?wait:1):0
  this.found+=(found-this.found)*factor
  this.companion+=((this.coaxed&&(!this.reunited||this.remembering)?1:0)-this.companion)*factor
  const watch=this.reunited&&!this.homeward&&this.guidedView?1-smooth(1.91,3.9,pos.distanceTo(nursery)):0
  this.celebration+=(watch-this.celebration)*factor
  this.shoulder+=((-.17-this.companion*.217-this.found*1.723-this.celebration*1.257)-this.shoulder)*factor
  const right=P(cos(this.yaw),0,sin(this.yaw))
  const eye=pos.clone().addScaledVector(dir,-(2.879-.844*this.found)*k).addScaledVector(right,this.shoulder)
  eye.y=clamp(eye.y+1.106+.966*this.celebration+.823*(1-entry)-this.found*.491,.353,6.919)
  cam.position.copy(eye)
  const goal=pos.clone().addScaledVector(dir,1.141)
  goal.y+=.576+.263*(1-entry)
  goal.addScaledVector(right,-.093-this.companion*.457)
  goal.lerp(lost,this.found*.888)
  goal.lerp(nursery,this.celebration*.902)
  this.former.copy(cam.quaternion)
  cam.lookAt(goal)
  if(!this.host.still&&dt<.1&&this.guidedView&&cam.quaternion.angleTo(this.former)>dt*1.55){
   cam.quaternion.copy(this.former.rotateTowards(cam.quaternion,dt*1.55))
  }
  cam.updateMatrixWorld()
  this.pulse=max(0,this.pulse-dt*.691)
  player.mesh.position.copy(pos)
  player.mesh.position.y+=.034*sin(1.541*t)
  player.mesh.rotation.set(this.lean,PI-this.heading,this.bank,'YXZ')
  const size=mix(.214,.31,smooth(0,.71,entry))*(compact?.864:1)
  player.mesh.scale.setScalar(size)
  player.animate(t*1.13,this.paddle,.073*sin(3.14159*this.pulse),this.pulse)
  child.mesh.scale.setScalar(.246+this.found*(this.coaxed?.033:.194))
  child.mesh.position.copy(this.buddy)
  child.mesh.position.y+=.061*sin(t*2.113)
  if(!this.coaxed)child.mesh.rotation.y=mix(.392,PI-centre(this.buddy,cam.position),this.found)+.106*sin(.811*t)
  child.animate(t*1.537,.22+this.paddle*.84,.039*sin(t*2.34),this.coaxed?.63:.137)
  this.hatchlings.forEach((baby,i)=>{
   const a=i*2.417+.418*t,r=1.061+.071*i
   baby.mesh.position.copy(nursery).add(P(r*sin(a),-.493+.127*sin(a*3.17+i),r*cos(a)))
   baby.mesh.rotation.y=a+PI*.5
   baby.animate(t*1.94+i,.657,.051,.427)
  })
  const target=this.ready?undefined:this.guided[0]??this.destination
  this.pool.update(t,pos,target,this.light,this.host.still?1:dt,this.reunited)
 }
 dispose(){this.pool.dispose()}
}

import * as T from 'three'
import {tap} from '../rooms/fittings'
import {P} from '../world/mesh'
import {Rod} from '../play/rig'
import {GlassfinRun} from './glassfin-run'
import {Swimmer} from '../play/swimmers'
import {Angling,biteDelay,castDuration,castingField} from '../play/angling'
import {clamp,smooth} from '../geo'
import {bite} from './path'
import type {Living} from '../living/village'
import type {CavernPaint} from './pigment'
import type {Trail} from './trail'

const {sin,PI}=Math
const fragment=/* glsl */`
varying vec3 paint,n,p;
uniform float mirror,shine,phase;
void main(){
 if(mirror>.5&&p.y<0.)discard;
 vec3 N=normalize(n),V=normalize(cameraPosition-p);
 float fringe=pow(1.-abs(dot(N,V)),2.);
 float pearl=clamp(paint.g*1.21,0.,1.);
 float glint=smoothstep(.027,.31,paint.r-paint.b);
 vec3 c=mix(vec3(.021,.033,.227),vec3(.105,.94,1.26),pearl);
 c=mix(c,vec3(1.32,.787,.23),glint);
 c=mix(c,vec3(.71,.438,1.),clamp((paint.b-paint.g)*3.,0.,1.));
 c+=.45*fringe*vec3(.32,.899,1.);
 c*=.843+.23*dot(N,normalize(vec3(.3,.86,.26)))+.041*sin(phase);
 c*=1.+1.28*(1.-smoothstep(-.209,.014,p.y));
 if(paint.b<.037)c=vec3(.005,.008,.021);
 gl_FragColor=vec4(c,shine);
}`

export function glassfin(art:CavernPaint,group:T.Group){
 const f=new Swimmer(3,{art:art.w.art,own:m=>m,group})
 const mat=f.mesh.material as T.ShaderMaterial
 mat.fragmentShader=fragment
 mat.uniforms.mirror=art.uniforms.mirror
 mat.uniforms.shine={value:1}
 f.mesh.name='Glassfin'
 f.mesh.visible=false
 return f
}

function tackle(art:CavernPaint){
 const root=new T.Group()
 root.name='Fishing at the limestone edge'
 art.scene.add(root)
 root.visible=false
 const rod=new Rod({group:root,camera:art.camera,own:r=>r},art.light)
 return {root,rod}
}
export type Fishing='idle'|'calling'|'cast'|'wait'|'bite'|'fight'|'missed'|'lifting'|'caught'|'release'
const lineOut=['wait','bite','fight','lifting','caught','release']
export class Glassfin{
 private shoal:Swimmer[]=[]
 private tackle
 private age=0
 private time=0
 readonly game:Angling
 private run=P()
 private courses=Array.from({length:GlassfinRun.count},(_,i)=>new GlassfinRun(i))
 private castFrom=P()
 private reelAngle=0
 private raised=0
 private ray=new T.Raycaster()
 private uv=new T.Vector2()
 private level=new T.Plane(P(0,1,0),0)
 private lineEnd=P()
 private float=bite.clone()
 private pet=P()
 private active=-1
 private entry=P()
 private angle=new T.Quaternion()
 private offering?:T.Vector3
 private still=false
 state:Fishing='idle'
 get playing(){return this.state!=='idle'}
 get wearing(){return this.playing&&this.host.pocket.goggles}
 constructor(private art:CavernPaint,private host:Living,private trail:Trail){
  this.game=new Angling(host.io.timing())
  const group=new T.Group()
  group.name='Glassfin shoal'
  art.scene.add(group)
  for(const course of this.courses){
   const swimmer=glassfin(art,group)
   swimmer.mesh.scale.setScalar(course.size)
   this.shoal.push(swimmer)
  }
  this.tackle=tackle(art)
  this.frame(0)
 }
 private go(state:Fishing){
  this.age=0;this.state=state
 }
 private ready(){
  this.letGo()
  this.go('cast')
  this.art.uniforms.hook.value.z=-1
 }
 private play(hz:number,volume=.031,delay=0){
  if(this.host.sound())tap(this.host.audio(),hz,1.29,volume,delay)
 }
 private get camera(){return this.art.camera}
 call(){
  if(this.playing)return
  this.trail.fish(true)
  this.offering=undefined
  this.go('calling')
  this.still=this.host.still
  this.game.reset()
  this.game.gentle=this.host.io.timing()
  this.game.choose(1)
  this.float.copy(bite)
  if(!this.still)this.art.wave(this.camera.position)
  this.play(659.25);this.play(392,.028,.36);this.play(523.25,.026,.78)
 }
 aimed(){
  if(this.state==='missed')this.go('cast')
 }
 private spot(){
  const {x,y}=this.game
  const nx=castingField(innerWidth,innerHeight).project(x)*2/innerWidth-1
  this.ray.setFromCamera(this.uv.set(nx,1-y*2),this.camera)
  if(!this.ray.ray.intersectPlane(this.level,this.float))this.float.copy(bite)
  this.float.x=clamp(this.float.x,-8.647,-4.329)
  this.float.z=clamp(this.float.z,-.364,5.042)
 }
 cast(){
  if(this.state!=='cast'&&this.state!=='missed')return
  this.spot()
  let best=Infinity
  this.courses.forEach((course,i)=>{
   const d=course.position.distanceToSquared(this.float)
   if(course.opacity>.88&&d<best){best=d;this.active=i}
  })
  if(this.active===-1)return
  this.courses[this.active].take(this.float)
  this.castFrom.copy(this.tackle.rod.buoy.position)
  this.game.cast(3)
  this.go('wait')
  this.host.io.cue('cast')
 }
 retrieve(){
  if(this.state!=='wait')return
  this.game.reset('retrieved')
  this.ready()
  this.host.io.cue('reel')
 }
 lift(){
  if(this.state!=='bite')return
  this.game.hook()
  this.go('fight')
  this.host.io.cue('splash')
 }
 reel(){
  if(!this.game.reeling)this.host.io.cue('reel')
  this.game.reel()
 }
 release(offer?:T.Vector3){
  if(this.state!=='caught')return
  this.offering=offer
  if(offer)this.trail.focus(offer,1.67)
  this.go('release')
  this.entry.copy(this.shoal[this.active].mesh.position)
  this.angle.copy(this.shoal[this.active].mesh.quaternion)
  this.host.io.cue('page')
 }
 private letGo(){
  this.courses[this.active]?.leave(!!this.offering,this.still)
  this.active=-1
 }
 stop(){
  if(!this.playing)return
  this.trail.fish(false)
  this.letGo()
  this.game.reset()
  this.go('idle')
  this.art.uniforms.hook.value.z=-1
  this.tackle.rod.aim.visible=false
 }
 frame(dt:number){
  this.still=this.host.still
  this.age+=dt
  if(!this.still)this.time+=dt
  const still=this.still,game=this.game
  const delay=castDuration+biteDelay[3]
  if(this.state==='calling'&&this.trail.ready&&this.age>(still?.277:1.75))this.ready()
  if(this.state==='cast'||this.state==='missed'){
   this.spot()
   this.art.uniforms.hook.value.set(this.float.x,this.float.z,still?.28:this.time*.64)
  }
  if(['wait','bite','fight'].includes(this.state)){
   game.tick(dt)
   if(game.phase==='bite'&&this.state==='wait'){
    this.go('bite');this.host.io.cue('bell',5);this.play(886,.024);this.play(1174,.021,.098)
   }else if(game.phase==='idle'){
    this.letGo()
    this.go('missed')
    this.host.io.cue('splash')
   }else if(game.phase==='landed'){
    this.go('lifting')
    this.entry.copy(this.shoal[this.active].mesh.position)
    this.angle.copy(this.shoal[this.active].mesh.quaternion)
    this.host.io.cue('splash')
   }
  }
  if(this.state==='lifting'&&(still||this.age>1.11)){
   this.go('caught')
   this.host.collect('glassfin-scale','Glassfin scale','A little opal scale left in the line when a glassfin took the bait in Mooncap Hollow.')
   this.play(784);this.play(987.77,.025,.187)
  }
  if(this.state==='release'&&(still||this.age>1.395)){
   this.host.io.cue('splash');this.stop()
  }
  const a=this.age,s=this.state,t=this.time
  const casting=s==='wait'&&game.phase==='cast'
  const cast=casting&&!still?clamp(a/castDuration):1
  const drawn=s==='wait'?smooth(.091,delay,a):1
  const hooked=s==='lifting'||s==='caught'||s==='release'
  const active=lineOut.includes(s)
  const fight=s==='fight'
  const landing=s==='lifting'&&!still?smooth(0,1.11,a):1
  const release=s==='release'?smooth(0,1.395,a):0
  const {rod,root}=this.tackle
  const cam=this.camera
  const raising=this.playing&&s!=='release'
  this.raised=still?Number(raising):clamp(this.raised+(raising?dt*.812:-dt*2.156))
  root.visible=this.raised>.001
  const power=fight?game.tension:0
  if(game.reeling&&!still)this.reelAngle+=dt*8.4
  this.run.copy(this.float)
  if(fight){
   const pull=smooth(0,1,game.pull)
   this.run.x+=(-8.568-this.float.x)*pull
   this.run.z+=(still?0:.299*sin(4.68*a)*smooth(0,.47,a)*(1-.61*pull))-(this.float.z-bite.z)*pull*.716
  }
  if(root.visible){
   const free=s==='cast'||s==='missed',bob=rod.buoy
   const tip=rod.hold(casting,cast,power,still?0:power*.019*sin(t*9),hooked?landing*(1-release):0,this.reelAngle,1-smooth(.164,1,this.raised))
   rod.target(this.float,free,t)
   bob.visible=!hooked
   if(!active){
    bob.position.copy(tip)
    bob.position.y-=.68
    bob.position.z+=.063*sin(t*2.73)
   }else{
    const sinking=fight?1:s==='bite'?(still?1:smooth(0,.19,a)):0
    bob.position.copy(this.castFrom).lerp(this.run,cast)
    bob.position.y+=1.167*sin(PI*cast)+.018+.014*sin(t*4.25)-sinking*(.128+.069*sin(t*16.41))
    if(cast===1)this.art.uniforms.hook.value.set(this.run.x,this.run.z,still?.31:fight||s==='bite'?2.11*a:a-.529)
   }
   bob.rotation.z=.085*sin(t*4.33)+(fight?.66:0)
  }
  const show=clamp(1.041/Math.max(.34,cam.aspect),1.49,3.079)
  if(hooked)this.pet.copy(cam.localToWorld(P(.053,.046,-show)))
  const lenses=this.art.uniforms.glasses
  const clear=this.wearing?1:0
  lenses.value+= (clear-lenses.value)*(still?1:-Math.expm1(-dt*5.39))
  this.shoal.forEach((f,i)=>{
   const m=f.mesh,course=this.courses[i],size=course.size
   const shine=(m.material as T.ShaderMaterial).uniforms.shine
   m.scale.setScalar(size)
   let bend=.574
   const selected=active&&i===this.active
   if(!selected){
    course.cruise(t,still?0:dt)
    shine.value=course.visibility(lenses.value)
   }else if(hooked){
    shine.value=1
    if(s==='release'){
     course.position.copy(this.entry).lerp(this.offering??this.float,release)
     course.position.y+=.194*sin(release*PI)+(this.offering?.032:-.37)*release
     if(this.offering)m.scale.setScalar(size+(.424-size)*release)
     course.attitude.copy(this.angle).slerp(new T.Quaternion().setFromEuler(new T.Euler(0,.31,-.53,'YXZ')),release)
    }else{
     course.position.copy(this.entry).lerp(this.pet,landing)
     course.position.y+=.352*sin(PI*landing)+.019*sin(3.59*t)*landing
     const q=cam.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(P(0,0,1),.246+.036*sin(t*2)))
     course.attitude.copy(this.angle).slerp(q,landing)
    }
    bend=s==='caught'?.29:.814
   }else{
    this.run.y=-.142+.038*sin(12*t)+(fight?.059*game.pull:0)
    course.approach(this.run,drawn,dt,still,fight,a)
    const faint=course.visibility(lenses.value)
    shine.value=faint+(1-faint)*smooth(.61,1,drawn)
    bend+=.43*drawn+(fight?.583*game.tension:0)
   }
   m.visible=shine.value>.012
   m.position.copy(course.position)
   m.quaternion.copy(course.attitude)
   f.bend(t*(selected&&s==='caught'?4.146:7.619)+i,bend,hooked&&selected?1:0)
  })
  if(root.visible){
   const end=hooked?this.shoal[this.active].mesh.localToWorld(this.lineEnd.set(.482,0,0)):this.lineEnd.copy(rod.buoy.position)
   if(!hooked)end.y+=.147
   rod.thread(end,hooked?.014:fight?.054*(1-power):!active?.01:.054+.174*sin(PI*cast))
  }
 }
}

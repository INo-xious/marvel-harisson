import * as T from 'three'
import {tap} from '../rooms/fittings'
import {P,Brush,rgb} from '../world/mesh'
import {Swimmer} from '../play/swimmers'
import {Angling,biteDelay,castDuration,castingField} from '../play/angling'
import {clamp,smooth} from '../geo'
import {bite} from './path'
import type {Living} from '../living/village'
import type {CavernPaint} from './pigment'
import type {Trail} from './trail'

const {sin,cos,atan2,PI}=Math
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
 const pole=new Brush(),float=new Brush(),root=new T.Group()
 const tip=P(-.153,.831,-1.15),a=P(.096,.01,-.107)
 pole.limb('#83382b',[P(.138,-.219,.17),a,P(.046,.361,-.494),P(-.043,.65,-.862),tip],
   [.037,.03,.021,.014,.006],8,.01,.01,.02)
 for(let i=0;i<8;i++)pole.bar(i%2?'#ffbf61':'#341e36',P(.096-.0017*i,.01+.013*i,-.107-.014*i),
   P(.096-.0017*(i+1),.01+.013*(i+1),-.107-.014*(i+1)),.034,.034,8)
 pole.bar('#eab44b',P(-.044,.649,-.86),P(-.055,.668,-.881),.018,.018,6)
 pole.ring('#dc923f',tip.x,tip.y,tip.z,.013)
 const rod=pole.end(art.light,root,'Bamboo',false)!
 float.rock(rgb('#ff683a',1.49),0,.058,0,.069,.096,.069,undefined,1)
 float.pole('#fcf7b7',0,.067,0,.071,.034,12)
 float.bar('#f8c161',P(0,-.117,0),P(0,.217,0),.014)
 float.rock(rgb('#ffe79a',1.43),0,.208,0,.029)
 const bob=float.end(art.light,root,'Cork',false)!
 const g=new T.BufferGeometry()
 const points=new T.Float32BufferAttribute(new Float32Array(3*15),3)
 g.setAttribute('position',points)
 const line=new T.Line(g,new T.LineBasicMaterial({color:'#ffe7ab',transparent:true,opacity:.71}))
 line.renderOrder=4;line.frustumCulled=false
 root.name='Fishing at the limestone edge'
 root.add(line);root.visible=false;art.scene.add(root)
 const thread=(from:T.Vector3,to:T.Vector3,sag:number)=>{
  for(let i=0;i<15;i++){
   const f=i/14,q=from.clone().lerp(to,f)
   points.setXYZ(i,q.x,q.y-sag*4*f*(1-f),q.z)
  }
  points.needsUpdate=true
 }
 return {root,bob,rod,tip,thread}
}
export type Fishing='idle'|'calling'|'cast'|'wait'|'bite'|'fight'|'missed'|'lifting'|'caught'|'release'
const lineOut=['wait','bite','fight','lifting','caught','release']
export class Glassfin{
 private shoal:Swimmer[]=[]
 private tackle
 private age=0
 private time=0
 readonly game:Angling
 private urgent=false
 private run=P()
 private origin=P()
 private float=bite.clone()
 private pet=P()
 private active=0
 private entry=P()
 private angle=new T.Quaternion()
 private offering?:T.Vector3
 private still=false
 state:Fishing='idle'
 get playing(){return this.state!=='idle'}
 constructor(private art:CavernPaint,private host:Living,private trail:Trail){
  this.game=new Angling(host.io.timing())
  const group=new T.Group()
  group.name='Glassfin shoal'
  art.scene.add(group)
  for(let i=0;i<5;i++)this.shoal.push(glassfin(art,group))
  this.tackle=tackle(art)
 }
 private go(state:Fishing){
  this.age=0;this.state=state
 }
 private ready(){
  this.go('cast')
  this.art.uniforms.hook.value.z=-1
 }
 private play(hz:number,volume=.031,delay=0){
  if(this.host.sound())tap(this.host.audio(),hz,1.29,volume,delay)
 }
 private get camera(){return this.art.camera}
 call(){
  if(this.playing)return
  this.trail.halt()
  this.trail.focus(bite.clone().add(P(.14,.096,0)),1.412)
  this.offering=undefined
  this.go('calling')
  this.still=this.host.still
  this.game.reset()
  this.game.gentle=this.host.io.timing()
  this.game.choose(1)
  this.time=0
  this.float.copy(bite)
  if(!this.still)this.art.wave(this.camera.position)
  this.play(659.25);this.play(392,.028,.36);this.play(523.25,.026,.78)
 }
 choose(direction:number){
  if(this.game.phase!=='idle')return
  this.game.choose(this.game.lane+direction)
  this.go('cast')
  this.host.io.cue('click')
 }
 aim(x:number,y:number){
  if(this.game.phase!=='idle'||y<innerHeight*.37)return
  this.game.aim(castingField(innerWidth,innerHeight).unproject(x),y/innerHeight)
  this.go('cast')
 }
 private spot(){
  const {x,y}=this.game
  this.float.set(bite.x+(.58-y)*6.1,0,bite.z+(x-.5)*4.25)
 }
 toggle(){
  this.game.switchTiming()
  this.host.io.timing(this.game.gentle)
  this.host.io.cue('click')
 }
 cast(){
  if(this.state!=='cast'&&this.state!=='missed')return
  this.spot()
  this.trail.focus(this.float,1.066)
  let best=Infinity
  this.shoal.forEach(({mesh},i)=>{
   const d=mesh.position.distanceTo(this.float)
   if(d<best){best=d;this.active=i}
  })
  this.origin.copy(this.shoal[this.active].mesh.position)
  // The glassfin uses the moon koi's pull and bite timing. The chime
  // only calls the shoal. All decisions on the line belong to Angling.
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
  this.urgent=false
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
 stop(){
  if(!this.playing)return
  this.game.reset()
  this.go('idle')
  this.art.uniforms.hook.value.z=-1
  this.tackle.root.visible=false
  for(const f of this.shoal)f.mesh.visible=false
 }
 frame(dt:number){
  if(!this.playing)return
  this.still=this.host.still
  this.age+=dt
  this.time+=dt
  const still=this.still,game=this.game
  const delay=castDuration+biteDelay[3]
  if(this.state==='calling'&&this.age>(still?.3:1.758))this.ready()
  if(this.state==='cast'||this.state==='missed'){
   this.spot()
   this.art.uniforms.hook.value.set(this.float.x,this.float.z,still?.28:this.time*.64)
  }
  if(['wait','bite','fight'].includes(this.state)){
   game.tick(dt)
   if(game.phase==='bite'&&this.state==='wait'){
    this.go('bite');this.host.io.cue('bell',5);this.play(886,.024);this.play(1174,.021,.098)
   }else if(game.phase==='idle'){
    this.go('missed')
    this.host.io.cue('splash')
   }else if(game.phase==='landed'){
    this.go('lifting')
    this.entry.copy(this.shoal[this.active].mesh.position)
    this.angle.copy(this.shoal[this.active].mesh.quaternion)
    this.host.io.cue('splash')
   }else if(game.phase==='fight'){
    if(!this.urgent&&game.urgent)this.host.io.cue('bell',1)
    this.urgent=game.urgent
   }
  }
  if(this.state==='lifting'&&(still||this.age>1.11)){
   this.go('caught')
   this.host.collect('glassfin-scale','Glassfin scale','A little opal scale left in the line when a glassfin took the bait in Mooncap Hollow.')
   this.play(784);this.play(987.77,.025,.187)
  }
  if(this.state==='release'&&(still||this.age>1.395)){
   this.host.io.cue('splash');this.stop();return
  }
  const a=this.age,s=this.state
  const t=still?1.861:this.time
  const cast=s==='wait'&&!still?smooth(0,castDuration,a):1
  const drawn=s==='wait'?smooth(.43,delay,a):1
  const hooked=s==='lifting'||s==='caught'||s==='release'
  const active=lineOut.includes(s)
  const fight=s==='fight'
  const landing=s==='lifting'&&!still?smooth(0,1.11,a):1
  const release=s==='release'?smooth(0,1.395,a):0
  const swim=still?1:smooth(.195,1.71,t)
  const {rod,root,tip,bob,thread}=this.tackle
  const cam=this.camera
  const rodW=clamp(cam.aspect*.54,.294,.722)
  root.visible=active&&s!=='release'
  rod.position.copy(cam.localToWorld(P(rodW,-.694,-.592)))
  rod.quaternion.copy(cam.quaternion)
  rod.rotateZ(.119*(1-cast))
  const strain=fight?game.tension*.252+.091*game.pull+(still?0:.033*sin(t*9.01)):0
  rod.rotateX(-.288*cast+(hooked?.871*landing:strain))
  this.run.copy(this.float)
  if(fight){
   const pull=game.pull
   this.run.x-=.962*pull
   this.run.z+=(still?0:.378*sin(4.68*a)*smooth(0,.47,a)*(1-.61*pull))-(this.float.z-bite.z)*pull*.716
  }
  const from=rod.localToWorld(tip.clone())
  const sinking=fight?1:s==='bite'?(still?1:smooth(0,.19,a)):0
  bob.visible=!hooked
  bob.position.copy(from).lerp(this.run,cast)
  bob.position.y+=1.03*sin(PI*cast)+.013*sin(t*4.25)-sinking*(.16+.041*sin(t*17.27))
  if(active&&cast===1)this.art.uniforms.hook.value.set(this.run.x,this.run.z,still?.31:fight||s==='bite'?2.11*a:a-.529)
  const show=clamp(1.041/Math.max(.34,cam.aspect),1.49,3.079)
  this.pet.copy(cam.localToWorld(P(.053,.046,-show)))
  this.shoal.forEach((f,i)=>{
   const angle=t*(.42+.041*i)+i*2.431+.619
   const radius=i===0?.429:1
   const x=radius*1.71*cos(angle),z=radius*1.49*sin(angle*1.28)
   const size=i===0?.638:.543+.079*sin(2.141*i)
   const m=f.mesh
   m.visible=true
   const scale=(m.material as T.ShaderMaterial).uniforms.shine
   scale.value=swim
   m.scale.setScalar(size)
   m.position.set(bite.x+x+(1-swim)*(3.23+.33*i)+.419*radius,
    -.19+.036*sin(3.461*t+i)-.321*(1-swim),bite.z+z)
   m.rotation.set(0,-atan2(1.91*cos(1.28*angle),-1.71*sin(angle)),0,'YXZ')
   let bend=.631
   if(active&&i===this.active){
    if(hooked){
     const q=cam.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(P(0,0,1),.246+.036*sin(t*2)))
     if(s==='release'){
      m.position.copy(this.entry).lerp(this.offering??this.float,release)
      m.position.y+=.194*sin(release*PI)+(this.offering?.032:-.37)*release
      if(this.offering)m.scale.setScalar(size+(.424-size)*release)
      m.quaternion.copy(this.angle).slerp(new T.Quaternion().setFromEuler(new T.Euler(0,.31,-.53,'YXZ')),release)
     }else{
      m.position.copy(this.entry).lerp(this.pet,landing)
      m.position.y+=.352*sin(PI*landing)+.019*sin(3.59*t)*landing
      m.quaternion.copy(this.angle).slerp(q,landing)
     }
     bend=.923-(s==='caught'?.661:.109)
    }else{
     const toward=this.float.clone().sub(this.origin);toward.y=0;toward.normalize()
     if(fight)toward.lerp(P(-1,0,still?0:.617*cos(a*4.68)).normalize(),smooth(0,.365,a)).normalize()
     const face=atan2(-toward.z,toward.x)
     const end=this.run.clone().addScaledVector(toward,-.465*size)
     end.y=-.13+.038*sin(12*t)+(fight?.059*game.pull:0)
     m.position.copy(this.origin).lerp(end,drawn)
     m.quaternion.slerp(new T.Quaternion().setFromAxisAngle(P(0,1,0),face),still?1:s==='wait'?smooth(.16,.981,a):1)
     bend+=.49*sinking+(fight?.583*game.tension:0)
    }
   }else if(s==='release'){
    m.position.y-=.41*smooth(.16,1.16,a)
    scale.value=1-release
   }
   f.bend(t*(s==='caught'?4.146:7.619)+i,bend,hooked?1:0)
  })
  if(root.visible){
   const end=hooked?this.shoal[this.active].mesh.localToWorld(P(.482,0,0)):bob.position.clone().add(P(0,.211,0))
   thread(from,end,hooked?.016:fight?.058*(1-game.tension):.054+.174*sin(PI*cast))
  }
 }
}

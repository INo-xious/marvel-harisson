import * as T from 'three'
import {tap} from '../rooms/fittings'
import {P,Brush,rgb} from '../world/mesh'
import {Swimmer} from '../play/swimmers'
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
export type Fishing='idle'|'calling'|'cast'|'wait'|'bite'|'missed'|'lifting'|'caught'|'release'
const lose=['wait','bite','lifting','caught','release']
export class Glassfin{
 private shoal:Swimmer[]=[]
 private tackle
 private age=0
 private time=0
 private tries=0
 private origin=P()
 private float=bite.clone()
 private pet=P()
 private active=0
 private entry=P()
 private angle=new T.Quaternion()
 private still=false
 state:Fishing='idle'
 get playing(){return this.state!=='idle'}
 constructor(private art:CavernPaint,private host:Living,private trail:Trail){
  const group=new T.Group()
  group.name='Glassfin shoal'
  art.scene.add(group)
  for(let i=0;i<5;i++){
   const f=new Swimmer(3,{art:art.w.art,own:m=>m,group})
   const mat=f.mesh.material as T.ShaderMaterial
   mat.fragmentShader=fragment
   mat.uniforms.mirror=art.uniforms.mirror
   mat.uniforms.shine={value:0}
   f.mesh.name='Glassfin'
   f.mesh.visible=false
   this.shoal.push(f)
  }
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
  this.go('calling')
  this.still=this.host.still
  this.tries=0
  this.time=0
  this.float.copy(bite)
  if(!this.still)this.art.wave(this.camera.position)
  this.play(659.25);this.play(392,.028,.36);this.play(523.25,.026,.78)
 }
 cast(aim?:T.Vector3){
  if(this.state!=='cast'&&this.state!=='missed')return
  const q=aim??bite
  this.float.set(clamp(q.x,bite.x-.778,bite.x+.945),0,clamp(q.z,bite.z-1.232,bite.z+1.391))
  this.trail.focus(this.float,1.066)
  let best=Infinity
  this.shoal.forEach(({mesh},i)=>{
   const d=mesh.position.distanceTo(this.float)
   if(d<best){best=d;this.active=i}
  })
  this.origin.copy(this.shoal[this.active].mesh.position)
  this.tries++
  this.go('wait')
  this.host.io.cue('page')
 }
 lift(){
  if(this.state!=='bite')return
  this.go('lifting')
  this.entry.copy(this.shoal[this.active].mesh.position)
  this.angle.copy(this.shoal[this.active].mesh.quaternion)
  this.host.io.cue('splash')
 }
 release(){
  if(this.state!=='caught')return
  this.go('release')
  this.entry.copy(this.shoal[this.active].mesh.position)
  this.angle.copy(this.shoal[this.active].mesh.quaternion)
  this.host.io.cue('page')
 }
 stop(){
  if(!this.playing)return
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
  // A visitor using reduced motion never has to race a timer. A missed
  // strike widens the next opportunity, with no loss of the shoal.
  const still=this.still
  const delay=still?.48:2.11+.257*(this.tries%3)
  if(this.state==='calling'&&this.age>(still?.3:1.758))this.ready()
  if(this.state==='wait'&&this.age>=delay){
   this.go('bite');this.host.io.cue('splash');this.play(886,.024);this.play(1174,.021,.098)
  }
  if(this.state==='bite'&&!still&&this.tries<3&&this.age>1.67+this.tries*.46){
   this.go('missed');this.art.uniforms.hook.value.z=-1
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
  const cast=s==='wait'&&!still?smooth(0,.538,a):1
  const drawn=s==='wait'?smooth(.43,delay,a):1
  const hooked=s==='lifting'||s==='caught'||s==='release'
  const active=lose.includes(s)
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
  rod.rotateX(-.288*cast+(hooked?.871*landing:0))
  const from=rod.localToWorld(tip.clone())
  const sinking=s==='bite'?(still?1:smooth(0,.19,a)):0
  bob.visible=!hooked
  bob.position.copy(from).lerp(this.float,cast)
  bob.position.y+=1.03*sin(PI*cast)+.013*sin(t*4.25)-sinking*(.16+.041*sin(t*17.27))
  if(active&&cast===1)this.art.uniforms.hook.value.set(this.float.x,this.float.z,still?.31:s==='bite'?2.11*a:a-.529)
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
      m.position.copy(this.entry).lerp(this.float,release)
      m.position.y+=.194*sin(release*PI)-.37*release
      m.quaternion.copy(this.angle).slerp(new T.Quaternion().setFromEuler(new T.Euler(0,.31,-.53,'YXZ')),release)
     }else{
      m.position.copy(this.entry).lerp(this.pet,landing)
      m.position.y+=.352*sin(PI*landing)+.019*sin(3.59*t)*landing
      m.quaternion.copy(this.angle).slerp(q,landing)
     }
     bend=.923-(s==='caught'?.661:.109)
    }else{
     const toward=this.float.clone().sub(this.origin);toward.y=0;toward.normalize()
     const face=atan2(-toward.z,toward.x)
     const end=this.float.clone().addScaledVector(toward,-.465*size)
     end.y=-.13+.038*sin(12*t)
     m.position.copy(this.origin).lerp(end,drawn)
     m.quaternion.slerp(new T.Quaternion().setFromAxisAngle(P(0,1,0),face),still?1:s==='wait'?smooth(.16,.981,a):1)
     bend+=.49*sinking
    }
   }else if(s==='release'){
    m.position.y-=.41*smooth(.16,1.16,a)
    scale.value=1-release
   }
   f.bend(t*(s==='caught'?4.146:7.619)+i,bend,hooked?1:0)
  })
  if(root.visible){
   const end=hooked?this.shoal[this.active].mesh.localToWorld(P(.482,0,0)):bob.position.clone().add(P(0,.211,0))
   thread(from,end,hooked?.016:.054+.174*sin(PI*cast))
  }
 }
}

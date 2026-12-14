import * as T from 'three'
import {random,smooth,TAU} from '../geo'
import {P,Brush,rgb} from '../world/mesh'
import {localLens} from '../world/lenses'
import type {Finish} from '../world/finish'
import type {Lens} from '../world/valley'
import type {SceneView} from './views'

const {sin,cos,PI}=Math
type Shot='guardian'|'tree'|'return'
const duration={guardian:2.12,tree:6.34,return:.843}

// All props in this shot are in the door's local coordinates. The sun
// behind the arch is recessed far enough for the oak leaf to swing inward.
function threshold(view:SceneView,house:T.Object3D,visitor:T.Group){
 const root=new T.Group()
 root.name='Beneath the old branches'
 root.position.copy(house.position)
 root.quaternion.copy(house.quaternion)
 root.scale.copy(house.scale)
 view.group.add(root)
 const winged=visitor.clone(true)
 winged.scale.setScalar(1.47)
 winged.visible=true
 root.add(winged)
 // The butterfly borrows the guardian's wing meshes, including on replay.
 view.onExit(()=>winged.removeFromParent())
 const b=new Brush()
 const paint=view.own(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 const high=(x:number)=>1.64+Math.sqrt(Math.max(0,.71*.71-x*x))
 for(let i=0;i<32;i++){
  const x=-.66+i*.04125,u=x+.04125
  b.face(P(x,.012,-1.267),P(u,.012,-1.267),P(u,high(u),-1.267),P(x,high(x),-1.267),rgb('#ff8d31',1.006),rgb('#e59344',.713))
 }
 // Return walls keep the luminous interior in the doorway, even on a
 // portrait lens. Thin lines in the recess suggest a flight of steps.
 for(const s of [-1,1]){
  b.face(P(s*.627,.015,-.151),P(s*.627,.015,-1.334),P(s*.627,2.244,-1.334),P(s*.627,2.244,-.151),'#de6328',rgb('#ffc36a',1.115))
 }
 for(let i=0;i<5;i++){
  b.box('#a34728',0,.048+i*.158,-.571-.15*i,1.27,.124,.191)
  b.box(rgb('#ffac58',1.43),0,.112+i*.158,-.571-.15*i,1.27,.042,.21)
 }
 // A lamp in the stairwell comes into view only through the gap.
 for(let i=0;i<16;i++){
  const a=i*PI/8
  b.bar(i%2?'#bd5b24':'#e38433',P(.238+.147*cos(a),1.399+.237*sin(a),-1.211),P(.238+.137*cos(a),1.399+.227*sin(a),-1.217),.03)
 }
 b.bar('#643329',P(.239,2.28,-1.195),P(.239,1.539,-1.195),.014)
 b.rock(rgb('#ffec89',3.92),.238,1.399,-1.192,.104,.153,.049,undefined,1)
 for(const y of [1.242,1.563])b.pole('#733721',.238,y,-1.192,.095,.053)
 for(let j=0;j<4;j++){
  b.box('#77391e',.547-j*.023,.593+j*.147,-.5-.171*j,.038,.793,.038)
 }
 b.bar('#b25320',P(.564,.916,-.452),P(.401,1.579,-1.182),.062)
 b.end(paint,root,'Light behind the door',false)
 const spark=view.own(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
  depthWrite:false,blending:T.AdditiveBlending}))
 const amber=rgb('#ffb743',2.114)
 const star=rgb('#ffed9a',2.4)
 for(let i=0;i<5;i++){
  const turn=(n:number,r:number)=>P(r*sin(n*PI*.2),r*cos(n*PI*.2),0)
  b.face(P(),turn(i*2-1,.076),turn(i*2,.18),turn(i*2+1,.076),star)
 }
 b.ring(amber,0,0,.003,.212)
 const seal=b.end(spark,root,'Turning seal',false)!
 seal.position.set(0,2.609,.488)
 // Follow the arch from the seal down both jambs. Two groups of
 // graduated beads light up in order and fade as the latch releases.
 const ends=[0]
 for(let i=0;i<35;i++){
  const a=PI*.5*Math.min(1,i/15)
  const x=.735*sin(a),y=1.625+.75*cos(a)-Math.max(0,i-15)*.074
  for(const s of [-1,1]){
   const r=i%5===0?.04:.0178
   b.rock(i%5?amber:star,s*x,y,.214,r,r*1.3,r)
   b.rock(amber,s*(x+.061),y+.031,.278,r*.47)
  }
  ends.push(b.idx.length)
 }
 const line=b.end(paint,root,'Light along the grain',false)!
 const scatter=random(271)
 const dust=new T.BufferGeometry()
 const coords=new Float32Array(144*3)
 const colors:number[]=[]
 const motes=Array.from({length:144},()=>{
  const c=rgb(scatter.pick(['#ffdc78','#fff6b3','#85ffcf','#ffac4f']),scatter.range(.8,2.93))
  colors.push(c.r,c.g,c.b)
  return [scatter.next(),scatter.range(-1,1),scatter.range(-1,1),scatter.next()]
 })
 const position=new T.BufferAttribute(coords,3)
 dust.setAttribute('position',position)
 dust.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const material=view.own(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec3 color;varying vec3 c;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    c=color;
    gl_PointSize=clamp(21./max(.5,-p.z),2.,13.);
   }`,
  fragmentShader:`varying vec3 c;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float d=length(q);
    gl_FragColor=vec4(c,(1.-smoothstep(.08,.36,d))+.34*pow(max(0.,1.-d),2.));
   }`}))
 const spray=new T.Points(dust,material)
 spray.frustumCulled=false
 spray.name='Pollen from the staircase'
 root.add(spray)
 // A moving wedge of light spilling over the actual threshold stones.
 const wash=view.own(spark.clone())
 b.face(P(-.016,.02,.022),P(.472,.02,.022),P(.961,.018,.952),P(-.2,.018,.952),rgb('#ffd15b',1.3),rgb('#bb6732',.034))
 const floor=b.end(wash,root,'Light on the doorstep',false)!
 floor.position.set(.16,.034,.021)
 root.visible=false
 return {root,pose(t:number,still:boolean){
  root.visible=true
  const f=smooth(.74,2.33,t),lift=smooth(2.4,3.594,t)
  const open=smooth(3.746,5.39,t)
  const arc=sin(PI*f)
  const going=1-smooth(3.083,3.949,t)
  winged.position.set(-1.61*(1-f)+.312*sin(TAU*f)+1.1*lift,1.987+.706*f+.33*arc+.672*lift,.72+.374*arc-.182*f+.144*lift)
  winged.rotation.set(.167*arc,.414*arc,-.55*cos(TAU*f)-.765*lift)
  winged.visible=going>0
  for(const [i,w] of winged.children.slice(1).entries())w.rotation.y=(i?1:-1)*(.573+.52*sin(t*23))
  const ignite=smooth(1.924,2.564,t)
  const turn=smooth(2.412,3.439,t)
  spark.opacity=ignite*(.83+.153*sin(8*t))*(1-smooth(3.342,4.526,t))
  seal.rotation.z=TAU/5*turn
  seal.scale.setScalar(1+.412*sin(PI*turn))
  const index=(v:number)=>ends[Math.min(35,Math.max(0,1+Math.floor(v/.031)))]
  const start=index(t-3.448)
  line.geometry.setDrawRange(start,index(t-2.416)-start)
  floor.visible=open>.01
  wash.opacity=.272*open
  floor.scale.x=.51+.49*open
  for(const [i,[delay,r,q,k]] of motes.entries()){
   const g=(t-3.836-delay*1.497)/(1.02+.932*k)
   if(g<0||g>1){position.setXYZ(i,0,-15,0);continue}
   position.setXYZ(i,.551+g*(r*1.257+.113*sin(i+5*g))-.149*open,
    .76+.65*q+1.35*g+.16*sin(i+g*4.),-.287+g*(.966+1.096*k))
  }
  position.needsUpdate=true
  spray.visible=open>.02&&!still
  return .852*open+.025*sin((t-4.096)*8)*sin(PI*open)
 }}
}

// A camera cut only. Never advance the traveller, open the tree interior,
// or share the hinge clock used by a real visit through the doorway.
export class Unseal{
 private shot?:Shot
 private age=0
 private index=0
 private picture?:ReturnType<typeof threshold>
 private hinge?:T.Object3D
 private star?:T.Object3D
 private finish?:Finish
 private next?:Shot
 private lens?:Lens
 private shut=0
 constructor(private view:SceneView,private visitor:T.Group,private done:()=>void){
  view.onExit(()=>this.stop(false))
 }
 get playing(){return !!this.shot}
 get available(){return !!this.view.scene.getObjectByName('TreeGlow')}
 begin(){
  if(this.shot)return false
  const tree=this.view.scene.children.find(o=>o.name==='tree')
  const door=tree?.getObjectByName('Door'),star=tree?.getObjectByName('TreeGlow')
  if(!tree||!door||!star||!tree.visible)return false
  this.picture??=threshold(this.view,tree,this.visitor)
  this.hinge=door;this.shut=door.rotation.y
  this.star=star
  this.start(this.view.ctx.reduced()?'tree':'guardian')
  return true
 }
 private start(shot:Shot){
  this.index=0;this.age=0;this.shot=shot;this.next=undefined
  this.view.ctx.stage.dataset.unseal=shot
 }
 stop(announce=true){
  if(!this.shot)return
  if(this.hinge)this.hinge.rotation.y=this.shut
  if(this.star)this.star.visible=this.view.ctx.records.state.shrine
  if(this.picture)this.picture.root.visible=false
  this.finish?.clearCut()
  this.shot=this.lens=this.next=this.finish=undefined
  delete this.view.ctx.stage.dataset.unseal
  if(announce)this.done()
 }
 frame(dt:number,finish:Finish,day:number){
  if(!this.shot)return
  if(this.view.ctx.paused())return this.lens
  this.finish=finish
  if(this.next)this.start(this.next)
  const shot=this.shot
  const still=this.view.ctx.reduced()
  const t=still?5.45:this.age
  if(shot!=='guardian'&&!still)finish.reveal(smooth(0,.731,t))
  this.age+=dt
  if(this.age>=(still?3.5:duration[shot])){
   if(shot==='return'||still){this.stop();return}
   finish.hold()
   this.next=shot==='guardian'?'tree':'return'
  }
  if(shot!=='tree'){
   if(shot==='return'){
    this.picture!.root.visible=false
    this.hinge!.rotation.y=this.shut
   }
   return this.lens=undefined
  }
  this.hinge!.rotation.y=this.shut+this.picture!.pose(t,still)
  this.star!.visible=t>=3.42
  if(!still){
   const sounds=[1.237,2.211,2.552,2.833,3.071,3.334,3.675,3.914,4.653]
   if(t>=sounds[this.index]){
    const i=this.index++
    if(i===6||i===7)this.view.ctx.sound(i===6?'click':'turn')
    else this.view.ctx.sound(i===8?'bell':'star',[587.33,659.25,783.99,880,987.77,1174.66,0,0,493.88][i])
   }
  }
  const f=smooth(.251,5.836,t)
  const aspect=innerWidth/innerHeight
  const narrow=aspect<.882
  const fov=Math.max(49,360/PI*Math.atan((1.447-.158*f)/(aspect*(4.473-.536*f))))
  return this.lens=localLens('tree',[narrow?-.18:-1.132+.759*f,1.686+.229*(1-f),4.473-.536*f],
   [0,1.766-.316*f,.183],fov,day)
 }
}

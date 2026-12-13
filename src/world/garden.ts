import {pot} from './pots'
import {carryToBook} from './carry'
import {cutting,nursery} from './botany'
import {rainLeaf} from './perch'
import {underGlass} from './sill-light'
import {Hands,type InHand,type Grip} from './tools'
import * as T from 'three'
import {height,clamp,plans,places,random,toWorld,TAU,smooth} from '../geo'
import type {Progress} from '../play'
import {P,rgb,Brush,Scatter,type Paint} from './mesh'
import type {Painter} from './shade'
const {sin,cos,PI}=Math
const green='#609848',dark='#214f41'
const flowers=['#ffb832','#bb8adf','#d6f8fb']
const copper='#aa6242',rim='#dba362'
const patina='#50897a'

function edifice(name:'library'|'mill',p:Painter){
 const group=new T.Group(),[x,z,y,q]=places[name].house
 group.position.set(x,y,z);group.rotation.y=q
 p.scene.add(group)
 return group
}
function frond(b:Brush,a:T.Vector3,theta:number,span:number,paint:Paint){
 const x=cos(theta),z=sin(theta),offset=(d:number,s:number,h:number)=>a.clone().add(P(span*(x*d-z*s),span*h,span*(z*d+x*s)))
 const l=offset(.51,-.21,.36),r=offset(.53,.22,.34),top=offset(1,0,.509),mid=offset(.62,0,.49)
 b.face(a,l,top,mid,dark,paint)
 b.face(a,mid,top,r,dark,paint)
}
function blossom(b:Brush,center:T.Vector3,seed:number,s:number){
 const n=[14,11,8][seed],layers=[3,2,1][seed]
 const tilt=new T.Quaternion().setFromEuler(new T.Euler(.71,.05*(seed-1),-.12))
 for(let j=0;j<layers;j++)for(let i=0;i<n;i++){
  const a=(i+j*.52)*TAU/n,c=cos(a),d=sin(a),size=s*(1-j*.236)
  const corner=(f:number,across:number,h:number)=>P((c*f-d*across)*size,size*(h+.41*j),(d*f+c*across)*size).applyQuaternion(tilt).add(center)
  const start=corner(.08,0,0),base=corner(.46,0,.146),w=seed===1?.13:seed===2?.35:.242
  const l=corner(.68,-w,.14),r=corner(.68,w,.19)
  const end=corner(1,0,.21+.18*cos(i*7.1)+.12*j)
  const tint=rgb(flowers[seed],.79+.27*cos(a)+.39*j),inner=rgb(['#d75623','#66479f','#65bcde'][seed])
  b.face(start,l,end,base,inner,tint)
  b.face(start,base,end,r,inner,rgb(tint,1.34))
 }
 const c=P(0,.19,.055).multiplyScalar(s).applyQuaternion(tilt).add(center)
 b.rock(seed===2?'#ffeb87':'#ffac26',c.x,c.y,c.z,.24*s,.258*s,.24*s)
 for(let n=0;n<9;n++){
  const a=TAU*n/9
  const dot=P(.211*cos(a),.368,.211*sin(a)).multiplyScalar(s).applyQuaternion(tilt).add(center)
  b.rock('#ffdb62',dot.x,dot.y,dot.z,.043*s)
 }
}
export class Garden{
 row:T.Group
 private beds:T.Group[]
 private stock
 private previous=[-1,-1,-1]
 private wildflowers=new T.Group()
 private sprinkler=new T.Group()
 private flourished=false
 private wet=false
 private streams:T.Mesh[]=[]
 private at=0
 private lastWater:[number,number,number]=[0,0,0]
 constructor(p:Painter){
  const row=this.row=edifice('library',p)
  row.name='Three earthen pots'
  row.add(this.wildflowers,this.sprinkler)
  const {range:u,pick}=random(2049)
  const b=new Brush(),g=new Brush()
  const clay=new Brush(),dirt=new Brush()
  this.moisture=p.uniforms.moisture.value
  this.hands=new Hands(p,row)
  this.stump.name='Rooted shoot'
  this.pickup.name='Cut flower'
  row.add(this.pickup,this.stump)
  this.pickup.visible=this.stump.visible=false
  this.stock=nursery(p)
  const highlight=new T.Mesh(new T.TorusGeometry(.351,.008,6,40),new T.MeshBasicMaterial({color:0xffde83}))
  highlight.name='Pot rim in focus';highlight.rotation.x=PI/2;highlight.visible=false
  row.add(highlight)
  this.focusMark=highlight
  this.beds=Array.from({length:3},(_,i)=>{
   const [x,y,z]=plans.library.anchors!['Planter'+(i+1)]
   pot(clay,dirt,x,z,i)
   // The repaired flume feeds a small copper manifold behind the pots.
   const arm=x+.24
   b.pole(patina,arm,.545,.022,.027,.592,7)
   b.bar(copper,P(arm,.824,.016),P(arm,.824,z-.083),.026,.026,8)
   b.pole(rim,arm,.79,z-.089,.044,.087,8)
   g.pole('#7bc8ce',arm,.617,z-.089,.011,.282,5)
   this.streams.push(g.end(p.ink('WET'),this.sprinkler,'A trickle',false)!)
   const bed=new T.Group()
   bed.name='Pot '+(i+1);bed.position.set(x,.48,z)
   row.add(bed);return bed
  })
  b.bar(patina,P(1.97,.318,.022),P(5.16,.318,.022),.041,.041,8)
  for(const X of [2.07,3.25,4.43,5.13])b.rock(copper,X,.318,.022,.065,.059,.063)
  rainLeaf(b)
  b.end(p.ink('HOUSE',true),row,'Copper drippers')
  clay.end(p.ink('GLAZE'),row,'Glazed pots')
  dirt.end(p.ink('SOIL'),row,'Compost',false)
  row.traverse(o=>{
   if(o instanceof T.Mesh&&o!==highlight&&o.parent!==this.sprinkler&&o.name!=='Droplets')underGlass(o)
  })
  const patch=new Scatter()
  for(let j=0;j<79;j++){
   const x=pick([-1,1])*u(1.57,4.74),z=u(1.09,2.36)
   if(x>0&&z<1.42)continue
   const [X,Y,Z]=toWorld('library',[x,0,z])
   // Lower the edge beside the pots. When kneeling here the gardener
   // looks right over these flowers. Leave the tall ones by the door.
   const heightInField=u(.25,.67),y=height(X,Z)-Y-.047
   const h=x<0?heightInField:(.42+(1.85-z)*.17)*heightInField+.105
   patch.pole(green,x,y+h*.5,z,.012,h,5)
   for(let m=0;m<3;m++)frond(patch,P(x,y+h*(.26+.14*m),z),m*2.4+j,.19,green)
   blossom(patch,P(x,y+h,z),j%3,u(.079,.124)*(x<0?1:.84))
  }
  patch.gather(p,'MEADOW',this.wildflowers,'First harvest',false)
  this.wildflowers.visible=false
 }

 private pickup=new T.Group()
 private cutSize=P(1,1,1)
 private carrying?:ReturnType<typeof carryToBook>
 toBook(eye:T.PerspectiveCamera,mark:()=>{x:number,y:number},following:boolean){
  if(this.pickup.visible)this.carrying=carryToBook(this.pickup,eye,mark,following)
 }
 private stump=new T.Group()
 private cutPosition=P()
 private cutTurn=new T.Quaternion()
 private freshCut=false
 private hinge=P()
 private cutHere(i:number){
  const bed=this.beds[i]
  const part=bed&&cutting(bed)
  if(part)return this.hinge.copy(part.seam).multiply(bed.scale).applyQuaternion(bed.quaternion).add(bed.position)
 }
 // Only the active garden uses the swallowtail as a guide. Trail places the
 // actual insect and publishes its thorax here before the camera contacts run.
 readonly guide={position:P(),active:false,elapsed:0,hold:false,stroke:0,landed:false}
 get visitors(){return this.flourished}
 get perch(){return this.beds[this.cutSlot].position.x}
 lastCut(t=this.at){return this.cutAt<0?-1:t-this.cutAt}
 private bud=[0,0,0]
 private focusMark:T.Object3D
 private index=-1
 private hands:Hands
 private deferred?:Progress
 private cutAt=-20
 private cutSlot=0
 private locked=-1
 private queued=-1
 private moisture:T.Vector3
 private damp=[0,0,0]
 private still=false
 carry(seed:number,camera:T.PerspectiveCamera,x:number,y:number,grip?:Grip){this.hands.carry(seed,camera,x,y,grip)}
 putBack(){this.hands.take();this.emphasize(-1)}
 reserve(slot:number){this.queued=slot}
 // Called before the durable write. The saved fact is immediate, the visible
 // replacement waits for the droplets, seeds or shear tips to reach the plant.
 begin(slot:number,type:'plant'|'water'|'harvest',seed:number,still:boolean,origin?:InHand){
  const drop=this.hands.take()??origin
  if(drop&&drop===origin){
   this.row.worldToLocal(drop.point)
   drop.rotation.premultiply(this.row.getWorldQuaternion(new T.Quaternion()).invert())
  }
  if(this.queued===slot){
   this.queued=-1
   this.emphasize(-1)
  }else this.stop(!still)
  this.still=still
  if(still)return
  this.locked=slot
  this.hands.begin(type,slot,seed,this.beds[slot].position.x,drop,this.cutHere(slot))
 }
 private enact(){
  this.locked=-1
  if(this.deferred)this.apply(this.deferred)
 }
 stop(letFlowerFinish=false){
  this.queued=-1
  this.hands.finish();this.enact()
  if(!letFlowerFinish){
   this.carrying=undefined
   this.pickup.visible=this.stump.visible=this.freshCut=false
   this.cutAt=-30
  }
  this.emphasize(-1)
 }
 tick(dt:number){
  const step=this.hands.step(dt,this.cutHere(this.locked))
  if(step==='impact')this.enact()
  return step
 }
 pot(i:number){return this.beds[i]}
 emphasize(i:number){
  if(i===this.index)return
  this.index=i
  this.focusMark.visible=i>=0
  if(i>=0){
   this.focusMark.position.copy(this.beds[i].position)
   this.focusMark.position.y+=.009
  }
 }
 apply(s:Progress){
  this.wet=s.mill
  // Both drops are already saved, but each sprout waits for its own impact.
  // Leaving early clears both locks and immediately shows the saved garden.
  this.deferred=this.locked>=0||this.queued>=0?s:undefined
  if(this.locked>=0)return
  this.flourished=s.flowers>0
  s.plots.forEach((pot,i)=>{
   if(i===this.queued)return
   const k=pot?pot.seed*4+pot.stage:0,prior=this.previous[i]
   if(prior===k)return
   const bed=this.beds[i]
   const head=bed.getObjectByName('Corolla'),parts=cutting(bed)
   if(!k&&head&&parts&&prior>0&&!this.still){
    this.cutSlot=i;this.cutAt=this.at;this.freshCut=true
    // Keep the flower's actual tilt, opening and top three leaves. Lift
    // around its own centre, leaving the rest rooted until it draws in.
    const stem=bed.getObjectByName('Leaves') as T.Mesh
    const tip=stem.clone()
    tip.geometry=parts.tip;tip.name='Cut stem'
    stem.geometry=parts.foot
    this.stump.clear().add(stem)
    this.stump.position.copy(bed.position)
    this.stump.quaternion.copy(bed.quaternion)
    this.cutTurn.copy(bed.quaternion)
    this.cutPosition.copy(head.position).multiply(bed.scale).applyQuaternion(this.cutTurn).add(bed.position)
    tip.position.sub(head.position)
    head.position.set(0,0,0)
    this.cutSize.copy(bed.scale)
    this.carrying=undefined
    this.pickup.clear().add(tip,head)
   }
   bed.clear()
   if(k)bed.add(this.stock(k))
   this.bud[i]=prior>0&&k>0?[0,.39,.77][prior%4]||.15:0
   this.damp[i]=this.moisture.getComponent(i)
   this.lastWater[i]=prior<0||this.at===0||this.still?-10:this.at
   this.previous[i]=k
  })
 }
 update(t=this.at){
  // Advance before Trail publishes this frame's position. A finger or a
  // keyboard focus can then hold the exact pose currently on screen.
  if(this.guide.active&&this.flourished&&!this.guide.hold)this.guide.elapsed+=t-this.at
  this.at=t
  this.wildflowers.visible=this.flourished
  this.sprinkler.visible=this.wet
  if(this.freshCut){this.freshCut=false;this.cutAt=t}
  const age=clamp((t-this.cutAt)/1.18)
  this.pickup.visible=age<1
  this.stump.visible=age<.427
  if(this.stump.visible){
   const f=smooth(.018,.427,age),bed=this.beds[this.cutSlot]
   this.stump.scale.copy(this.cutSize).multiplyScalar(1-.99*f)
   this.stump.position.y=bed.position.y-.041*f
  }
  if(age<1){
   const {x,y,z}=this.cutPosition
   const f=smooth(.01,1,age),side=this.cutSlot===2?-1:1
   this.pickup.position.set(x+(3.14-x)*f+side*.12*sin(age*PI),y+.36*sin(PI*age)-.89*f*f,z+1.37*f)
   this.pickup.rotation.set(.32*sin(age*PI),f*.49,side*(age*.72-.32*sin(4.82*age)))
   this.pickup.quaternion.premultiply(this.cutTurn)
   this.pickup.scale.copy(this.cutSize)
   this.carrying?.(age)
  }else this.carrying=undefined
  this.beds.forEach((bed,i)=>{
   const f=smooth(0,.71,t-this.lastWater[i])
   const stage=this.previous[i]%4
   const wet=stage===3?.97:stage===2?.754:0
   const soak=smooth(0,wet?.49:1.08,t-this.lastWater[i])
   this.moisture.setComponent(i,this.damp[i]+(wet-this.damp[i])*soak)
   const start=this.bud[i],y=.07+.93*(start+f*(1-start))
   bed.scale.set(.38+.62*y,y,.38+.62*y)
   const head=bed.children[0]?.getObjectByName('Corolla') as T.Mesh|undefined
   if(head){
    const open=smooth(.005,.87,t-this.lastWater[i])
    head.scale.setScalar(.61+.39*open+.047*sin(open*PI))
    head.morphTargetInfluences![0]=(1-open)**2
    head.morphTargetInfluences![1]=2*open*(1-open)
    head.rotation.y=.24*(1-open)
    head.rotation.x=-.45*(1-open)+.086*sin(1.9*PI*open)
   }
   bed.rotation.z=.028*sin(.93*t+i*1.17)+.048*sin(12*f)*(1-f)
   this.streams[i].visible=!!this.previous[i]&&t-this.lastWater[i]<1.04||sin(t*1.65+3*i)>.35
  })
 }
}

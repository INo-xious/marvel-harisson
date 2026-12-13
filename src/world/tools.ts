import * as T from 'three'
import {Brush,P,rgb} from './mesh'
import type {Painter} from './shade'
import {clamp,mix,smooth,TAU} from '../geo'

import {drift,first,flight,spread,drops,grains} from '../play/sprinkle'

type Action='plant'|'water'|'harvest'
const {cos,sin,PI}=Math
const copper='#be663d',gold='#efb762',iron='#263e47',bright='#edd3a4',verdigris='#3b827b'
const lip=P(-.607,.31,0)
function wateringCan(p:Painter){
 const g=new T.Group(),b=new Brush()
 g.name='Hammered copper watering can'
 // The body is spun in sections. The rolled lip surrounds a dark recess.
 const spin=(c:string,y:number,r:number,end:number,R:number)=>b.limb(c,[P(0,y),P(0,end)],[r,R],24,0,0,.027)
 spin(copper,-.193,.174,-.163,.211)
 spin('#2a615d',-.176,.218,-.15,.224)
 spin(verdigris,-.15,.22,.132,.193)
 spin(copper,.125,.201,.153,.201)
 spin(gold,.148,.203,.16,.197)
 spin(verdigris,.156,.194,.196,.14)
 spin('#274844',.191,.139,.201,.13)
 for(const y of [-.151,-.123,.093])spin('#e0a66a',y,.205-y*.094,y+.008,.205-y*.094)
 b.limb(iron,[P(.018,.164,-.191),P(.018,.342,-.171),P(.018,.396,-.099),P(.018,.413,0),P(.018,.396,.099),P(.018,.342,.171),P(.018,.164,.191)],[.021,.018,.022,.024,.022,.018,.021])
 b.limb('#8a4233',[P(.21,.09),P(.314,.129),P(.369,.085),P(.384,.01),P(.349,-.086),P(.198,-.115)],[.024,.021,.023,.025,.023,.022],10)
 for(const z of [-.201,.201]){
  b.rock(copper,.018,.11,z,.042,.067,.015)
  b.rock(gold,.018,.11,z*1.076,.014,.014,.008)
 }
 for(let i=0;i<3;i++){
  const y=(i-1)*.031
  b.rock(gold,-.045,y,.209-y*.096,.043,.012,.008,[0,-.23,-.52])
  b.rock(gold,.036,y,.209-y*.096,.041,.012,.008,[0,.217,.52])
 }
 b.limb(copper,[P(-.159,-.102),P(-.264,-.054),P(-.457,.198),P(-.537,.28)],[.088,.059,.03,.032],12,.019,.02)
 b.limb('#965c40',[P(-.512,.257),lip],[.029,.094],16,0,0)
 b.limb(gold,[lip,lip.clone().add(P(-.019,.011))],[.097,.094],16,0,0)
 b.bar(iron,P(-.17,.11),P(-.375,.076),.011,.011,6)
 for(let i=0;i<14;i++){
  const a=i*2.4,r=i*.0053
  b.rock(iron,lip.x-.021+r*sin(a)*.47,lip.y+.012+r*sin(a)*.87,r*cos(a),.005)
 }
 b.end(p.ink('HOUSE'),g,'Copper rose and handle',false)
 return g
}
export function seedPacket(p:Painter,seed:number){
 const g=new T.Group(),b=new Brush()
 drawSeedEnvelope(b,seed)
 b.end(p.ink('HOUSE KRAFT'),g,'Seed envelope',false)
 return g
}
// The same folded packet can be held in the satchel, on the jetty and at the pots.
export function drawSeedEnvelope(b:Brush,seed:number){
 const col=['#e57829','#874994','#477baa'][seed]
 const kraft='#edbd76',fold='#b27447'
 // A pressed seam wraps a shallow, filled pouch. The open corner is at the
 // base so the seeds can fall out without passing through the printed face.
 const rows=[[.006,.105,.004],[.042,.102,.017],[.208,.104,.017],[.25,.108,.004],[.274,.106,.003]]
 const corner=([y,w,d]:number[],s:number,f:number)=>P(w*s,y,f*d)
 for(let j=1;j<rows.length;j++){
  const a=rows[j-1],z=rows[j]
  for(const s of [-1,1]){
   const h=j===4?fold:s>0?kraft:'#ce8d56'
   b.face(corner(a,-s,s),corner(a,s,s),corner(z,s,s),corner(z,-s,s),h,j===4?kraft:rgb(h,1.09))
   b.face(corner(a,s,s),corner(a,s,-s),corner(z,s,-s),corner(z,s,s),fold,kraft)
  }
 }
 b.box('#ffe0a2',0,.262,0,.214,.019,.011)
 b.box(fold,0,.247,-.011,.207,.009,.011)
 b.box('#73442b',0,.003,0,.205,.006,.009)
 b.box(col,0,.058,.018,.207,.034,.003)
 b.box('#ffedbf',0,.138,.018,.177,.137,.002)
 // Folded flaps on the reverse. A small seam behind the wax catches light.
 for(const s of [-1,1]){
  b.face(P(.101*s,.041,-.018),P(.101*s,.213,-.018),P(0,.13,-.022),null,s<0?kraft:fold,kraft)
  b.bar('#995237',P(0,.131,-.022),P(.103*s,.211,-.018),.005)
 }
 b.face(P(-.101,.218,-.02),P(.101,.218,-.02),P(0,.129,-.024),null,kraft,'#ffcb83')
 const disk=(c:string,x:number,y:number,z:number,r:number)=>b.pole(c,x,y,z,r,.001,14,[PI/2,0,0])
 if(seed===2){
  const blue='#294e73'
  b.box(blue,0,.137,.02,.178,.137,.002)
  for(let i=0;i<5;i++){
   const a=i*TAU/5+PI/2
   b.rock('#b6d9ef',.033*cos(a),.14+.033*sin(a),.022,.03,.021,.0016,[0,0,a],1)
   b.rock('#fffaf1',.027*cos(a),.14+.027*sin(a),.024,.027,.016,.0012,[0,0,a],1)
  }
  disk('#edb144',0,.14,.026,.014)
  disk('#fff2a1',-.06,.18,.023,.016)
  disk(blue,-.054,.186,.025,.014)
  disk('#fbce74',.067,.114,.023,.006)
 }else{
  // The same double row of ruffles and pointed star petals as the plants.
  const marigold=seed===0
  const layers=marigold?3:2,N=marigold?12:10
  for(let l=0;l<layers;l++)for(let i=0;i<N;i++){
   const a=(i+l*.46+.3)*TAU/N,c=cos(a),s=sin(a)
   const r=.064-l*.014+.004*cos(i*7.1),w=marigold?.016:.009
   const tip=marigold?['#f67d22','#ffb320','#ffe260'][l]:['#955cbb','#cd74bc'][l]
   const at=(h:number,x:number)=>P(c*h-x*s,.14+s*h+x*c,.021+l*.001+.00014*i)
   const tipY=marigold?r*.95:r*.76
   b.face(at(0,0),at(r*.55,-w*.82),at(tipY,-w),at(r,0),col,tip)
   b.face(at(0,0),at(r,0),at(tipY,w),at(r*.55,w*.82),tip,rgb(tip,.85))
  }
  disk(marigold?'#a64919':'#683056',0,.14,.027,.018)
  disk(marigold?'#f08020':'#ef9b25',0,.14,.028,.013)
  disk('#ffe197',-.004,.144,.029,.006)
 }
}
function scissors(p:Painter){
 const g=new T.Group()
 for(const k of [-1,1]){
  const b=new Brush()
  const blade=rgb(k===1?'#84888c':'#cdd1cb')
  const toe=P(-.235,-.009,0),heel=P(.007,-.012,0),point=P(-.191,-.012,0)
  const base=P(-.015,-.004,k*.002),back=P(-.177,-.004,k*.002)
  const ridge=P(-.129,.016,k*.001)
  b.face(heel,point,back,base,'#eeeadf','#ffe6b7')
  b.face(back,point,toe,null,'#f7e4c1')
  b.face(base,back,ridge,P(-.014,.022,0),blade,'#769394')
  b.face(ridge,back,toe,null,blade,'#b3c3b9')
  b.bar('#854132',P(0,0,0),P(.15,-.02,0),.022,.016)
  b.ring(copper,.173,-.029,0,.057)
  b.ring(gold,.173,-.029,.007,.057)
  b.rock(gold,0,0,0,.031,.031,.023)
  const a=b.end(p.ink('HOUSE'),g,'Snips',false)!
  a.scale.y=k;a.position.z=k*.0021
 }
 return g
}
const duration={plant:1.20,water:1.54,harvest:1.12}
const impact={plant:first.plant+flight.plant,water:first.water+flight.water,harvest:.46}
export type InHand={seed:number;point:T.Vector3;size:number;rotation:T.Quaternion;eye:T.PerspectiveCamera}
export type Grip={paper:InHand;dx:number;dy:number}
type Gesture={kind:Action;index:number;seed:number;x:number;side:number;t:number;impact:boolean;drop?:InHand;lift?:ReturnType<typeof liftFromHand>}

// The gardener straightens up while sowing. Store the original grip in
// eye space so it moves with the visitor even after an oblique approach.
function liftFromHand({eye,point,size,rotation}:InHand,row:T.Object3D){
 const toEye=new T.Matrix4().multiplyMatrices(eye.matrixWorldInverse,row.matrixWorld)
 const toRow=row.matrixWorld.clone().invert()
 const palm=point.clone().applyMatrix4(toEye)
 const wrist=new T.Quaternion().setFromRotationMatrix(toEye).multiply(rotation)
 const fov=Math.tan(eye.fov*PI/360)
 const here=P(),turn=new T.Quaternion()
 return (packet:T.Group,enter:number)=>{
  if(enter<=0){packet.scale.setScalar(1);return}
  const zoom=Math.tan(eye.fov*PI/360)/fov
  const frame=toEye.multiplyMatrices(toRow,eye.matrixWorld)
  here.set(palm.x*zoom,palm.y*zoom,palm.z).applyMatrix4(frame)
  turn.setFromRotationMatrix(frame).multiply(wrist)
  // The starting depth is roughly a tenth of that of the clay. Weight
  // the near end by perspective so the paper doesn't jump at the start.
  const hand=enter/(enter+.128*(1-enter))
  packet.position.lerp(here,hand)
  packet.quaternion.slerp(turn,enter)
  packet.scale.setScalar(mix(1,size*zoom,hand))
 }
}

/** Tools move in the same metric coordinates and projection as the plants. */
export class Hands {
 private gesture?:Gesture
 private can
 private packets
 private shears
 private rain
 private grain
 private temp=new T.Object3D()
 private release=P()
 private pinch=P()
 private held?:Omit<InHand,'rotation'> & {packet:T.Group}
 constructor(p:Painter,private host:T.Group){
  this.can=wateringCan(p);this.can.scale.setScalar(.879)
  this.packets=[0,1,2].map(i=>seedPacket(p,i))
  this.shears=scissors(p)
  const clay=new T.IcosahedronGeometry(1,1)
  this.grain=new T.InstancedMesh(clay,p.ink('HOUSE'),grains)
  this.rain=new T.InstancedMesh(clay,p.ink('WET'),drops.length)
  for(const group of [this.grain,this.rain]){
   const c=group===this.grain?rgb('#bd8643'):rgb('#9eddef')
   for(let i=0;i<group.count;i++)group.setColorAt(i,rgb(c,.71+.49*drops[i][2]))
   group.frustumCulled=false
  }
  this.rain.name='Droplets';this.grain.name='Falling seeds'
  host.add(this.grain,this.rain,this.can,...this.packets,this.shears)
  this.finish()
 }
 carry(seed:number,camera:T.PerspectiveCamera,x:number,y:number,grip?:Grip){
  let g=this.held?.packet??this.packets[seed]
  if(!this.held&&this.gesture?.kind==='plant'&&this.gesture.seed===seed){
   // Two handfuls from the same packet. Reuse the geometry and material,
   // but leave the first envelope where it is until its seeds have landed.
   const copy=g.clone()
   g.parent!.add(copy)
   g=copy
  }
  // Keep the open edge just above the held finger. Picking uses the
  // same camera as rendering, with the packet in front of the clay.
  const depth=.219,px=2*Math.tan(camera.fov*PI/360)/innerHeight
  const q=P((x-innerWidth*.5)*px*depth,(innerHeight*.5-y)*px*depth,-depth)
  let size=depth*px*clamp(innerHeight*.081,46,82)/.27
  g.rotation.set(-.163,.194,-.17,'YXZ')
  g.quaternion.premultiply(camera.quaternion)
  // Grip the point under the finger. For the first part of the pull the
  // wrist turns and the paper clears the thumb by a little more each cm.
  if(grip){
   const {dx,dy,paper}=grip
   const from=paper.point.clone().applyMatrix4(camera.matrixWorldInverse)
   const hold=1-smooth(7,86,Math.hypot(dx,dy))
   from.x-=dx*px*from.z
   from.y+=dy*px*from.z
   q.lerp(from,hold)
   size=mix(size,paper.size,hold)
   g.quaternion.slerp(paper.rotation,hold)
  }
  g.position.copy(this.host.worldToLocal(q.applyMatrix4(camera.matrixWorld)))
  g.quaternion.premultiply(this.host.getWorldQuaternion(new T.Quaternion()).invert())
  g.scale.setScalar(size)
  g.visible=true
  this.held={seed,eye:camera,point:g.position.clone(),size,packet:g}
 }
 take():InHand|undefined{
  const held=this.held
  this.held=undefined
  if(held){
   held.packet.visible=false
   held.packet.scale.setScalar(1)
   if(held.packet!==this.packets[held.seed])held.packet.removeFromParent()
   return {seed:held.seed,eye:held.eye,point:held.point,size:held.size,rotation:held.packet.quaternion.clone()}
  }
 }
 begin(kind:Action,index:number,seed:number,x:number,drop?:InHand,pinch?:T.Vector3){
  if(pinch)this.pinch.copy(pinch)
  this.gesture={kind,index,seed,x,side:index===2?-1:1,t:0,impact:false,drop,lift:drop&&liftFromHand(drop,this.host)}
  this.step(0)
 }
 finish(){
  this.take()
  this.gesture=undefined
  for(const o of [this.can,...this.packets,this.rain,this.grain,this.shears])o.visible=false
 }
 step(dt:number,pinch?:T.Vector3){
  const a=this.gesture
  if(!a)return
  const {kind,seed,x,side}=a
  a.t+=dt
  const t=a.t,d=duration[kind]
  const enter=1-smooth(0,.355,t),out=smooth(d-.368,d,t)
  const edge=enter+out
  const lean=(s:number)=>smooth(.19,.461,s)*(1-smooth(d-.637,d-.25,s))
  const tilt=lean(t)
  const g=kind==='plant'?this.packets[seed]:kind==='water'?this.can:this.shears
  g.visible=true
  const q=P()
  if(kind==='harvest'){
   g.rotation.set(-.65,side<0?PI:0,.315+edge*.31,'YXZ')
   if(pinch&&!a.impact)this.pinch.copy(pinch)
   g.position.set(.146,0,0).applyQuaternion(g.quaternion).add(this.pinch)
   g.position.x+=side*edge*1.46
   g.position.y+=edge*.71
   for(let i=0;i<2;i++)g.children[i].rotation.z=(i===0?1:-1)*(.32*(1-smooth(.33,.47,t))+.074+.15*out)
  }else{
   const water=kind==='water'
   g.rotation.set(water?.061:-.163,water&&side<0?PI:.08,water?.24+tilt*.789:-.65+tilt*1.06,'YXZ')
   const tip=water?lip:P(-.026,.025,0)
   // Keep the tip inside the pot's footprint while the can leans.
   const positionAt=(s:number,k:number,off:number)=>this.release.set(x+side*((water?.158:.066)+off*.69+.019*sin(8*s)),1.208+off*1.47-.088*k,.362+.041*sin(s*6))
   const pos=positionAt(t,tilt,a.drop?out:edge)
   g.position.copy(pos).sub(q.copy(tip).multiplyScalar(water?g.scale.x:1).applyQuaternion(g.quaternion))
   if(a.lift){
    const lift=4*enter*(1-enter)
    g.position.x+=side*.153*lift
    g.position.y+=.082*lift
    a.lift(g,enter)
   }
   const field=water?this.rain:this.grain
   let n=0
   // Evaluate the lip at emission time. Raising the can never pulls
   // droplets back into the air. Each impact leaves a smaller skip.
   for(let j=0;j<(water?drops.length:grains);j++){
    const [r,angle,phase]=drops[j]
    const delay=first[kind]+phase*spread[kind]
    const travel=flight[kind]+drift*phase
    const f=(t-delay)/travel,skip=(t-delay-travel)/(water?.12+.093*phase:.099)
    if(f<0||skip>=1)continue
    const h=water?.009:.015
    const v=this.temp
    const X=x+(water?.088*side:0)+r*1.43*sin(angle),Z=.333+r*1.25*cos(angle)
    const contact=.484
    if(f<1){
     const start=positionAt(delay,lean(delay),0)
     const portion=water?.75:.17
     v.position.set(mix(start.x+portion*r*sin(angle),X,f),mix(start.y,contact,f)+4.905*travel*travel*f*(1-f),mix(start.z+portion*r*cos(angle),Z,f))
     v.rotation.set(.02,.03,water?-.128*side:phase*5+f*4)
     v.scale.set(h,water?.015+.02*f:.021,h)
    }else{
     const m=skip*(water?.076:.038)
     v.position.set(X+m*sin(angle),contact+skip*(1-skip)*(water?.19+.12*phase:.052),Z+m*cos(angle))
     v.rotation.set(.081,angle,skip*4)
     v.scale.setScalar(h*(water?.92:.99)*(1-skip**3))
    }
    v.updateMatrix();field.setMatrixAt(n++,v.matrix)
   }
   field.count=n
   field.visible=n>0
   field.instanceMatrix.needsUpdate=true
  }
  if(!a.impact&&t>=impact[kind]){a.impact=true;return 'impact'}
  if(t>=d){
   // The next envelope may already be in the visitor's hand.
   g.visible=this.rain.visible=this.grain.visible=false
   this.gesture=undefined
   return 'done'
  }
 }
}

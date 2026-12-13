import * as T from 'three'
import {branch,clamp,mix,smooth,seat,TAU} from '../geo'
import {P,Brush,rgb} from './mesh'
import { answer } from '../music/kingfisher'
import type {Painter} from './shade'

const {cos,sin,PI,atan2,exp}=Math
const ocean='#194370',blue='#277bac',aqua='#5adee4',indigo='#152840'
const cream='#fff4cd',russet='#e27e2b',fire='#ffa338',feet='#b94c27'
const up=P(0,1,0)
const [bx,bz,by,theta]=seat
const rail=P(-.53,1.11,-.353).applyAxisAngle(up,theta).add(P(bx,by,bz))
const railBearing=theta+PI
const spray=P(-23.32,.991,1.97)
const perch=P(...branch)

// This broken bough is fixed to the riverbank. The bird's toes curl around
// its narrowest span. The camera can watch both from the reading bench.
function bough(p:Painter){
 const b=new Brush()
 const elbow=P(-21.483,1.32,-3.47)
 // A worn knot where the two toes meet the top of the branch.
 b.rock('#76533b',perch.x,perch.y-.04,perch.z,.107,.045,.065,[0,.91,0],1)
 b.limb('#56362c',[P(-21.944,.37,-3.84),P(-21.75,1.015,-3.89),elbow,P(-21.22,1.546,-3.58),P(-21.078,1.604,-3.611),P(-20.74,1.639,-3.705)],[.172,.139,.111,.059,.039,.013],7,.18,.103)
 b.limb('#6c5035',[elbow,P(-21.41,1.511,-3.26),P(-21.535,1.62,-3.225)],[.059,.044,.014],7)
 b.limb('#645039',[P(-20.918,1.615,-3.65),P(-20.824,1.71,-3.49),P(-20.731,1.752,-3.46)],[.021,.013,.004],5)
 for(let k=0;k<5;k++){
  const q=k*.038
  b.rock(k%2?'#94ae35':'#607f33',-21.437+q,1.463+q*.79,-3.51-q,.073,.059,.057)
 }
 for(const sign of [1,-1]){
  const g=P(-20.834,1.69,-3.51),a=P(-20.77,1.792,-3.52+.184*sign)
  b.face(g,P(-20.844,1.743,-3.52+.093*sign),a,P(-20.716,1.781,-3.52+.127*sign),'#46873e','#c6ce59',up)
 }
 b.end(p.ink('BARK'),p.scene,'Bough under the falls')
}
function wings(p:Painter,body:T.Group,sign:number){
 const shoulder=new T.Group(),outer=new T.Group()
 shoulder.position.set(.078*sign,.051,-.006)
 shoulder.add(outer);outer.position.set(.142*sign,0,0)
 body.add(shoulder)
 const b=new Brush()
 b.rock(blue,sign*.046,0,-.013,.105,.046,.092,[0,.28*sign,0],1)
 for(let j=0;j<5;j++){
  const u=j*.024
  b.rock(j%2?ocean:blue,.088*sign,.012-u*.188,.04-u,.116,.016,.026,[0,.27*sign,0])
  b.rock(aqua,.12*sign,.034-u*.294,.038-u,.032,.007,.012,[0,.27*sign,0])
 }
 b.end(p.ink('FEATHER'),shoulder,'Secondaries',false)
 for(let k=0;k<8;k++){
  const a=.025+k*.146,l=.237-.086*k/7
  const start=P(0,-.006,.021-.0067*k)
  const tip=P(sign*l*cos(a),.015+.011*sin(3*a),.028-l*sin(a))
  const back=P(sign*(l-.04)*cos(a+.158),.004,.028-(l-.017)*sin(a+.153))
  const mid=P(sign*.094*cos(a),-.002,.02-.106*sin(a))
  b.face(start,mid,tip,back,k%2?ocean:blue,indigo,up)
  b.bar('#2d70a5',start,tip,.0041)
 }
 b.end(p.ink('FEATHER'),outer,'Primaries',false)
 return {shoulder,outer,sign}
}
export class Kingfisher{
 root=new T.Group()
 private torso=new T.Group()
 private head=new T.Group()
 private eyes=new T.Group()
 private bill=new T.Group()
 private answerAt=Infinity
 private answered=false
 onReply?:(delay:number)=>void
 get flight(){return this.airborne?this.duration:0}
 private feet=new T.Group()
 private wings:ReturnType<typeof wings>[]
 private last=0
 private from=rail.clone()
 private to=rail
 private airborne=false
 private duration=0
 private heading=railBearing
 private facing=railBearing
 private overStream=false
 private until=3.6
 private callTime=-100
 constructor(p:Painter){
  bough(p)
  const {torso,head,root,eyes}=this
  root.name='Kingfisher'
  p.scene.add(root);root.add(torso,this.feet)
  torso.add(head);head.add(eyes)
  root.position.copy(rail)
  torso.position.set(0,.174,0);head.position.set(0,.129,.079)
  const b=new Brush()
  // Burnt orange on the sternum, alternating azure coverts and a pale nape.
  b.rock(ocean,0,.008,-.016,.113,.131,.173,[-.41,0,0],2)
  b.rock(russet,0,-.018,.049,.108,.129,.15,[-.52,0,0],2)
  b.rock(fire,0,-.014,.108,.094,.119,.09,[-.29,0,0],1)
  b.rock(cream,0,.075,.144,.079,.086,.073,[-.22,0,0],1)
  b.rock('#329acf',0,.05,-.107,.081,.063,.148,[-.51,0,0],1)
  for(let j=-2;j<=2;j++){
   const d=j*.029
   b.rock(j===0?aqua:blue,d,-.061,-.199,.021,.019,.141,[-.24,-d*1.2,0])
  }
  b.end(p.ink('FEATHER'),torso,'Breast, back and tail',false)
  b.rock(blue,0,.013,0,.128,.119,.146,[-.14,0,0],2)
  b.rock('#2188af',0,.071,-.02,.112,.074,.119,[-.21,0,0],1)
  b.rock(cream,0,-.054,.063,.107,.061,.101)
  for(const side of [1,-1]){
   b.rock(russet,.094*side,-.016,.016,.037,.057,.089,[.26,0,0],1)
   b.rock(cream,.095*side,-.016,-.061,.023,.042,.062,[.39,0,0])
   b.rock(indigo,.101*side,.031,.04,.034,.033,.089,[-.02,0,0],1)
   for(let j=0;j<7;j++){
    const k=.0127*j,x=(.058+.032*cos(j*.71))*side
    b.rock(j%2?aqua:'#62b9c3',x,.115-.35*k,-.008-1.14*k,.014,.009,.021,[-.29,0,0])
   }
   b.rock('#fe9c23',.071*side,.032,.113,.036,.02,.022)
  }
  // Slender, straight beak with a dark upper ridge.
  b.limb('#272730',[P(0,.013,.108),P(0,.014,.181),P(0,.001,.342)],[.044,.032,.002],7,.01,0)
  b.end(p.ink('FEATHER'),head,'Crown and beak',false)
  head.add(this.bill)
  this.bill.position.set(0,-.014,.119)
  b.limb('#bb6430',[P(),P(0,.002,.084),P(0,.014,.219)],[.031,.018,.001],6,0,0)
  b.end(p.ink('FEATHER'),this.bill,'Lower bill',false)
  eyes.position.y=.035
  for(const sign of [-1,1]){
   b.rock('#160f13',.106*sign,0,.079,.03,.032,.032,undefined,1)
   b.rock(cream,.124*sign,.011,.097,.009)
  }
  b.end(p.ink('FEATHER'),eyes,'Eyes',false)
  for(const sign of [-1,1]){
   const x=sign*.043
   b.limb(feet,[P(x,.094,-.003),P(x,.046,-.021),P(x,.014,0)],[.019,.016,.012],6)
   for(let i=-1;i<=1;i++)b.limb(feet,[P(x,.014,0),P(x+i*.018,.012,.044),P(x+i*.017,-.008,.052)],[.008,.005,.002],5)
   b.limb(feet,[P(x,.014,0),P(x,.004,-.041),P(x,-.018,-.044)],[.009,.007,.003],5)
  }
  b.end(p.ink(),this.feet,'Folding feet',false)
  this.wings=[wings(p,torso,-1),wings(p,torso,1)]
 }
 private fly(to:T.Vector3,t:number,startled=false){
  this.from.copy(this.root.position);this.to=to
  this.heading=this.root.rotation.y
  this.facing=to===perch?1.05:to===rail?railBearing:1.44
  this.overStream=this.from.distanceTo(rail)<1.72&&to===perch
  this.last=t;this.duration=this.overStream?1.46:clamp(this.from.distanceTo(to)/4.42,.86,1.74)
  if(startled)this.duration*=.713
  this.airborne=true
  this.until=t+this.duration+(to===perch?10.3:to===rail?8.7:5.8)
 }
 inSight(camera:T.PerspectiveCamera){
  const p=perch.clone()
  p.y+=.216
  p.project(camera)
  return p.z>=-1&&p.z<=1&&Math.abs(p.x)<.7&&Math.abs(p.y)<.49
 }
 whistle(t:number,still:boolean){
  if(!still&&t-this.callTime<1.48)return false
  this.callTime=t
  if(still){
   this.root.position.copy(perch);this.to=perch;this.airborne=false
   this.facing=1.05;this.until=t+11
  }else if(this.to===perch){
   this.until=t+10
  }else this.fly(perch,t)
  this.answerAt=t+Math.max(.72,this.flight+.178)
  this.answered=still
  if(still)this.onReply?.(.72)
  return true
 }
 update(t:number,eye:T.Vector3,indoors:boolean,still:boolean){
  const {root,to,from,torso,head}=this
  root.visible=!indoors&&eye.distanceToSquared(rail)<17*17
  if(!root.visible)return
  // A footstep on the path behind the bench flushes the bird toward the
  // falls. Wait for clear space before flying back to eye level. A seated
  // visitor is close to the rail, but well clear of the lower branch.
  const nearRail=eye.distanceToSquared(rail)<2.83**2
  if((to===rail&&nearRail)||(to===perch&&eye.distanceToSquared(perch)<1.68**2)){
   if(still){
    this.to=spray;this.facing=1.44;root.position.copy(spray);this.airborne=false;this.until=t+5.8
   }else this.fly(spray,t,true)
  }else if(!still&&t>this.until){
   if(to!==spray)this.fly(spray,t)
   else if(!nearRail)this.fly(rail,t)
  }
  if(still&&this.airborne){
   root.position.copy(this.to)
   this.airborne=false
  }
  const sec=t-this.last
  const a=this.airborne?clamp(sec/this.duration):1
  const f=smooth(.055,.96,a)
  const flapping=smooth(0,.128,a)*(1-smooth(.841,1,a))
  if(this.airborne){
   const b=sin(f*PI)
   root.position.lerpVectors(from,this.to,f)
   root.position.y+=(this.overStream?.61:1.12)*b+.039*sin(t*31)*flapping
   root.position.x-=.51*b
   root.position.z+=this.overStream?2.07*b:.29*sin(f*TAU)
   const heading=atan2(this.to.x-from.x-.51*PI*cos(f*PI),
    this.to.z-from.z+(this.overStream?2.07*PI*cos(f*PI):.29*TAU*cos(f*TAU)))
   const spin=(s:number,e:number,k:number)=>s+atan2(sin(e-s),cos(e-s))*k
   root.rotation.y=spin(spin(this.heading,heading,smooth(0,.241,a)),this.facing,smooth(.714,1,a))
   if(a===1)this.airborne=false
  }else root.rotation.y=this.facing
  // Tuck the legs after take-off, lift the tail on the downstroke, brake by
  // pitching back and extending the feet before touching the branch.
  this.feet.scale.y=1-.86*flapping
  this.feet.position.y=.148*flapping
  torso.rotation.x=(.41-.39*cos(a*PI)-.89*smooth(.62,.864,a))*flapping+.044*cos(3.2*t)
  torso.position.y=.174+.004*sin(5*t)-.032*exp(-((a-.931)**2)/.0027)
  for(const {shoulder,outer,sign} of this.wings){
   shoulder.rotation.set(-.24*(1-flapping),sign*1.34*(1-flapping),sign*mix(-.41,.11+1.13*sin(31*t),flapping),'YXZ')
   outer.rotation.z=-sign*(.24+.32*sin(31*t-.61))*flapping
   outer.scale.x=.51+.49*flapping
  }
  const alert=smooth(3,.36,t-this.callTime)
  // Begin the reply on the first rendered beat after touching down. Both
  // the hinge and the audible notes stay in step with the visitor's clock.
  if(!this.answered&&this.to===perch&&t>=this.answerAt){
   this.answered=true
   this.answerAt=t
   this.onReply?.(0)
  }
  let song=0
  if(!still&&this.to===perch&&this.answered&&t-this.answerAt<1.2){
   for(const [start,length] of answer){
    const u=clamp((t-this.answerAt-start)/length)
    song=Math.max(song,sin(PI*u))
   }
  }
  this.bill.rotation.x=.224*song
  head.rotation.y=(1-flapping)*(.42*Math.tanh(3.1*sin(2.2*t))+.29*cos(1.44*t)+.49*alert)
  head.rotation.x=-.16*flapping+.42*smooth(.42,1,cos(t*1.79))*(1-alert)+.106*sin(4.71*t)
  head.rotation.z=.23*alert+.077*sin(3.39*t)
  head.rotation.x-=.16*song
  torso.scale.y=1+.034*song
  this.eyes.scale.y=1-.96*smooth(.988,1,sin(2.36*t))
  if(still&&this.to===perch){
   head.rotation.set(-.073,.19,.14)
   this.eyes.scale.y=1
  }
 }
}

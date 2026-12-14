import * as T from 'three'
import {Brush,P,rgb} from './mesh'
import {smooth} from '../geo'
import {goggles} from './goggles'
import type {Painter} from './shade'
import {aim,Demonstrator} from './demonstrator'
import {arc,cup,FireflyDrive,reach} from '../play/firefly-drive'

const {PI,sin,cos}=Math
const enamel='#175160',blue='#378083',ink='#182435',brass='#cc8240',gold='#ffcb64',cream='#ffe9ac'
const lights=['#ffb632','#63f3e8','#ff7559']
const ring:[number,number,number]=[PI/2,0,0]
const unlit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const arcPoint=(a:number,h:number,r=reach)=>P(cos(a)*r,h,sin(a)*r)
const nest=P(-.566,.434,.294)
const cable=new T.CatmullRomCurve3([
 P(cup,.198,0),P(cup+.049,.016,.16),P(.599,.018,.319),P(.357,.017,.367),
 P(-.112,.017,.386),P(-.28,.018,.37),P(-.341,.188,.355),P(-.341,.374,.309),P(-.56,.393,.296)
])
const route=new T.CatmullRomCurve3([
 nest,P(-.498,.69,.382),P(-.209,.87,.73),P(.348,.796,.714),P(.869,.704,.529),P(1.205,.771,.23),
 P(1.171,.872,.024),P(1.023,.982,.405),P(.684,1.081,.668),P(.202,.952,.611),P(-.189,.751,.476),P(-.59,.603,.25),nest
],false,'catmullrom',.5)

const rack=P(1.138,.357,.287)
const grip=.193
const pick=rack.clone().add(P(0,grip,0))
const give=P(.493,.701,.823)
// Two brief hovers at the rack and over the visitor's open hand. Both
// stops use level tangents so the catches settle before the feet lift.
const fetch=new T.CatmullRomCurve3([
 nest,P(-.463,.736,.454),P(-.131,.884,.727),P(.32,.817,.82),P(.757,.791,.727),P(1.029,.802,.546),
 P(1.138,.683,.287),pick,pick,P(1.138,.757,.287),P(1.021,.922,.56),P(.69,.869,.737),
 P(.544,.766,.82),give,give,P(.014,.782,.768),P(-.515,.697,.496),nest
],false,'catmullrom',.43)
const lift=7.5/17,pass=13.5/17

function eyelets(host:T.Group,mat:T.Material){
 const b=new Brush()
 // Slotted supports on the far end of the bench, beyond the arm's sweep.
 for(const s of [-1,1]){
  const x=rack.x+.094*s
  b.pole(enamel,x,.022,rack.z,.063,.037,10)
  b.pole(brass,x,.166,rack.z,.014,.284,9)
  b.pole(gold,x,.223,rack.z,.022,.025,9)
  b.limb(brass,[P(x-.046,.302,rack.z),P(x,.264,rack.z),P(x+.046,.302,rack.z)],[.012,.014,.012],6)
 }
 b.bar(enamel,P(rack.x-.093,.063,rack.z),P(rack.x+.093,.063,rack.z),.012)
 b.end(mat,host,'Goggle stand',false)
 const glass=new Brush()
 goggles(glass)
 return glass.end(mat,host,'Glassfin goggles',false)!
}

function rail(host:T.Group,mat:T.Material){
 const b=new Brush()
 // A continuous inlaid scale. Its ends meet the edge of the table.
 for(let j=-20;j<=20;j++){
  const a=arc*j/20
  if(j<20){
   for(const d of [-.024,.024]){
    b.bar(brass,arcPoint(a,.012,reach+d),arcPoint(a+arc/20,.012,reach+d),.008)
   }
   b.bar(enamel,arcPoint(a,.008),arcPoint(a+arc/20,.008),.013,.052)
  }
  b.bar(j%5?brass:gold,arcPoint(a,.018,reach-.017),arcPoint(a,.018,j%5?reach-.003:reach+.016),.005)
 }
 for(const j of [-1,1]){
  const p=arcPoint(arc*j,.016)
  b.pole(ink,p.x,p.y,p.z,.047,.026,12)
  b.pole(gold,p.x,.034,p.z,.022,.017,6)
  const x=nest.x+j*.223
  b.pole(brass,x,.268,.294,.017,.208,8)
  b.pole(enamel,x,.201,.294,.027,.054)
  b.rock(gold,x,.37,.294,.033,.033,.033,[0,0,0],1)
 }
 b.bar(brass,P(nest.x-.223,.368,.294),P(nest.x+.223,.368,.294),.035,.035,10)
 b.bar(enamel,P(nest.x-.163,.368,.294),P(nest.x+.163,.368,.294),.038,.038,10)
 const path=cable.getPoints(62)
 for(let i=1;i<path.length;i++)b.bar(brass,path[i-1],path[i],.017,.017,6)
 b.end(mat,host,'Graduated brass track and perch',false)
}

function wren(host:T.Group,mat:T.Material){
 const body=new T.Group()
 body.name='Clockwork wren'
 host.add(body)
 const b=new Brush()
 // Hammered teal body, pale breast, fan of five enamelled tail vanes.
 b.rock(enamel,-.014,.092,0,.176,.111,.097,[0,0,.181],1)
 b.rock('#ecac50',.043,.072,0,.118,.089,.088,[0,0,.416],1)
 b.rock(cream,.087,.094,0,.085,.077,.069,[0,0,.384],1)
 for(let j=-2;j<=2;j++){
  const a=P(-.11,.11,j*.014),tip=P(-.293+.011*j*j,.254-j*j*.009,.047*j)
  b.bar(j%2?blue:enamel,a,tip,.039,.024,6)
  b.bar(gold,tip,tip.clone().lerp(a,.12),.041,.025,6)
 }
 for(const s of [-1,1]){
  const x=.015+s*.035
  b.bar(brass,P(x,.019,0),P(x,-.058,0),.022)
  b.ring(gold,x,-.066,0,.024,[0,PI/2,0],10)
 }
 b.end(mat,body,'Burnished feathers',false)
 const face=new Brush(),head=new T.Group()
 head.position.set(.096,.189,0)
 body.add(head)
 face.rock(blue,0,0,0,.092,.092,.088,undefined,2)
 face.rock(enamel,-.017,.036,0,.095,.066,.09,undefined,1)
 face.rock(cream,.032,-.025,0,.074,.058,.082,undefined,1)
 for(const s of [-1,1]){
  face.pole(gold,.041,.015,.071*s,.031,.018,12,ring)
  face.pole(ink,.041,.015,.084*s,.022,.012,12,ring)
  face.rock(cream,.048,.021,.091*s,.007)
  face.bar(gold,P(.014,.066,s*.046),P(-.089,.114,.036*s),.017)
 }
 face.limb(brass,[P(.063,-.003,0),P(.108,-.008,0),P(.171,-.019,0)],[.033,.026,.002],5)
 face.end(mat,head,'Turned beak and glass eyes',false)
 const wings=[-1,1].map(s=>{
  const wing=new T.Group(),w=new Brush()
  body.add(wing);wing.position.set(.017,.143,.073*s)
  for(let j=0;j<6;j++){
   const a=P(.054-j*.032,0,.017*s),d=P(.071-.048*j,.011,s*(.175+.088*sin(j*.58)))
   w.bar(j%2?blue:enamel,a,d,.044,.027,7)
   w.bar(gold,d.clone().lerp(a,.15),d,.047,.029,7)
  }
  w.rock(blue,-.017,.002,.054*s,.101,.031,.071,undefined,1)
  w.pole(brass,0,.028,.034*s,.043,.026,12)
  w.ring(gold,0,.042,.034*s,.035,ring)
  w.pole(ink,0,.043,.034*s,.017,.006,6)
  w.end(mat,wing,'Hinged wing',false)
  return wing
 })
 const jewels=lights.map((tint,i)=>{
  const bulb=new Brush()
  bulb.rock(rgb(tint,1.92),.567+i*.166-1.311,.262,.27,.064,.063,.064,undefined,1)
  return bulb.end(unlit,host,'Charged lamp '+(i+1),false)!
 })
 const prize=eyelets(host,mat)
 const tangent=P()
 return (game:FireflyDrive)=>{
  const u=game.flying
  const flight=sin(PI*u),t=game.still?0:game.clock
  const first=game.fetching,path=first?fetch:route
  const effort=Math.min(1,flight*6),flap=sin(u*PI*(first?43.6:29.7))
  path.getPoint(u,body.position)
  const on=u>0||game.phase==='done'
  const wake=game.still?(on?1:0):Math.min(1,(game.count-(game.phase==='light'?1-game.pulse:0))/3)
  path.getTangent(u,tangent)
  const landing=first?1-smooth(.027,.117,Math.min(Math.abs(u-lift),Math.abs(u-pass))):0
  const yaw=first?-.43+1.72*smooth(.162,.365,u)-3.27*smooth(.39,.557,u)
   +1.149*smooth(.592,.753,u)-1.88*smooth(.822,.909,u)+2.601*smooth(.93,1,u):
   Math.atan2(-tangent.z,tangent.x)
  const tilt=effort*(1-landing)
  body.rotation.set(.161*tilt*flap,-.11*(1-effort)+yaw*(first?smooth(0,.096,u):effort),
   .008+tilt*(tangent.y*.309+.093*flap),'YXZ')
  body.position.y+=.023*tilt*flap
  head.rotation.set(0,wake*.29*sin(t*3.1),-.409+.531*wake+.128*wake*sin(t*5)-.66*landing)
  prize.visible=first&&u<.929
  if(prize.visible){
   if(u<=lift){
    prize.position.copy(rack)
    prize.rotation.set(0,0,0)
   }else if(u<pass){
    // Rotate below the toe bar, keeping it hooked throughout the turn.
    const h=(u-lift)/(pass-lift),sway=sin(h*PI)*sin(h*3*PI)*.165
    prize.rotation.set(-.123*sin(h*PI),.613*smooth(.025,.88,h),sway)
    prize.position.set(0,-.11,.004).applyQuaternion(prize.quaternion).add(body.position)
    prize.position.y-=grip-.11
   }else{
    const take=smooth(pass,.93,u)
    prize.position.copy(give)
    prize.position.y+=-grip+.068*sin(PI*take)-1.49*take*take
    prize.position.x+=.446*take;prize.position.z+=.39*take
    prize.rotation.set(-.336*take,.613,.14*take)
   }
  }
  for(let i=0;i<2;i++)wings[i].rotation.x=(i?1:-1)*(1.252*(1-effort)+.908*effort*flap+.054*wake*sin(t*4.1))
  const n=game.count-(game.phase==='light'&&game.pulse<.906?1:0)
  for(let i=0;i<3;i++)jewels[i].visible=i<n
 }
}

function firefly(host:T.Group,mat:T.Material,index:number){
 const fly=new T.Group(),shell=new Brush(),bulb=new Brush()
 fly.name='Brass firefly '+(index+1)
 host.add(fly)
 shell.rock(ink,0,.012,-.043,.042,.043,.042,undefined,1)
 shell.pole(brass,0,0,-.008,.049,.029,10,ring)
 shell.ring(gold,0,0,.012,.049)
 shell.ring(brass,0,0,.064,.041)
 bulb.rock(rgb(lights[index],2.6),0,0,.046,.049,.047,.059,undefined,2)
 for(const s of [-1,1]){
  const end=P(.048*s,.063,-.077)
  shell.bar(gold,P(0,.018,-.05),end,.006)
  bulb.rock(cream,end.x,end.y,end.z,.009)
  shell.rock(gold,.024*s,.015,-.071,.014)
 }
 shell.end(mat,fly,'Spring and watch case',false)
 bulb.end(unlit,fly,'Firefly light',false)
 const wings=[-1,1].map(s=>{
  const b=new Brush()
  b.rock('#fff5ca',s*.067,0,.027,.086,.012,.034,[0,-s*.371,0],1)
  b.bar(brass,P(),P(s*.121,.002,.024),.006)
  const wing=b.end(mat,fly,'Mica',false)!
  wing.position.set(s*.018,.019,-.021)
  return wing
 })
 return {fly,wings}
}

export function fireflyBench(room:T.Group,art:Painter,game:FireflyDrive){
 const host=new T.Group(),drive=new Demonstrator(room)
 host.name='The wren’s perch'
 host.position.copy(room.getObjectByName('ArmStand')!.position)
 room.add(host)
 for(const name of ['ArmStar','ArmStarGlow'])room.getObjectByName(name)!.visible=false
 const mat=art.ink('BRASS INSIDE')
 rail(host,mat)
 const motion=wren(host,mat)
 const flock=lights.map((_,i)=>firefly(host,mat,i))
 const cursor=new Brush()
 // One pool of light on the wood tracks the claw, even with no HUD.
 cursor.ring(cream,0,0,0,.044,ring)
 cursor.rock(cream,.046,.004,0,.021,.012,.012)
 const mark=cursor.end(new T.MeshBasicMaterial({color:0xffbe4e,side:T.DoubleSide}),host,'Aim',false)!
 const ready=mark.material as T.MeshBasicMaterial
 const spark=new Brush()
 spark.rock(rgb(cream,3.12),0,0,0,.038,.038,.038,undefined,1)
 const charge=spark.end(unlit,host,'Travelling spark',false)!
 const pos=P()
 function update(){
  const {turn,r,y,gap,angle,altitude,distance}=game.pose()
  const radians=drive.drive(aim(turn,r,y),gap)
  mark.visible=game.live||game.phase==='aim'||game.phase==='grab'
  mark.position.set(reach*cos(turn),.028,reach*sin(turn))
  mark.rotation.y=-turn
  ready.color.set(game.ready?0xa4ffe1:0xffbd58)
  mark.scale.setScalar(game.ready?1.218:1)
  charge.visible=game.phase==='light'
  if(charge.visible)cable.getPointAt(game.pulse,charge.position)
  motion(game)
  const phase=game.phase
  for(let i=0;i<3;i++){
   const {fly,wings}=flock[i],f=game.flying,t=game.still?0:game.clock
   const main=i===game.count
   fly.visible=phase==='fly'||phase==='light'&&i===game.count-1&&game.age<.264||main&&phase!=='light'
   if(!fly.visible)continue
   const fold=phase==='carry'||phase==='light'||phase==='grab'&&game.age>.113
   const scale=phase==='light'?1-game.age/.264:phase==='fly'?.717*sin(PI*f):game.bloom
   fly.scale.setScalar(scale)
   fly.rotation.set(.1,fold?.22:-.488+.393*sin(t*4.61+i),fold?0:.116*sin(6*t))
   const a=fold?1.189:.393+.554*sin(t*49+1.61*i)
   wings[0].rotation.z=-a;wings[1].rotation.z=a
   if(phase==='fly'){
    // Keep the little escorts above the wingtips and behind the lenses.
    const path=game.fetching?fetch:route
    path.getPoint(Math.max(0,f-.041*(i+1)),pos)
    fly.position.set(pos.x+.106*cos(t*5+i*2.1),pos.y+.39+.065*sin(6*t+i*2.1),pos.z+.163)
   }else if(phase==='light')fly.position.set(cup,.199,0)
   else fly.position.set(distance*cos(angle),altitude,distance*sin(angle))
  }
  return radians
 }
 update()
 return {update,host,flies:flock.map(o=>o.fly)}
}

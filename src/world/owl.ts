import * as T from 'three'
import {clamp,smooth,toWorld} from '../geo'
import {P} from './mesh'
import {Animal} from './animal'
import type {Painter} from './shade'

const {sin,cos,PI,atan2}=Math
const cream='#fff1c8',wheat='#efb769',bark='#643228',sienna='#a15c32',coal='#261d28',ochre='#e4983c'

// Front of the box is at local z=.781. Feet straddle the high point
// of the arched cap, just in front of the upstairs floor overhang.
export const mailbox=P(...toWorld('post',[-1.384,1.958,.644]))
const flight=new T.CatmullRomCurve3([
 mailbox,P(13.926,3.133,-9.326),P(13.711,3.294,-8.347),P(14.676,3.863,-6.603),
 P(15.91,4.13,-4.908),P(16.368,3.928,-2.236),P(14.682,3.537,.025),
 P(11.145,2.416,1.778),P(7.146,2.245,1.582),P(5.806,2.573,-.13),
 P(7.609,3.707,-2.303),P(10.712,4.428,-3.974),P(13.782,5.257,-4.216),
 P(16.511,4.578,-5.431),P(16.058,3.672,-7.15),P(14.67,3.119,-8.414),
 P(14.172,3.074,-9.312),mailbox
])
flight.arcLengthDivisions=256
const towards=P(),next=P()
const loop=32.713
export const nightFlight=10.163
export function glide(t:number,pos:T.Vector3){
 const f=clamp(t/nightFlight)
 // Ease over the last wingbeat at each end, with steady forward speed
 // in the middle. Sample either side for a continuous bank angle.
 const ramp=.093
 const d=f<ramp?f*f/(2*ramp):f>1-ramp?1-ramp-(1-f)**2/(2*ramp):f-ramp/2
 const u=d/(1-ramp)
 flight.getPointAt(u,pos)
 flight.getPointAt(clamp(u-.006),towards)
 flight.getPointAt(clamp(u+.006),next)
 next.sub(towards)
 return atan2(next.x,next.z)
}

function plumage(rig:Animal,parent:T.Group,s:number){
 const shoulder=new T.Group()
 shoulder.position.set(.079*s,.017,-.015)
 parent.add(shoulder)
 const arm=rig.part(shoulder,0,0,0,b=>{
  for(let i=0;i<7;i++){
   const u=i/6
   const a=P((.013+.172*u)*s,-.009,0),c=P((.017+.159*u)*s,-.018,-.182+.06*u)
   b.bar(i%2?sienna:bark,a,c,.045,.026,7)
   b.bar(wheat,c.clone().lerp(a,.29),c.clone().lerp(a,.196),.028,.026,7)
  }
  b.rock(sienna,.09*s,0,0,.135,.038,.074,undefined,1)
  b.rock(wheat,.111*s,.024,-.021,.072,.018,.049)
 })
 const wrist=rig.part(arm,.179*s,.003,-.008,b=>{
  for(let i=0;i<8;i++){
   const u=i/7
   const a=P(.045*s*sin(PI*u),.012,-.065*u)
   const c=P(s*(.298-.222*u*u),.021*(1-u),.061-.267*u)
   const m=a.clone().lerp(c,.67)
   b.bar(i%3?sienna:bark,a,m,.049,.036,6)
   b.bar(wheat,m,a.clone().lerp(c,.749),.039,.032,6)
   b.bar(i%2?bark:coal,c.clone().lerp(a,.259),c,.032,.015,6)
  }
 })
 return (t:number,spread:number,beat:number)=>{
  const phase=t*PI*6.881
  // The bird tips forward. Keep the wing stroke across its back and
  // sweep the primaries aft as they fold against the body.
  shoulder.rotation.x=-1.193*spread
  arm.rotation.set(.143+.383*(1-spread),s*(1.412-1.245*spread),
   s*((.71*beat*sin(phase)+.114)*spread-.462*(1-spread)),'YXZ')
  wrist.rotation.y=s*(.189+.143*beat*sin(phase-.336))
  wrist.rotation.z=s*(.526*beat*sin(phase-.766)-.15)*spread
  // The outer primaries stack behind the coverts as the wrist closes.
  wrist.scale.x=.281+.719*spread
 }
}

export class Owl{
 private rig=new Animal()
 private chest:T.Group
 private face:T.Group
 private feet:T.Group
 private eyes:T.Group
 private wing:ReturnType<typeof plumage>[]
 private last=0
 private clock=7.041
 private bearing=0
 private first=true
 private turn=0
 constructor(art:Painter){
  const r=this.rig
  this.chest=r.part(r.root,0,.153,0,b=>{
   b.rock(bark,0,0,-.016,.114,.144,.097,[.193,0,0],2)
   b.rock(cream,0,-.005,.038,.103,.122,.084,[.12,0,0],1)
   for(const s of [-1,1]){
    b.rock(sienna,s*.094,-.013,-.026,.052,.103,.079,[.252,0,s*.103],1)
    for(let j=0;j<3;j++)
     b.rock(ochre,(.053-j*.01)*s,-.014-j*.026,.107-j*.005,.011,.012,.005)
   }
   for(let j=-2;j<=2;j++){
    const a=P(.012*j,-.027,-.056),d=P(.034*j,-.142,-.141+.009*j*j)
    b.bar(j%2?bark:sienna,a,d,.027,.023,6)
    b.bar(cream,d,d.clone().lerp(a,.14),.024,.024,6)
   }
  })
  this.wing=[-1,1].map(s=>plumage(r,this.chest,s))
  this.feet=r.part(r.root,0,.075,0,b=>{
   for(const s of [-1,1]){
    b.rock(cream,s*.046,-.002,.028,.034,.046,.037)
    b.bar(ochre,P(s*.045,0,.032),P(s*.045,-.066,.023),.013)
    for(let i=-1;i<=1;i++)
     b.bar(ochre,P(s*.046,-.066,.016),P(s*.046+.019*i,-.071,.072),.008,.006)
   }
  })
  this.face=r.part(this.chest,0,.093,.028,b=>{
   b.rock(sienna,0,.044,0,.144,.116,.116,undefined,2)
   for(const s of [-1,1]){
    b.rock(bark,.086*s,.117,-.037,.033,.056,.042,[0,.15,-.648*s],1)
    b.rock(cream,s*.052,.032,.071,.082,.091,.056,[0,.261*s,-.134*s],2)
    for(let i=0;i<5;i++){
     const edge=(j:number)=>P(s*(.022+.065*j/5),.033+.011*((j-2.5)/2.5)**2,.129-.003*j/5)
     b.bar(bark,edge(i),edge(i+1),.0043,.0043,6)
    }
    b.rock(wheat,.11*s,.029,.066,.026,.063,.033,[.219,.143*s,.256*s],1)
    b.rock(cream,.045*s,.099,.099,.019,.061,.019,[0,0,-1.17*s])
   }
   b.rock(ochre,0,.012,.113,.022,.036,.021,[.39,0,0],1)
   b.rock(wheat,0,.031,.129,.018,.019,.013)
  })
  this.eyes=r.part(this.face,0,.042,.13,b=>{
   for(const s of [-1,1]){
    b.rock(bark,.056*s,-.001,-.019,.044,.047,.026,[0,s*.241,0],1)
    b.rock('#ffb92f',.055*s,0,0,.037,.039,.016,undefined,1)
    b.rock(coal,.054*s,0,.009,.028,.032,.016,undefined,1)
    b.rock('#fff6d1',.045*s,.011,.024,.008)
   }
  })
  r.mount(art,'The post office owl',.743)
 }
 step(time:number,eye:T.Vector3,inside:boolean,still:boolean,day:number,ready:boolean){
  const {mesh}=this.rig
  const dt=clamp(time-this.last,0,.153)
  this.last=time
  const dusk=smooth(.429,.638,day)
  mesh.visible=!inside&&ready
  if(!mesh.visible)return
  const near=eye.distanceTo(mailbox)
  // If the light changes mid-flight, finish the circuit before sleeping.
  // Never restart just because the viewer walked past a distance threshold.
  if(this.first){
   this.first=false
   if(dusk<.21)this.clock=loop-1.673
  }
  if(!still){
   if(this.clock<nightFlight||dusk>.21)this.clock=(this.clock+dt)%loop
   else this.clock=loop-1.673
  }
  const t=still?nightFlight:this.clock
  let yaw=glide(t,mesh.position)
  const take=smooth(0,.7,t),arrive=smooth(nightFlight-.701,nightFlight,t)
  const spread=take*(1-arrive)
  const wrap=(a:number)=>atan2(sin(a),cos(a))
  // Settle tail first, then turn on the cap to look down the lane.
  if(t<.701)yaw=-.333+wrap(yaw+.333)*take
  if(t>nightFlight-.701)yaw+=wrap(-.333-yaw)*arrive
  if(t>=nightFlight)yaw=-.333
  const curve=wrap(yaw-this.bearing)
  this.bearing=yaw
  const bank=dt>0?clamp(curve/dt*.183,-.447,.447)*spread:0
  const beat=spread*(1-smooth(.18,.907,sin(t*2.937))*.93)
  mesh.rotation.set(0,yaw,0)
  mesh.position.y+=spread*(.035*beat*sin(t*PI*6.881)-.036)
  this.chest.rotation.set(1.193*spread,0,bank,'ZXY')
  this.chest.position.y=.153+.004*cos(time*4)
  this.feet.rotation.x=.841*spread
  this.feet.position.z=-.061*spread
  this.feet.position.y=.075+.054*spread
  const follow=atan2(eye.x-mailbox.x,eye.z-mailbox.z)
  const attention=1-smooth(3.14,5.61,near)
  const listen=clamp(wrap(follow+.333),-1.47,1.47)*attention+.883*sin(time*1.162)*sin(time*.511)*(1-attention)
  const awake=Math.max(dusk,spread)
  if(!still)this.turn+=(listen*awake-this.turn)*(1-Math.exp(-dt*6.78))
  const nod=(1-awake)*.272+.049*sin(time*3)+attention*.24*awake
  this.face.rotation.set(-1.11*spread+nod*(1-spread),this.turn*(1-spread),.158*cos(time*2.14)*(1-spread)-.6*bank,'YXZ')
  const blink=Math.max(0,cos(time*2.319))**373
  const open=awake*(1-blink)
  this.eyes.scale.y=.028+.972*open
  this.eyes.position.z=.103+.027*smooth(0,.157,open)
  for(const flap of this.wing)flap(t,spread,beat)
  this.rig.pose()
 }
}

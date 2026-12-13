import * as T from 'three'
import {clamp,smooth,mix,random,TAU} from '../geo'
import {entrance,hollowFrame} from './hollow'
import {P,Brush,rgb} from './mesh'
import type {Painter} from './shade'

const {sin,cos,atan2,min,max}=Math
const russet='#b85f27',umber='#77371e',cinnamon='#e79743',milk='#fff2ce',shell='#ffa981'
const {right,lift,length}=hollowFrame
const outward=length.clone().negate()
const toward=P()

/** Cradled in the lip of the fallen tree. The elbows follow the nut,
 * and only the ears and eyes move while listening. */
export class Dormouse{
 readonly root=new T.Group()
 private coat=new T.Group()
 private head=new T.Group()
 private snout=new T.Group()
 private hands=new T.Group()
 private eyes=new T.Group()
 private ears=[new T.Group(),new T.Group()]
 private arms=[new T.Group(),new T.Group()]
 private observer=P()
 private since=-1
 private bearing=0
 private curiosity=0
 private out=false
 private startle=0
 private close=false
 private raise=0
 private holding=0
 private last=-1
 constructor(p:Painter){
  const {root,coat,head,hands,eyes,snout}=this
  const b=new Brush(),fur=p.ink('VELVET')
  const finish=(part:T.Group,name:string)=>b.end(fur,part,name,false)
  root.name='Hollow visitor'
  root.position.copy(entrance)
  root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,lift,outward))
  p.scene.add(root)
  root.add(coat)
  coat.add(head,hands);head.add(eyes,snout)
  b.rock(umber,0,-.108,-.165,.206,.229,.241,undefined,2)
  b.rock(cinnamon,0,-.102,-.082,.175,.182,.183,undefined,1)
  b.rock(milk,0,-.134,-.031,.143,.154,.151,undefined,2)
  finish(coat,'Soft belly')
  b.rock(russet,0,.017,-.019,.18,.146,.162,undefined,2,.38)
  b.rock(cinnamon,0,.018,.01,.163,.144,.145,undefined,2,.23)
  b.rock(milk,0,-.052,.071,.151,.099,.112,undefined,2)
  b.rock('#eca153',0,.034,.096,.078,.108,.084,[-.26,0,0],2)
  for(let i=0;i<2;i++){
   const s=i*2-1
   b.rock('#ffe4ac',.107*s,-.039,.071,.08,.084,.083,undefined,1)
   b.rock('#894321',.104*s,.025,.104,.058,.053,.051,undefined,1)
   for(let j=0;j<3;j++){
    const y=.042-j*.027
    b.limb(cinnamon,[P(.137*s,y,.028),P(.164*s,y-.026,.043),P((.188+j*.009)*s,y-.039,.039)],[.033,.024,.0008],5)
   }
   b.limb('#5d301d',[P(0,-.038,.179),P(.011*s,-.062,.184),P(.029*s,-.063,.177)],[.003,.0032,.0016],6)
   b.rock('#f09369',.114*s,-.035,.144,.027,.012,.007,[.06,.42*s,-.08],1)
   for(let j=0;j<3;j++){
    const origin=P(.058*s,-.061+j*.013,.168)
    const end=P((.261-j*.018)*s,-.133+j*.054,.178+j*.023)
    b.limb('#ffe3b3',[origin,P(.141*s,-.05+j*.011,.186),end],[.0029,.0018,.00061],4)
   }
  }
  finish(head,'Hazel cheeks')
  snout.position.set(0,-.024,.163)
  b.rock(milk,0,-.011,.003,.062,.046,.043,undefined,2)
  b.rock('#77381e',0,.008,.041,.03,.02,.021,undefined,1)
  b.rock('#ee8f71',0,.012,.046,.026,.015,.018,undefined,1)
  b.rock('#fff3cc',-.007,.019,.06,.006,.003,.003)
  finish(snout,'Sniff')
  eyes.position.y=.026
  for(let i=0;i<2;i++){
   const s=i*2-1,ear=this.ears[i],arm=this.arms[i]
   ear.position.set(.112*s,.113,-.034);head.add(ear)
   b.rock(umber,s*.028,.023,-.009,.081,.088,.039,undefined,2)
   b.rock(cinnamon,s*.031,.028,.004,.077,.085,.038,undefined,2)
   b.rock('#954425',s*.03,.029,.018,.063,.067,.031,undefined,2)
   b.rock(shell,s*.031,.038,.022,.054,.059,.033,undefined,1)
   b.rock('#ffd293',s*.014,.056,.039,.018,.018,.014)
   finish(ear,'Ear '+i)
   coat.add(arm)
   b.limb('#bc6c32',[P(0,0,0),P(0,0,.09),P(0,0,.172)],[.05,.047,.033],9,.14,.045)
   finish(arm,'Foreleg '+i)
   b.rock('#190e19',s*.104,0,.123,.046,.049,.043,undefined,2)
   b.rock('#3a1c17',s*.104,-.013,.129,.039,.031,.042,undefined,1)
   b.rock('#1c141a',s*.102,.006,.136,.037,.037,.039,undefined,1)
   b.rock(rgb('#fffdda',2.11),s*.104-.012,.019,.168,.0123,.014,.009,undefined,1)
   b.rock('#f5d194',s*.104+.015,-.014,.168,.006)
   finish(eyes,'Shining eye '+i)
  }
  b.rock('#f99c36',0,-.014,0,.068,.081,.066,undefined,2,.433)
  b.rock('#7e4226',0,.027,0,.078,.046,.078,undefined,2)
  b.rock('#c37d3a',0,.048,0,.067,.033,.07,undefined,1)
  const {range:u}=random(34249)
  for(let j=0;j<21;j++){
   const a=j*TAU/21
   b.rock(rgb('#a25d32',u(.71,1.4)),.07*cos(a),.018,.07*sin(a),.012,.016,.011)
  }
  b.limb('#8e5a31',[P(0,.073,0),P(.006,.108,0),P(.03,.122,-.009)],[.013,.009,.009],6)
  b.face(P(.017,.106,-.003),P(.047,.097,-.008),P(.094,.117,-.012),P(.047,.131,.004),'#83b642','#ced944',P(0,.6,.8))
  for(const s of [-1,1]){
   b.rock('#f7bf85',s*.064,-.02,.011,.039,.043,.052,undefined,1)
   for(let j=0;j<3;j++)b.rock(shell,s*.053,-.038+j*.02,.046,.02,.013,.022,[0,-s*.46,-s*.04],1)
  }
  finish(hands,'Acorn and paws')
 }
 step(t:number,eye:T.Vector3,watching:boolean,still:boolean){
  const {root,observer,coat,hands,head,snout,eyes}=this
  observer.subVectors(eye,entrance)
  const range=observer.length()
  const yaw=clamp(atan2(observer.dot(right),observer.dot(outward)),-.99,.99)
  // The log stays empty across the clearing. Hysteresis leaves plenty
  // of time to retreat while the hollow is still drawn. The view angle
  // controls culling, never a hard reveal in the middle of a pan.
  if(range>5.73||!watching)this.out=false
  else if(range<4.76)this.out=true
  if(!this.out&&this.curiosity===0){
   root.visible=false;this.since=-1;this.raise=this.holding=0;return
  }
  if(this.since<0){
   this.since=t;this.last=t;this.startle=-4
   this.holding=this.raise=0;this.bearing=yaw*.64
   this.close=range<1.95
  }
  const dt=min(.07,max(0,t-this.last));this.last=t
  if(!this.close&&range<2.08){this.close=true;this.startle=t}
  if(range>2.68)this.close=false
  this.curiosity=still?(this.out?1:0):clamp(this.curiosity+dt*(this.out?.711:-1.134))
  const q=this.curiosity
  // Travel below the floor of the hollow before the ear tips come
  // up through the opening. Pause to listen, then lean out to sniff.
  const ears=smooth(.04,.4,q),peek=smooth(.29,.62,q),lean=smooth(.68,.985,q)
  const tip=peek*(1-lean)
  root.visible=q>.021
  const time=t-this.since
  const alarm=still?0:smooth(0,.162,t-this.startle)*(1-smooth(.36,.986,t-this.startle))
  const rise=.21*ears+.44*peek+.35*lean
  const a=still?2.92:time%8.73
  const show=lean*smooth(1.49,2.37,a)*(1-smooth(5.78,6.986,a))
  const nibbles=smooth(2.17,2.53,a)*(1-smooth(3.79,4.49,a))
  const bite=still?0:nibbles*(.5+.5*sin(t*25.74))
  const gaze=still?0:smooth(4.71,5.29,a)*(1-smooth(6.36,6.91,a))
  const breath=still?0:.005*sin(t*4.72)
  this.bearing=mix(this.bearing,yaw,still?1:1-Math.exp(-dt*6))
  this.raise=rise;this.holding=show
  coat.position.set(-.04*tip,-.813+.375*ears+.286*peek+.157*lean+breath-.044*alarm,
   -.54+.134*ears+.11*peek+.295*lean+.068*smooth(.54,.88,q)-.191*alarm)
  coat.rotation.y=this.bearing*.471
  head.position.set(.014*tip,.031+.034*tip+.022*gaze-.009*bite,.016+.043*tip)
  head.rotation.set(-.041-.26*gaze+.077*show+.071*bite-.056*alarm,
    this.bearing*.616+.238*gaze,.192*tip+.142*gaze-.086*show+.012*bite,'YXZ')
  snout.rotation.x=still?0:.121*sin(t*18.27)+bite*.112
  const blink=still?0:Math.max(smooth(.988,1,cos(2.326*t+.5)),smooth(.981,1,cos(4.71*t+.45))*nibbles)
  eyes.scale.y=1-.94*blink
  hands.position.set(.016*show,-.23+.091*show+.006*bite+.052*(1-lean),.137+.057*show+.006*bite-.186*(1-lean))
  hands.rotation.set(-.182+show*.238-.071*bite,.226*show,-.112-.331*show+.038*bite)
  hands.updateMatrix()
  for(let i=0;i<2;i++){
   const s=i*2-1,ear=this.ears[i],arm=this.arms[i]
   const flick=still?0:.42*smooth(.78,1,cos(2.927*t+1.78*i))
   ear.rotation.set(-.02-.23*alarm,-s*(.272+.274*gaze+flick),s*(.201-flick-.697*alarm))
   arm.position.set(.14*s,-.089,-.015)
   toward.set(s*.062,-.021,.012).applyMatrix4(hands.matrix).sub(arm.position)
   arm.scale.z=toward.length()/.172
   arm.quaternion.setFromUnitVectors(front,toward.normalize())
  }
 }
}
const front=P(0,0,1)
export function visitHollow(eye:T.Vector3,forward:T.Vector3){
 if(eye.z<14.83||forward.z<-.14)return false
 toward.subVectors(entrance,eye)
 return toward.lengthSq()<83&&toward.normalize().dot(forward)>.328&&toward.dot(length)>.056
}

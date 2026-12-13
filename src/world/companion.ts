import * as T from 'three'
import {Brush,P} from './mesh'
import type {Painter} from './shade'
import type {Travel} from './travel'
import type {Lens} from './valley'
import {CatPath} from './cat-path'
import {Paws} from './paws'
import {LanternTracks} from './cat-lights'
import {toWorld,type Vec,clamp,smooth} from '../geo'
const {sin,cos,PI}=Math
export type Offering={age:number;first:boolean;still:boolean;trout:boolean;hand?:boolean}
// One clock drives the jaw, fish, packet, and the little sounds at contact.
// A quiet pause between strokes lets each bite register at a distance.
export const chews=[1.31,1.771,2.148]
export const pawDelay=1.66
export const mouth:[number,number,number]=[0,-.093,.211]
const resting={jaw:0,swallow:0,taken:0,lick:0,hold:0}
export function supperPose(age:number){
 if(age<1||age>3)return resting
 let jaw=0,swallow=0,taken=0
 for(let i=0;i<chews.length;i++){
  const t=age-chews[i]
  jaw+=smooth(-.124,.016,t)*(1-smooth(.034,.173,t))
  swallow+=smooth(.045,.158,t)*(1-smooth(.158,.329,t))
  taken+=[.314,.361,.397][i]*smooth(.001,.181,t)
 }
 const lick=smooth(2.57,2.713,age)*(1-smooth(2.73,2.927,age))
 return {jaw,swallow,taken,lick,hold:smooth(1.022,1.286,age)*(1-smooth(2.363,2.649,age))}
}
type Glance={x:number;y:number;z:number;weight:number}
export const slide=(t:number)=>smooth(1.27,1.97,t-pawDelay)
const fur='#282435',tuft='#373046',edge='#43364a',bib='#ffe3b1',paw='#262333',velvet='#31283a'
// The white forepaw can reach the packet. Solve the elbow in a vertical
// plane each frame to keep both parts of the leg joined at the wrist.
function whitePaw(m:T.Group,p:Painter){
 const foot=new Brush(),arm=new Brush(),coat=p.ink('PLAIN'),pad=new T.Group()
 m.add(pad);pad.name='White forepaw'
 foot.rock(bib,0,0,.014,.068,.05,.087,undefined,1)
 for(let j=0;j<3;j++)foot.rock(bib,(j-1)*.033,-.018,.08-(j%2===0?.012:0),.023,.024,.031,undefined,1)
 foot.end(coat,pad,'Ivory toes')
 const joints=[.076,.062].map((r,j)=>{
  arm.rock(j?velvet:fur,0,0,0,r,.66,r,undefined,2)
  return arm.end(coat,m,j?'Lower leg':'Shoulder')!
 })
 const elbow=P(),shoulder=P(),axis=P(),cross=P(),up=P(0,1,0)
 const span=(mesh:T.Mesh,a:T.Vector3,b:T.Vector3)=>{
  axis.subVectors(b,a)
  mesh.position.lerpVectors(a,b,.5)
  mesh.scale.y=axis.length()
  mesh.quaternion.setFromUnitVectors(up,axis.normalize())
 }
 return (age:number,lean:number,bat=0)=>{
  const reach=smooth(.91,1.28,age-pawDelay),home=smooth(1.96,2.43,age-pawDelay)
  const out=reach*(1-home),f=slide(age)
  const lift=.076*(sin(PI*reach)+sin(PI*home))
  const wrist=pad.position.set(-.085-(.213+.085*f)*out,.056+.040*out+lift,.165+out*(-.061+.293*f))
  if(bat>0){
   // Fold the leg back past the edge, then tap the inlay. Leave the
   // playable ranks clear even at full extension.
   wrist.y+=smooth(0,.66,bat)*.35+.071*sin(PI*bat)
   wrist.z+=smooth(.45,.97,bat)*.297-.122*sin(PI*smooth(0,.626,bat))
   wrist.x+=.065*bat
  }
  pad.rotation.y=-.41*out
  pad.rotation.x=-lift*3.7
  shoulder.set(-.092-.056*out,.381-.042*lean-.05*out,.114+.09*lean+.056*out)
  shoulder.z+=.06*bat
  axis.subVectors(wrist,shoulder)
  const h=Math.sqrt(Math.max(.00015,.219**2-.25*axis.lengthSq()))
  cross.set(-.35,-.25,-1)
  cross.addScaledVector(axis,-axis.dot(cross)/axis.lengthSq()).normalize()
  elbow.lerpVectors(wrist,shoulder,.47).addScaledVector(cross,h*.61)
  span(joints[0],shoulder,elbow);span(joints[1],elbow,wrist)
 }
}
function kettle(m:T.Group,p:Painter,nap=false){
 const bod=new Brush(),head=new T.Group(),feet=new Brush(),muzzle=new Brush(),tail=new Brush(),eyes=new T.Group()
 m.add(head);head.add(eyes)
 head.name='Moth · watch';eyes.name='Honey eyes'
 const coat=p.ink('VELVET')
 const neck=new Brush()
 const white=nap?undefined:whitePaw(m,p)
 if(nap){
  bod.rock(fur,-.019,.15,-.016,.42,.211,.294,[.013,-.33,.077],2)
  bod.rock(velvet,.24,.152,-.082,.176,.177,.17,undefined,1)
  head.position.set(-.193,.196,.127);head.rotation.set(-.46,.04,-.24)
  feet.rock(bib,-.018,.079,.235,.104,.063,.077,undefined,1)
  for(let k=0;k<3;k++)feet.rock(bib,-.046+k*.033,.061,.297-(k%2===0?.012:0),.023,.028,.027,undefined,1)
 }else{
  bod.rock(fur,0,.275,-.034,.207,.245,.204,undefined,2)
  bod.rock(fur,0,.426,.021,.188,.235,.163,[.18,0,0],2)
  bod.rock(tuft,0,.363,.063,.147,.202,.135,undefined,1)
  bod.rock('#d3beb1',0,.447,.178,.071,.084,.019,[.055,0,0],1)
  for(const s of [-1,1]){
   bod.rock(velvet,s*.149,.162,-.051,.106,.145,.153,[.08,0,.18*s],1)
   feet.rock(paw,s*.168,.05,.059,.087,.044,.111,undefined,1)
   if(s<0)continue
   feet.rock(fur,s*.082,.215,.125,.069,.169,.076,[.02,0,.078*s],1)
   feet.rock(s>0?paw:bib,s*.085,.056,.179,.068,.054,.093,undefined,1)
   for(let j=0;j<3;j++)feet.rock(s>0?paw:bib,s*.085+(j-1)*.033,.038,.245-(j%2===0?.012:0),.023,.024,.031,undefined,1)
  }
  head.position.set(0,.625,.069)
  neck.pole('#ab3d2d',0,.502,.048,.178,.069,18,[.21,0,0])
  neck.ring('#cb8031',0,.438,.226,.042)
  neck.rock('#f5bb4b',0,.44,.224,.036,.035,.012,undefined,1)
  neck.rock('#fff2bb',-.016,.455,.24,.012,.011,.004)
 }
 muzzle.rock(fur,0,.002,0,.239,.197,.2,[0,0,.02],2)
 muzzle.rock('#312738',0,-.076,.069,.177,.115,.141,undefined,1)
 const ears:T.Group[]=[]
 for(const s of [-1,1]){
  const ear=new T.Group();ear.position.set(.142*s,.097,-.011);head.add(ear);ears.push(ear)
  const b=new Brush()
  b.limb(fur,[P(0,0,.0),P(s*.025,.115,-.013),P(s*.061,.227,-.032)],[.11,.075,.008],8,.11,.04)
  b.face(P(-.061*s,.028,.118),P(.074*s,.018,.113),P(.055*s,.19,.037),null,'#a56a6a','#5f3b5b',P(0,.44,1))
  b.end(coat,ear,'Velvet ear')
  muzzle.rock(tuft,.056*s,-.066,.154,.075,.049,.048,undefined,1)
  muzzle.face(P(.125*s,-.023,.085),P(.196*s,.034,.01),P(.259*s,-.076,.055),null,fur)
  muzzle.face(P(.141*s,-.057,.078),P(.192*s,-.014,.009),P(.23*s,-.114,.035),null,fur)
  const eye=new Brush(), iris=new Brush()
  if(nap){
   muzzle.rock(edge,s*.099,.013,.166,.064,.032,.02,[0,s*.39,.13*s],2)
   const seam=[P(s*.149,.019,.155),P(s*.127,.004,.177),P(s*.101,-.001,.191),P(s*.078,.003,.20),P(s*.056,.017,.204)]
   eye.limb('#0c0814',seam,[.003,.008,.009,.008,.003],6,.0,0,0)
   muzzle.rock('#5a4459',s*.117,.067,.15,.032,.008,.009,[0,s*.42,.21*s],1)
  }else{
   eye.rock('#0f1121',s*.094,.009,.173,.064,.067,.022,[0,s*.37,0],2)
   iris.rock('#ffb837',s*.094,.009,.179,.052,.057,.022,[0,s*.37,0],2)
   eye.rock('#17101e',s*.091,.009,.193,.024,.051,.016,[0,s*.37,0],2)
   iris.rock('#fff4be',s*.089-.014,.036,.206,.011,.013,.008,undefined,1)
   muzzle.rock(edge,s*.115,.078,.15,.043,.011,.013,[0,s*.4,.24*s],1)
  }
  iris.end(p.ink('ENAMEL'),eyes,'Amber flecks');eye.end(coat,eyes,'Pupil')
  for(let k=0;k<3;k++){
   const h=-.067-.014*k
   muzzle.limb('#bca69c',[P(s*.085,h,.184),P(s*.201,h+.019*(1-k),.209),P(s*(.33-.018*k),h+.038*(1-k),.235)],[.0021,.00186,.0006],3,0)
  }
  muzzle.limb('#191322',[P(0,-.067,.205),P(s*.022,-.089,.201),P(s*.044,-.077,.196)],[.003,.003,.002],4)
 }
 muzzle.rock('#bc7168',0,-.046,.209,.027,.016,.015,undefined,1)
 const collar=neck.end(coat,m,'Saffron bell')
 const petal=new Brush()
 if(!nap){
  petal.rock('#f9efe4',.101,.465,.204,.021,.039,.015,[-.16,-.23,-.68],1)
  petal.rock('#adbfe8',.085,.45,.212,.019,.024,.009,[0,-.13,-.26],1)
 }
 const flower=petal.end(coat,m,'A petal in the collar')
 feet.end(coat,m,'One white paw')
 const body=bod.end(coat,m,'Soft coat')!
 muzzle.end(coat,head,'Moth')
 const chin=new T.Group()
 chin.name='Moth · jaw'
 chin.position.set(0,-.088,.146)
 head.add(chin)
 const lip=new Brush()
 lip.rock('#211420',0,-.012,.056,.042,.027,.015,undefined,1)
 lip.rock('#513d48',0,-.034,.038,.057,.028,.032,undefined,1)
 lip.end(coat,chin,'Chin',false)
 lip.rock('#ee938b',0,0,0,.021,.012,.031,undefined,1)
 const tongue=lip.end(coat,chin,'Pink tongue',false)!
 chin.visible=false
 const sway=new T.Group()
 m.add(sway)
 if(nap)tail.limb(tuft,[P(.27,.162,-.19),P(.392,.117,.019),P(.29,.081,.215),P(.107,.077,.254),P(-.07,.058,.246)],[.079,.079,.067,.057,.034],10)
 else tail.limb(fur,[P(.067,.111,-.141),P(.271,.077,-.212),P(.414,.07,-.125),P(.495,.092,.067),P(.459,.115,.223),P(.42,.139,.245)],[.073,.068,.059,.052,.05,.033],10)
 tail.end(coat,sway,'Curled tail')
 const shade=new Brush()
 shade.rock('#171729',0,.008,.024,nap?.39:.26,.012,nap?.22:.21,undefined,1)
 shade.end(coat,m,'Resting spot')
 const eyelids=new Brush()
 for(const side of [-1,1]){
  eyelids.limb('#161222',[P(side*.149,.005,.157),P(side*.097,-.013,.208),P(side*.046,.007,.218)],[.004,.009,.005],5,0,0)
 }
 const lid=eyelids.end(coat,head,'Contented eyes',false)!
 const tip=P()
 lid.visible=false
 return (t:number,near:number,trust:number,happy:number,dx:number,dy:number,known=false,meal?:Offering,crackle=0,dace?:Glance,bat=0)=>{
  const pulse=.016*sin(2.97*t)
  body.scale.y=1+pulse
  const age=meal?.age??-1,first=meal?.first&&!meal.hand
  const {jaw,swallow,lick,hold}=supperPose(age)
  chin.visible=jaw>0||lick>0||hold>0
  if(chin.visible){
   chin.rotation.x=.49*jaw+.087*hold
   chin.scale.y=.3+.7*Math.max(jaw,lick,.23*hold)
   tongue.visible=lick>0
   tongue.position.set(.022*sin(PI*lick),-.033+.056*lick,.061+.031*lick)
   tongue.scale.setScalar(lick)
   tongue.rotation.x=-.83*lick
  }
  if(nap){
   head.position.y=.199+pulse*.36+.024*happy
   head.rotation.z=-.24-.15*happy-.19*dx
   head.rotation.x=-.46-.17*happy+.09*dy
   ears[0].rotation.x=-.11+.084*Math.pow(Math.max(0,sin(2.2*t)),12)+happy*.23*sin(t*16.)+.27*crackle
   ears[1].rotation.z=-.139*Math.pow(Math.max(0,cos(.914*t)),17)-.123*happy
   ears[0].rotation.y=-.53*crackle
   ears[0].rotation.z=-.212*crackle
   body.scale.x=1+.006*cos(t*2.97-.66)
   sway.rotation.y=.15*happy+.024*sin(t*1.12)
   const sniff=smooth(.17,.88,age)*(1-smooth(2.56,3.64,age))
   head.position.y+=.102*sniff+.035*swallow-.016*jaw
   head.rotation.x+=.43*sniff-.15*swallow+.083*jaw
   head.rotation.z+=.18*sniff-.069*jaw
   ears[1].rotation.z+=.187*swallow
   return
  }
  const twitch=Math.max(0,sin(t*.86))**22
  const blink=Math.max(0,sin(t*1.61-.6))**79
  const look=smooth(.14,.59,age)*(1-smooth(1.08,1.32,age))
  const bite=meal?.hand?0:smooth(.45,.83,age)*(1-smooth(1.07,1.44,age))*(.94+.06*cos(20*age))
  const push=first?smooth(.87,1.35,age-pawDelay)*(1-smooth(1.96,2.31,age-pawDelay)):0
  const pleased=smooth(2.434,2.623,age)*(1-smooth(2.94,3.24,age))+
   (first?smooth(3.727,4.1,age)*(1-smooth(4.49,5.17,age)):0)
  const lean=bite+.59*push+.31*hold
  white?.(first?age:0,lean,bat)
  if(collar){
   collar.position.set(-.024*push,-.096*lean,.095*lean+.064*bite)
   if(flower){
    flower.visible=known&&(!first||age>1.02)
    flower.position.copy(collar.position)
   }
  }
  happy=Math.max(happy,pleased)
  head.rotation.set(.17-.238*near+.043*sin(t*2.28),-.16*(1-near)+.198*sin(t*.83)*(1-.68*near),.045*sin(t*1.66)+.121*near+.028*trust)
  head.rotation.x+=-.283*happy+.32*look+.42*bite+.231*dy
  head.rotation.y+=dx*.59+.134*happy*sin(t*3.8)-.46*push-.082*look
  head.rotation.z+=.129*happy-.121*bite-.18*push
  head.position.y=.628+pulse*.38+.041*happy-.211*bite-.051*push
  head.position.z=.069+.055*happy+.356*bite+.079*push
  head.position.x=-.083*dx+.021*sin(5.14*t)*happy-.031*look-.056*push
  // Aim the little nose, rather than the head pivot. The idle glance and
  // greeting can still play while the muzzle reaches the higher trout flank.
  if(meal&&bite>.6){
   const f=smooth(.6,.98,bite),up=1-bite
   tip.set(0,-.046,.209).applyQuaternion(head.quaternion).add(head.position)
   head.position.x+=f*(-.062-tip.x)
   head.position.y+=f*(.248+.16*up-tip.y)
   head.position.z+=f*((meal.trout?.549:.557)-.252*up-tip.z)
  }
  if(meal&&age<3.42){
   const lift=smooth(1.12,1.483,age)*(1-smooth(2.28,2.641,age))
   const reach=meal.hand?smooth(.228,.82,age)*(1-smooth(1.01,1.48,age)):0
   head.position.y+=.047*swallow-.028*jaw-.054*lift-.075*reach
   head.position.z+=.153*lift-.028*swallow+.029*jaw+.092*reach
   head.rotation.x+=.187*lift+.143*jaw-.163*swallow+.23*reach
   head.rotation.y-=.27*lift
   head.rotation.z+=.103*swallow-.089*hold
  }
  body.rotation.x=lean*.399+.126*bite
  body.rotation.z=push*.113
  eyes.visible=happy<.24&&bite<.78&&swallow<.395&&lick<.23
  lid.visible=!eyes.visible
  eyes.scale.y=1-.98*blink
  sway.rotation.y=(.24+.051*trust+.19*happy)*sin(t*1.49)
  sway.rotation.z=.11*happy+.05*happy*sin(t*6.89)
  ears[0].rotation.z=.12+twitch*.28;ears[1].rotation.z=-.092+twitch*.126-.22*happy;ears[0].rotation.z+=.23*happy
  ears[1].rotation.x=.196*swallow-.12*jaw
  if(dace&&!meal){
   const k=dace.weight*(1-happy)
   const yaw=clamp(Math.atan2(dace.x-m.position.x,dace.z-m.position.z)-m.rotation.y,-.64,1.15)
   head.rotation.y+=k*(yaw-head.rotation.y)
   head.rotation.x+=k*(.57-.27*dace.y-head.rotation.x)
   head.rotation.z+=k*(.081-.18*yaw)
   head.position.y-=.043*k
   head.position.z+=.05*k
   ears[0].rotation.y=.38*k
   ears[1].rotation.y=.54*k
   sway.rotation.z+=.14*k
  }else ears[0].rotation.y=ears[1].rotation.y=0
 }
}
export class Companion{
 private trail?:CatPath
 private paws?:Paws
 private tracks?:LanternTracks
 bind(t:Travel,status?:(s:string)=>void){this.trail=new CatPath(t,this.cat,status)}
 lens(base:Lens):Lens|undefined{return this.trail?.portrait(base)}
 get here(){return this.trail?.nearby??true}
 get at(){return this.trail?.place??(this.sleep.visible?'hearth':'jetty')}
 get doing(){return this.trail?.behaviour??(this.sleep.visible?'dozing':'fishing')}
 get sleeping(){return this.trail?.napping??this.sleep.visible}
 get together(){return this.trail?.together??false}
 get leading(){return this.trail?.leading??false}
 greet(){this.trail?.greet()}
 company(on:boolean){this.trail?.company(on)}
 guide(){this.trail?.guide()}
 get pin():Vec|undefined{
  if(this.sleep.visible){
   const {x,y,z}=this.sleep.position
   return [x,y+.48,z]
  }
  if(this.cat.visible){
   const {x,y,z}=this.cat.position
   return [x,y+1.2,z]
  }
 }
 private area=new T.Box3()
 private aim=P()
 hit(ray:T.Ray){
  if(!this.sleep.visible&&!this.cat.visible)return Infinity
  const nap=this.sleep.visible,{x,y,z}=nap?this.sleep.position:this.cat.position
  this.area.min.set(x-.426,y,z-.406)
  this.area.max.set(x+.426,y+(nap?.536:.986),z+.41)
  return ray.intersectBox(this.area,this.aim)?ray.origin.distanceTo(this.aim):Infinity
 }
 cat=new T.Group()
 sleep=new T.Group()
 seated;nap
 trust=0
 private clock=0
 private greeted=-4
 fed=false
 private dx=0;private dy=0
 private x=0;private y=0
 pet(){this.greeted=this.clock}
 stroke(x:number,y:number){
  this.dx=clamp(x,-.55,.55);this.dy=clamp(y,-.55,.55)
  if(x||y)this.greeted=Math.max(this.clock-.34,this.greeted)
 }
 constructor(private p:Painter){
  this.seated=kettle(this.cat,p);this.nap=kettle(this.sleep,p,true)
  // Moving silhouettes must not leave a shadow burned into the jetty.
  for(const body of [this.cat,this.sleep])body.traverse(o=>{o.castShadow=false})
  this.sleep.visible=false
  this.cat.position.set(2.824,1.535,.43);this.cat.rotation.y=-.82
  this.sleep.position.set(...toWorld('cottage',[-.94,.19,-3.76]));this.sleep.rotation.y=.15
  this.cat.name='Moth';this.sleep.name='Moth by the fire'
  p.scene.add(this.cat,this.sleep)
 }
 update(t:number,eye:T.Vector3,inside:boolean,meal?:Offering,crackle=0,dace?:Glance){
  const dt=clamp(t-this.clock,0,.07),k=1-Math.exp(-17*dt)
  this.x+=(this.dx-this.x)*k
  this.y+=(this.dy-this.y)*k
  this.clock=t
  const age=t-this.greeted
  const happy=smooth(0,.261,age)*(1-smooth(.82,1.54,age))
  const trail=this.trail
  trail?.step(t,dt,eye,!!meal&&!meal.hand)
  if(trail){
   this.cat.visible=trail.present&&!trail.napping
   this.sleep.visible=trail.present&&trail.napping
   this.sleep.position.copy(this.cat.position)
   this.sleep.rotation.copy(this.cat.rotation)
  }else this.cat.visible=!inside
  if(trail?.leading)this.tracks??=new LanternTracks(this.p,this.cat)
  this.tracks?.step(this.cat,t,!!trail?.leading,!!trail?.walking,!dt)
  if(this.cat.visible){
   const f=clamp((5-eye.distanceTo(this.cat.position))/3)
   const watch=this.at==='chair',bat=watch&&!meal&&trail?.playful?smooth(.813,.992,sin(t*.834-.2)):0
   this.seated(t,f,this.trust,happy,this.x,this.y,this.fed,meal,0,this.at==='jetty'?dace:undefined,bat)
   if(trail?.walking||trail?.looking)this.paws??=new Paws(this.cat,this.p)
   if(trail&&this.paws)this.paws.pose(t,trail.place==='track'?dt:0,trail.distance,trail.walking||!!trail.looking,trail.hop)
   if(!meal&&(watch||trail?.looking)){
    const head=this.cat.getObjectByName('Moth · watch')!
    if(watch){
     head.rotation.y=.224*sin(t*.93)+.079*sin(t*2.61)
     head.rotation.x=.243+.08*sin(t*1.73)+.245*bat
     head.position.z+=bat*.042
    }else if(trail?.looking){
     head.rotation.x=clamp(this.cat.position.y+.585-trail.looking.y,-.61,.71)
    }
   }
  }
  if(this.sleep.visible)this.nap(t,0,this.trust,happy,this.x,this.y,false,meal,this.at==='hearth'?crackle:0)
 }
}

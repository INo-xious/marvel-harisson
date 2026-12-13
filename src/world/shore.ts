import * as T from 'three'
import {height,path,random,TAU,clamp,lake,noise} from '../geo'
import {Brush,Scatter,P,rgb} from './mesh'
import {fern} from './riverbank'
import type {Painter} from './shade'

const {sin,cos,PI,abs}=Math
const up=P(0,1,0)
type Seeded=ReturnType<typeof random>

// Follow the actual contour of the noisy pool. Positive offsets go up
// onto the bank. Keep the two landings and the fishing pools clear.
function shore(a:number,d:number){
 const [x,z,rx,rz]=lake
 const X=cos(a),Z=sin(a)
 let lo=-.72,hi=.72
 for(let i=0;i<7;i++){
  const k=(lo+hi)*.5
  if(height(x+X*(rx+k),z+Z*(rz+k))>.02)hi=k
  else lo=k
 }
 const r=(lo+hi)*.5+d
 return [x+X*(rx+r),z+Z*(rz+r)] as const
}
function flags(b:Brush,r:Seeded,x:number,y:number,z:number,h:number,joint:boolean){
 const {range:u}=r
 const moss=rgb(r.pick(['#55823b','#6d9440','#5e973a','#569468']))
 for(let i=0;i<13;i++){
  const a=i*2.4,t=cos(a),s=sin(a),k=h*u(.71,1.16)
  const reach=.15+.62*i/12,w=k*u(.027,.062)
  const point=(d:number,f:number)=>P(x+k*t*(d*d*reach+.06)-s*f*w,y+k*(d-d**3*reach*.8),z+k*s*(d*d*reach+.06)+t*f*w)
  const end=point(1,0)
  const tint=rgb(moss,u(.63,1.41))
  const n=P(t*.38,.54,s*.38).normalize()
  b.face(point(0,-1),point(0,1),point(.66,1),point(.66,-1),'#19433c',tint,n)
  b.face(point(.66,-1),point(.66,1),end,null,tint,tint.clone().lerp(rgb('#d0da68'),.45),n)
 }
 if(joint){
  for(let i=0;i<3;i++){
   const end=P(x+u(-.14,.14),y+h*u(1.11,1.86),z+u(-.1,.1))
   const base=P(x,y,z),bud=end.clone().lerp(base,.21)
   b.bar('#96a24b',base,end,.007,.007,4)
   b.bar('#9b5732',bud,end.clone().lerp(base,.04),.022,.022,6)
   b.rock('#c58941',bud.x,bud.y,bud.z,.018,.027,.018)
  }
 }
}
function pad(b:Brush,r:Seeded,x:number,z:number,s:number,flower:boolean){
 const a=r.range(0,TAU),ca=cos(a),sa=sin(a)
 const t=r.pick(['#52905a','#77a559','#8da840','#549b79'])
 const c=P(x,.022,z),tip=rgb(t,1.28)
 for(let j=0;j<16;j++){
  const point=(n:number,d:number)=>{
   const k=n*(TAU-.47)/16
   const v=.99+.1*cos(k)+.037*cos(5*k)
   return P(x+s*d*v*cos(a+k),.014+.003*sin(3*k)+.024*d*d*abs(cos(k*2)),z+s*d*v*sin(a+k)*.91)
  }
  const m=point(j,.56),n=point(j+1,.56)
  b.face(c,n,m,null,'#21544c',t,up)
  b.face(m,n,point(j+1,1),point(j,1),t,rgb(tip,j%2?1:.87),up)
  if(j%3===0)b.face(c,point(j+.12,.93),point(j,.92),null,rgb(t,.85),rgb('#b4c667'),up)
 }
 if(!flower)return
 c.x-=ca*.16*s;c.z-=sa*.16*s
 const white=r.next()>.6
 for(let layer=0;layer<3;layer++)for(let j=0;j<8;j++){
  const a=(j+layer*.57)*TAU/8
  const point=(d:number,w:number,h:number)=>P(c.x+s*(cos(a)*d-sin(a)*w),.04+s*h,c.z+s*(sin(a)*d+cos(a)*w))
  const left=point(.27,-.157,.1+.16*layer),right=point(.27,.157,.1+.16*layer)
  const end=point(.59-.137*layer,0,r.range(.22,.34)+.201*layer),ridge=point(.31,0,.059+.133*layer)
  const rose=rgb(white?'#b88ba2':'#d14577',1.12+.34*layer)
  b.face(c,left,end,ridge,rose,white?'#fff0c2':'#ffbdc6')
  b.face(c,ridge,end,right,rose,white?'#fff6d2':'#ffdee3')
 }
 b.rock('#ffbd37',c.x,.071+.278*s,c.z,.175*s,.21*s,.173*s)
}

export function shoreline(p:Painter){
 const group=new T.Group()
 group.name='Tea garden shore';p.scene.add(group)
 const f=random(63206),{pick,range:u,next}=f
 const bank=new Scatter(),rushes=new Scatter(),pads=new Brush()
 const stone=['#63636c','#675351','#605860','#878078','#475664','#474150']
 // Dark shelf stone, roughened along the open edge with chips and moss.
 for(let j=0;j<88;j++){
  const a=(j+.5+u(-.46,.46))*TAU/88
  const [x,z]=shore(a,u(-.19,.26))
  if(z<-17.54&&x>23.6&&x<25.46)continue
  if(z>-9.81&&abs(x-24.46)<1.51)continue
  const quiet=noise(cos(a)*3,sin(a)*3)
  const size=clamp(.471+quiet*.54,.16,.79)*u(.56,1.19)
  const h=size*u(.46,.88)
  const y=Math.max(height(x,z)-h*.16,-h*.56)
  const rot:[number,number,number]=[u(-.21,.17),-a+u(-.32,.25),u(-.17,.11)]
  bank.rock(pick(stone),x,y,z,size*.75,h,size,rot,-1,.61)
  if(next()>.31&&h>.176){
   const tint=pick(['#537836','#657e37','#689148','#659555','#58814b'])
   for(let n=0;n<5;n++){
    const t=TAU*n/5
    bank.rock(rgb(tint,u(.76,1.23)),x+cos(t)*size*.265,y+h*.69,z+sin(t)*size*.38,size*u(.24,.43),h*.34,size*.47,rot,0,.59)
   }
   if(next()>.68)fern(rushes,f,x,y+h*.88,z,u(.211,.41))
  }
  for(let i=0;i<3;i++){
   const [X,Z]=shore(a+u(-.06,.06),u(-.64,.18))
   const L=u(.063,.235)
   bank.rock(pick(stone),X,height(X,Z)-.025,Z,L,L*u(.53,.94),L*.86,[0,a,0])
  }
  if(quiet>-.31&&next()>.29){
   const [X,Z]=shore(a+u(-.042,.042),u(-.11,.57))
   if(path(X,Z)>.22||height(X,Z)<.335)flags(rushes,f,X,height(X,Z)-.047,Z,u(.358,.73),next()>.48)
  }
 }
 // Four worn stone treads at the tea pavilion. They disappear below water.
 for(let j=0;j<5;j++){
  const w=1.53-.13*j
  const x=24.52+.031*j,z=-18.96+.235*j,h=.878-.22*j
  bank.box(j%2?'#756b67':'#66585a',x,h-.17,z,w,.33,.47,[.014,j*.019,.016])
  bank.box(j%2?'#a2937d':'#9c8880',x,h,z+.014,w+.046,.085,.488,[0,j*.019,.016])
  for(const s of [-1,1]){
   bank.rock(pick(stone),x+s*(w*.5+.183),h-.15,z,.281,.268,.34,[0,j,.09],-1)
   if(j<3)bank.rock('#6e863b',x+s*(w*.5+.194),h+.021,z,.214,.104,.266,[0,j,0])
  }
 }
 // The mason tied the steps into the bank with short runs of slate.
 // Stain at the posts and an abandoned dipper mark the old landing.
 for(const [x,z,r] of [[22.41,-17.93,.67],[22.89,-18.19,.32],[23.42,-18.13,.61],
   [25.53,-18.03,.39],[25.99,-18.23,.57],[26.65,-18.16,.48],[27.16,-17.93,.355],
   [19.74,-15.32,.68],[19.73,-14.53,.81],[19.63,-13.69,.45],[19.56,-12.99,.61]]){
   const y=height(x,z)-.093
   bank.rock('#534e56',x,y,z,r*1.14,r*.91,r*.81,[.04,x*.21,.144],-1)
   bank.rock('#737269',x,y+r*.462,z,r*1.31,r*.45,r*.79,[.084,.14,.02],-1)
   bank.rock('#648640',x-.061,y+r*.791,z,r*1.084,r*.221,r*.73,[.126,.037,-.082])
   fern(rushes,f,x,y+r*.858,z,.84*r)
 }
 for(const s of [-1,1]){
   const x=24.59+.76*s,z=-18.355,H=s>0?.861:.725
   bank.pole('#724332',x,.291,z,.084,2*(H-.291),8)
   bank.pole('#a27549',x,H,z,.087,.02,8)
   for(let j=1;j<=3;j++)bank.pole(j===2?'#87663e':'#deb065',x,H-.049-j*.022,z,.094,.022,8)
 }
 const X=25.094,Y=.922,Z=-18.87
 for(let i=0;i<14;i++){
  const t=TAU*i/14
  bank.box(i%2?'#ab6b35':'#995630',X+.159*sin(t),Y+.154,Z+.159*cos(t),.073,.313,.019,[0,t,0])
 }
 bank.pole('#396161',X,Y+.207,Z,.152,.012,14)
 for(const y of [.064,.241])bank.pole('#634236',X,Y+y,Z,.171,.023,14)
 bank.limb('#c6925c',[P(X-.156,Y+.257,Z),P(X-.146,Y+.386,Z),P(X-.083,Y+.447,Z),P(X+.083,Y+.447,Z),P(X+.151,Y+.38,Z),P(X+.159,Y+.257,Z)],[.019,.017,.022,.022,.017,.019],6)
 bank.bar('#efba6d',P(X-.063,Y+.266,Z-.036),P(X-.33,Y+.449,Z+.086),.015,.015,6)
 // Lower, denser beds frame a clear line to the drinking steps.
 for(const [x,z,h] of [[23.3,-18.18,.527],[25.72,-18.23,.47],[22.56,-17.63,.57],[27.48,-17.58,.69],[19.66,-13.44,.7],[29.7,-11.43,.71],[22.12,-10.31,.486],[27.5,-9.69,.479]]){
  flags(rushes,f,x,height(x,z)-.1,z,h,true)
 }
 for(const [x,z,h] of [[21.5,-8.2,.139],[29.28,-8.16,.138]]){
  for(let j=0;j<5;j++){
   const a=-.51*PI+u(-.96,.96)
   const path=[0,.92,1.48,2.24,2.94].map((d,i)=>{
    const A=a+.134*sin(i*1.81+j*2.17),X=x+d*cos(A),Z=z+d*sin(A)
    return P(X,height(X,Z)+[.89,.21,.11,.026,-.13][i],Z)
   })
   bank.limb('#694339',path,[h*1.2,h,h*.83,h*.51,h*.094],6,.095,.19)
  }
 }
 const made:T.Vector3[]=[]
 for(const [x,z,n] of [[21.24,-12.45,15],[21.93,-16.19,9],[26.44,-17.32,6],[28.78,-15.12,11],[28.54,-11.48,10],[23.23,-9.826,8],[26.4,-10.1,5]]){
  for(let i=0;i<n;i++){
   const X=x+u(-1,1),Z=z+u(-.66,.66),s=u(.124,.343)
   if(height(X,Z)>-.254||made.some(v=>Math.hypot(X-v.x,Z-v.z)<(s+v.y)*.87))continue
   pad(pads,f,X,Z,s,made.length%4===0&&s>.132)
   made.push(P(X,s,Z))
  }
 }
 const add=(m:T.Mesh)=>p.regions.add(m,34,17)
 bank.gather(p,'BANK',group,'Moss-backed slate').forEach(add)
 rushes.gather(p,'MEADOW',group,'Sweet flag and cattail',false).forEach(add)
 add(pads.end(p.ink('LILY'),group,'Floating lilies',false)!)
}

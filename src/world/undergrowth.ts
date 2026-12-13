import type {Color,Vector3} from 'three'
import {clamp,height,path,random,smooth,TAU} from '../geo'
import {Brush,P,rgb} from './mesh'
import {fern} from './riverbank'

type Dice=ReturnType<typeof random>
const {cos,sin,min,max}=Math
const up=P(0,1,0)

// Bands of colour grow from the attachment outward. Each cap has a
// shallow, cream-coloured underside, visible from below a fallen trunk.
export function bracket(b:Brush,rng:Dice,at:Vector3,angle:number,span:number){
 const axes=(a:number,w:number,h:number)=>{
  const t=span*(.91+.047*cos(5*a+angle))*(1-.061*sin(a*10))
  return at.clone().add(P(cos(angle+a)*w*t,h*span+.026*t*cos(a*5.11+angle)+.095*a*t,sin(angle+a)*w*t))
 }
 const cap=rng.pick(['#d8662c','#d68235','#ed8a34','#d7581d'])
 const bands=[.04,.38,.69,.76,.92,1],rise=[.17,.2,.154,.153,.111,.077]
 const pigment=['#733427',cap,'#8c3424','#c75417','#e59843']
 for(let i=0;i<8;i++){
  const start=(i-4)*.352,end=start+.352
  for(let j=0;j<bands.length-1;j++){
   b.face(axes(start,bands[j],rise[j]),axes(end,bands[j],rise[j]),
    axes(end,bands[j+1],rise[j+1]),axes(start,bands[j+1],rise[j+1]),pigment[j],undefined,up)
  }
  b.face(axes(start,1,.077),axes(end,1,.077),axes(end,.968,.002),axes(start,.968,.002),'#ffda81')
  b.face(axes(start,.968,.002),axes(end,.968,.002),at.clone().add(P(0,-.19*span,0)),null,'#eca450','#93441d')
 }
}

// Fallen leaves have a raised midrib and rest just above the local slope.
export function litter(b:Brush,r:Dice,x:number,z:number,L:number){
 const a=r.range(0,TAU),c=cos(a),s=sin(a),w=r.range(.27,.51)*L
 const leaf=(f:number,k:number,h:number)=>{
  const u=x+c*L*f+w*k*s,v=z+s*L*f-w*k*c
  return P(u,height(u,v)+.019+h*L,v)
 }
 const tint=r.pick(['#e39d32','#d48322','#b15b2b','#8a4f25','#e99131','#fecb54','#6d902b'])
 const stem=leaf(-.76,0,.02),mid=leaf(.06,0,.145),tip=leaf(.85,0,.036)
 for(const sign of [1,-1]){
  const side=leaf(.21,sign,.069)
  b.face(stem,mid,side,leaf(-.44,.69*sign,0),tint,rgb(tint,sign>.1?.8:1.14),up)
  b.face(mid,tip,side,null,tint,rgb(tint,.76),up)
 }
}

export function buttresses(b:Brush,bark:Color,x:number,z:number,radius:number,phase:number,hero:boolean){
 const stream=random(Math.floor(x*7238+z*7411))
 const {range:u}=stream
 const base=height(x,z),R=radius
 const turns=hero?9:6
 for(let i=0;i<turns;i++){
  const a=phase+i*TAU/turns+u(-.18,.16),c=cos(a),s=sin(a)
  const reach=R*u(2.92,4.94),dodge=u(-.83,.81)
  const toe=(t:number,edge:number,h:number)=>{
   const lateral=R*(dodge*sin(t*3.81)+edge)
   const X=x+t*reach*c-lateral*s,Z=z+t*reach*s+lateral*c
   const y=height(X,Z)
   return P(X,y+R*h,Z)
  }
  const pathside=path(x+c*reach*.78,z+s*reach*.78)<.12
  const color=rgb(bark,u(.81,1.29))
  const wet=rgb(color,.58)
  const bend=pathside?.47:.674
  const elbow=toe(bend,0,pathside?-.085:u(.01,.088))
  const knuckle=toe(.39,0,pathside?.08:u(.093,.237))
  const shoulder=P(x+c*R*.72,base+.87*R,z+s*R*.72)
  const start=P(x+c*R*.18,base+R*u(2.23,4.84),z+s*R*.18)
  const end=toe(pathside?.79:1,0,-.27)
  const bones=[start,shoulder,knuckle,elbow,end]
  const radii=[.144,.611,.412,.248,.027].map(v=>v*R)
  const baseIndex=b.pos.length
  b.limb(color,bones,radii,hero?10:7,.205,.084,.17)
  const fork=u(.35,.91)*(i%2?1:-1)
  b.limb(wet,[knuckle,elbow, toe(.72,fork*.72,-.078),toe(.87,fork*1.51,-.29)],
   [.205*R,.239*R,.131*R,.014*R],6,.27)
  // The crests of the bark continue down around the knee of each root.
  const high=shoulder.clone().add(P(c*R*.38,.19*R,s*R*.38))
  const middle=knuckle.clone().add(P(0,.366*R,0))
  const low=elbow.clone().add(P(0,.194*R,0))
  if(hero)b.limb(rgb(color,1.51),[start,high,middle,low,end],[.009,.104,.084,.041,.005].map(v=>v*R),5,.11,.19,.12)
  // Let the earth swallow each side root where the walking surface begins.
  for(let j=baseIndex;j<b.pos.length;j+=3){
   const X=b.pos[j],Z=b.pos[j+2],w=smooth(.61,-.106,path(X,Z))
   if(w>0){
    b.pos[j+1]-=w*max(0,b.pos[j+1]-height(X,Z)+.095)
    for(let c=0;c<3;c++)b.col[j+c]*=1-w*.47
   }
  }
  if(!hero)continue
  if(i%3!==1){
   const count=i%2?4:7
   for(let j=0;j<count;j++){
    const spot=middle.clone().lerp(low,u(0,.94))
    const k=u(.045,.174)*R
    b.rock(stream.pick(['#87963a','#617831','#7c953c','#99a94e']),spot.x+u(-.048,.048),spot.y-.034,spot.z+u(-.062,.062),k*1.31,k,k*1.16,undefined,0,.49)
   }
  }
  for(let v=0;v<6;v++){
   const leaf=toe(u(.41,1.24),u(-.92,1.02),0)
   litter(b,stream,leaf.x,leaf.z,u(.064,.159))
  }
 }
 if(hero){
  for(let i=0;i<13;i++){
   const a=.17+2.41*i,reach=u(1.53,2.98)*R
   const X=x+reach*cos(a),Z=z+reach*sin(a)
   if(path(X,Z)<.16)continue
   const h=u(.156,.39),y=height(X,Z)-.028
   b.rock(stream.pick(['#355b2d','#52682c','#54782a']),X,y,Z,h*.68,h*.52,h*.8,undefined,-1,.48)
   if(i%2===0)fern(b,stream,X,y,Z,h*1.76,'#87a543')
  }
  // Cracked bark catches a little warm sky light above the dark roots.
  for(let i=0;i<17;i++){
   const a=phase+i*TAU/17
   const along=[.35,1.07,1.66,2.23,2.97,3.54].map((h,j)=>{
    const b=a+.076*sin(h*3.51+i)
    const k=[1.21,1.025,.98,.962,.924,.85][j]
    const tilt=clamp((h-1)/3.42)
    return P(x+R*(k*cos(b)+cos(phase)*(tilt-.223)),base+h*R,z+R*(k*sin(b)+sin(phase)*(tilt-.223)))
   })
   b.limb(rgb(bark,u(.56,1.79)),along,[.005,.071,.044,.058,.032,.006].map(w=>w*R),5,.26,.11)
  }
  for(const [a,h,n] of x<0?[[.24,1.36,5],[1.94,2.52,2],[-1.56,1.29,4]]:[[.42,1.08,3],[1.66,2.25,4],[-1.31,2.64,2]]){
   for(let i=0;i<n;i++){
    const angle=a+u(-.21,.27)+.212*i
    const shift=max(.02,min(.64,(h-1)*.36))
    const X=x+R*(.882*cos(angle)+(shift-.186)*cos(phase))
    const Z=z+R*(.882*sin(angle)+(shift-.186)*sin(phase))
    bracket(b,stream,P(X,base+(h+i*.134+u(-.04,.062))*R,Z),angle,u(.35,.87)*R)
   }
  }
 }
}

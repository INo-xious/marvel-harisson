import {Brush,P,rgb,type Paint} from './mesh'
import {random,TAU} from '../geo'

const {cos,sin,PI}=Math
const glazes=['#b85231','#387e70','#535584']
const slip=['#ffc47a','#ecdaa3','#ffdb83']
const bronze='#b16c42',gold='#e0ab6c'
const radius=(y:number)=>.263+(y-.078)*.246
// Lathe the clay around the actual sill anchor. Incised marks and a band
// of pale slip follow that radius instead of facing the visitor's camera.
export function pot(clay:Brush,soil:Brush,x:number,z:number,key:number){
 const glaze=glazes[key],paint=slip[key],N=34
 const tint=(f:number)=>rgb(glaze,f)
 const rnd=random(234+key*105)
 const row=(i:number,y:number,r:number)=>P(x+r*sin(i*TAU/N),y,z+r*cos(i*TAU/N))
 const profile:[number,number,Paint][]=[
  [-.014,.231,'#4a302b'],[.018,.254,'#733933'],[.024,.264,bronze],[.051,.266,bronze],[.06,.271,gold],
  [.07,.261,tint(.62)],[.088,radius(.088),glaze],[.102,radius(.102),tint(1.32)],[.114,radius(.114),glaze],
  [.321,radius(.321),glaze],[.36,radius(.36),tint(.52)],[.366,.35,tint(.44)],[.374,.369,bronze],
  [.391,.371,gold],[.397,.367,tint(.55)],[.457,.371,glaze],[.467,.377,bronze],[.478,.37,paint],
  [.483,.329,gold],[.455,.318,tint(.32)],[.417,.308,'#452825']
 ]
 for(let j=1;j<profile.length;j++){
  const [y0,r0]=profile[j-1],[y,r,c]=profile[j]
  for(let i=0;i<N;i++){
   const a=(i+.5)*TAU/N
   const F=(1+.032*sin(7*a+key)+.033*cos(a*13.27))
   const n=P(sin(a)*(y-y0),r0-r,cos(a)*(y-y0)).normalize()
   clay.face(row(i,y0,r0),row(i+1,y0,r0),row(i+1,y,r),row(i,y,r),rgb(c,F*(j===9?.72:.91)),rgb(c,F),n)
  }
 }
 for(let i=0;i<N;i++){
  const a=TAU*(i+.5)/N
  clay.rock(paint,x+.368*sin(a),.426,z+.368*cos(a),.009,i%2?.009:.019,.009)
 }
 function mark(a:number,y:number,h:number,w:number,angle:number,c:Paint=paint){
  const v=(dx:number,dy:number)=>{
   const A=a+(dx*cos(angle)+dy*sin(angle))/.306
   const Y=y+dy*cos(angle)-dx*sin(angle),r=radius(Y)+.0034
   return P(x+r*sin(A),Y,z+r*cos(A))
  }
  const n=P(sin(a),-.246,cos(a)).normalize()
  clay.face(v(0,-h),v(w,0),v(0,h),v(-w,0),c,rgb(c,1.13),n)
 }
 // Three traditions in the same clay. Sunbursts, paired willow leaves,
 // then the constellation that is reflected down at the brook.
 for(let j=-3;j<=3;j++){
  const a=j*.687+(key===0?.058:0)
  if(key===0){
   const s=j%2?.64:1
   clay.rock(paint,x+.296*sin(a),.218,z+.296*cos(a),.025*s,.025*s,.025*s)
   for(let i=0;i<8;i++){
    const t=i*PI/4
    mark(a+.18*s*sin(t),.218+.057*s*cos(t),s*.029,s*.009,t)
   }
  }else if(key===1){
   const k=j%2?-1:1
   for(let i=0;i<4;i++){
    const c=a+k*.053*(i-1.5)
    mark(c,.152+.043*i,.036,.004,.35*k)
    for(const s of [-1,1])mark(c+s*.091,.157+.043*i,.033,.011,.82*s+.21*k,s===k?paint:'#9ebd9a')
   }
  }else{
   const Y=.214+.023*sin(j*7)
   for(let k=0;k<2;k++)mark(a,Y,k?.043:.076,k?.009:.014,PI/2*k)
   mark(a+.34,.236-.042*cos(j),.028,.009,0)
   mark(a+.34,.236-.042*cos(j),.018,.004,PI/2)
   mark(a+.189,.181+.03*sin(j),.007,.007,0)
  }
 }
 // Raised, rough compost just below the lip. UVs measure the patch of
 // damp earth in each pot. Pebbles use the same coordinates as the bed.
 const first=soil.size,up=P(0,1)
 for(let j=0;j<=7;j++){
  const r=j*.046
  for(let i=0;i<N;i++){
   const v=row(i,.474-.019*(j/7)**3+rnd.range(-.009,.007)*(j===0?0:1),r)
   const c=rgb('#734433',rnd.range(.58,1.25)*(j===7?.51:1))
   soil.add(v,up,c)
   const k=first+j*N+i,h=first+j*N+(i+1)%N
   if(j)soil.idx.push(k-N,k,h,h,h-N,k-N)
  }
 }
 for(let j=0;j<61;j++){
  const a=rnd.range(0,TAU),r=rnd.range(.042,.305),s=rnd.range(.007,.024)
  const y=.475-.019*(r/.322)**3
  const color=rnd.pick(['#462f2a','#512925','#7d5034','#96593e','#ad734b','#603830'])
  soil.rock(color,x+cos(a)*r,y,z+sin(a)*r,s,.011,s*.72,[0,a,.24])
 }
 for(let i=first;i<soil.size;i++){
  soil.uv[2*i]=key+.5+(soil.pos[3*i]-x)*1.44
  soil.uv[2*i+1]=.5+(soil.pos[3*i+2]-z)*1.44
 }
}

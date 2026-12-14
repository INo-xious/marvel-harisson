import * as T from 'three'
import {random,smooth} from '../geo'
import {Brush,P,rgb} from '../world/mesh'

const {abs,sin,cos,pow,exp,max,sqrt}=Math

// Mooncap assembles the return passage behind its loading screen. On
// the walk to the river, the same work can span several visible frames.
export function passageRock(parent:T.Object3D,deep=false){
 const work=shapePassage(parent,deep)
 let step=work.next()
 while(!step.done)step=work.next()
 return step.value
}

// Build in metres from the sill. The first few metres let the visitor
// keep walking straight. A spur of rock hides the turn beyond the pools.
export function* shapePassage(parent:T.Object3D,deep=false){
 const r=random(deep?272943:492739),u=r.range
 const stone=new Brush(),spar=new Brush()
 const slate=['#667296','#565b85','#5d5b77','#474965','#525073','#536983']
 const floor=['#6b7085','#85788a','#655d79','#636a87']
 const bend=deep?-1:1
 const axis=(d:number)=>bend*(.083*sin(d*1.69)-.157*smooth(.75,2.41,d)+3.58*smooth(3.084,7.829,d))
 const bed=(d:number)=>.017+.148*smooth(.645,1.774,d)-.264*smooth(2.19,4.168,d)+.103*smooth(4.31,5.339,d)
 const wide=(d:number)=>1.034+.111*sin(d*3.8)+.215*smooth(.931,1.87,d)-.217*smooth(2.124,3.13,d)+.452*smooth(3.48,5.19,d)
 const roof=(d:number)=>2.311+.124*sin(d*3.91)+.394*smooth(.601,1.876,d)-.436*smooth(2.09,3.227,d)+.615*smooth(3.539,4.431,d)
 const p=(x:number,y:number,d:number)=>P(x+axis(d),y+bed(d),d)
 // Successive ledges lean in opposite directions. Shared rings seal
 // the cracks between overhangs, including the roof and the floor.
 const profile=[
  [-1.12,-.16],[-.91,.144],[-1.02,.263],[-.971,.62],[-.836,.779],[-.772,.844],
  [-.432,.946],[-.121,1],[.227,.986],[.536,.935],[.76,.863],[.922,.627],
  [1.097,.572],[1.041,.394],[.96,.211],[1.21,-.144],[.577,-.107],[-.42,-.098],
 ]
 const stations=[-.083,.216,.47,.892,1.138,1.793,2.216,2.475,2.93,3.161,3.614,4.246,4.728,5.263,6.094,6.512,7.494]
 const rings=stations.map((d,j)=>profile.map(([x,y])=>{
  const z=d+(j>0?u(-.104,.104):0)
  return p(wide(d)*x*u(.944,1.118),roof(d)*(y+u(-.046,.046)),z)
 }))
 for(let j=1;j<rings.length;j++){
  const a=rings[j-1],b=rings[j]
  for(let i=0;i<a.length;i++){
   const k=(i+1)%a.length
   stone.face(a[i],a[k],b[i],null,r.pick(slate))
   stone.face(b[i],a[k],b[k],null,r.pick(slate))
   if(j===rings.length-1)stone.face(b[i],b[k],p(0,1.1,stations[j]),null,'#111022')
  }
 }
 yield
 // Broken bedding planes, jutting lintels and a splintered underside.
 for(const side of [-1,1]){
  for(let j=0;j<11;j++){
   const d=j*.562+u(.051,.418)
   const t=wide(d),y=roof(d)
   const tilt=u(-.41,.19)*side
   for(let k=0;k<4;k++){
    const f=k*.258+u(.047,.192)
    const w=u(.263,.527)+(f>.784?.163:0)
    const q=p(side*(t*(f>.786?.763:.932)+w*.473),f*y,d+u(-.218,.228))
    stone.rock(r.pick(slate),q.x,q.y,q.z,w,u(.269,.574),u(.414,.773),[u(-.32,.18),u(-.364,.53),tilt],-1,.29)
    if(k===1||k===3){
     stone.rock('#34345a',q.x-side*.069,q.y-.184,q.z,w*1.083,.114,.591,[.134,-.24,tilt],-1,.43)
    }
   }
   const a=p(side*t*u(.723,.942),.091,d)
   stone.rock(r.pick(slate),a.x,a.y,a.z,u(.193,.394),u(.153,.454),.521,[.137,d,tilt],-1,.39)
  }
  yield
 }
 for(const [x,d,length,span] of [[.33,.314,.29,.571],[-.463,.124,.403,.542],[-.342,1.729,.57,.653],[.701,2.724,.517,.547],[-.148,3.213,.287,.842],[-.51,4.23,.668,.943],[.447,4.82,.493,.674]]){
  const q=p(x,roof(d),d)
  stone.rock(r.pick(slate),q.x,q.y+.119,q.z,span,.333,.625,[.23,.17,x*.483],-1)
  for(let j=0;j<6;j++){
   const s=u(-.71,.76)*span
   const b=q.clone().add(P(s,.198,u(-.374,.217))),h=length*u(.741,1.347)+.133
   const radius=u(.072,.157)
   stone.limb(r.pick(slate),[b,b.clone().add(P(.028,-h*.62,.031)),b.clone().add(P(u(-.059,.111),-h,-.026))],
    [radius*1.57,radius*.71,.004],5,.223,.29)
  }
 }
 // A continuous, worn footpath and a few shelves of damp bedrock. The
 // ledges cross at different angles; the lighter stones lead around the bend.
 let previous:T.Vector3[]=[]
 for(let j=0;j<=27;j++){
  const z=j===0?-.121:j*.276
  const next=[-1.26,-.637,-.288,.145,.51,1.274].map((x,i)=>{
   const d=z+(j===0?0:u(-.089,.089))
   return p(x*wide(d)+.078*sin(j*.613+i),.007+u(-.024,.018)+.026*x*x,d)
  })
  if(j)for(let i=0;i<next.length-1;i++){
   const a=previous[i],b=previous[i+1],c=next[i+1],e=next[i]
   const tone=r.pick(i===0||i===4?slate:floor)
   stone.face(a,e,b,null,tone)
   stone.face(b,e,c,null,rgb(tone,u(.817,1.067)))
  }
  previous=next
 }
 for(const [d,x,w,z] of [[.345,-.22,.42,.27],[.943,.119,.459,.324],[1.261,-.151,.631,.226],[1.825,-.21,.388,.238],[2.36,.175,.582,.383],[2.961,-.187,.453,.279],[3.666,.197,.547,.342],[4.296,-.146,.461,.274],[4.826,0,.582,.312]]){
  const a=p(x,-.027,d)
  stone.rock(r.pick(floor),a.x,a.y,a.z,w,.079,z,[.002,u(-.573,.726),u(-.049,.063)],-1,.541)
 }
 for(let j=0;j<93;j++){
  const d=u(.029,5.379),w=u(.014,.134),a=p((j%2?1:-1)*u(.371,.842)*wide(d),.034,d)
  stone.rock(r.pick(slate),a.x,a.y,a.z,w,w*u(.25,.725),w*u(.53,1.347),[0,d,.089],0,.36)
 }
 yield
 // Crystals emerge in seams. The small lamps of light mark different
 // distances along the wall, with the brightest pool just past the bend.
 const lights:{q:T.Vector3,hue:T.Color,f:number}[]=[]
 const lamp=(q:T.Vector3,hue:string,f:number)=>lights.push({q,hue:rgb(hue),f})
 const aqua='#60e4ef',violet='#b884ff',honey='#ffb568'
 const last=deep?honey:aqua
 lamp(p(.026,1.397,-.81),'#a6b9ef',1.36)
 lamp(p(-.103,1.63,1.89),'#596bb6',.26)
 lamp(p(bend*.247,.981,4.888),last,2.63)
 lamp(p(bend*.164,.71,3.914),last,deep?1.08:.47)
 for(const [s,d,size,count] of [[-1,.617,.264,4],[1,1.32,.312,5],[-1,2.752,.584,5],[1,3.804,.481,3],[-1,4.69,.652,5],[1,5.431,.833,4]]){
  const side=bend*s,a=p(side*wide(d)*.737,-.044,d)
  const hue=d>3?last:s>0?violet:aqua
  const ink=rgb(hue)
  const base=d<2?.153:.214
  stone.rock('#46416a',a.x,a.y,a.z,.328,base+.053,.344,[.132,.524,-.192],-1)
  lamp(a.clone().add(P(-side*.092,base+size*.49,0)),hue,d<2?.432:.786)
  for(let i=0;i<count;i++){
   const t=i*2.39,span=i===0?0:.14
   const origin=a.clone().add(P(cos(t)*span,base*.531,sin(t)*span))
   const h=size*(i===0?1.15:u(.421,.939)),rad=h*u(.108,.183)
   const dir=P(cos(t)*span-side*.11,h,sin(t)*span)
   spar.limb(ink.clone().multiplyScalar(u(.38,.79)),
    [origin,origin.clone().addScaledVector(dir,.728),origin.clone().add(dir)],
    [rad,rad*.732,.003],5,.019,.04,.171)
   if(i===0){
    const tip=origin.clone().add(dir)
    spar.rock('#dcffff',tip.x,tip.y-.036,tip.z,.014,.043,.014,[0,0,side*.191])
   }
  }
 }
 // Each cap sits on a curved stem anchored inside its rock shelf.
 for(let j=0;j<8;j++){
  const z=.441+j*.614,s=j%2?1:-1
  const q=p(s*wide(z)*.884,u(.682,1.335),z)
  stone.rock(r.pick(slate),q.x+s*.089,q.y,q.z,.383,.124,.411,[.087,0,.081*s],-1)
  for(let i=0;i<4;i++){
   const b=q.clone().add(P(-s*u(.088,.158),.002,u(-.166,.163)))
   const a=b.clone().add(P(-s*.061,u(.135,.232),.025))
   stone.limb('#799baa',[b,b.clone().lerp(a,.5).add(P(-s*.024,0,.018)),a],[.022,.015,.018],5)
   spar.rock(rgb(j%3?aqua:violet,u(.231,.836)),a.x,a.y,a.z,.051,.031,.049,[0,z,s*.157],0,.63)
  }
 }
 // Bake diffuse bounce and contact shading on the actual facets. No
 // per-frame lights or extra passes are required at either threshold.
 function* bake(b:Brush,glowing=false){
  const {pos,nor,col}=b
  const normal=P(),v=P(),towards=P()
  for(let i=0;i<pos.length;i+=3){
   if(i%3072===0)yield // shade a thousand vertices at a time
   const q=v.fromArray(pos,i),n=normal.fromArray(nor,i)
   const {x,y,z}=q
   const y0=y-bed(z),side=(x-axis(z))/wide(z)
   if(!glowing){
    const ao=(.448+.552*smooth(.018,.624,y0))*(1-.67*smooth(.646,1.17,abs(side)))
    const f=.067+.033*cos(z*3.638)
    let red=f,green=f*1.11,blue=f*1.48
    for(const {q:source,hue,f} of lights){
     const dir=towards.subVectors(source,q)
     const h=dir.lengthSq(),cross=max(0,n.dot(dir)/sqrt(.001+h))
     const k=f*(.126+.874*cross)*exp(-h*.647)/(.18+h)
     red+=k*hue.r;green+=k*hue.g;blue+=k*hue.b
    }
    // Rainwater catches the light along the edges of the path.
    const wet=y0<.175?max(0,n.y)*(.13+.27*pow(.5+.5*sin(z*27.13+x*8),4)):0
    const shade=(.302+.698*ao+.29*max(0,n.y))*(1-.38*smooth(.59,2.769,z))*(1-smooth(4.71,7.21,z))
    col[i]*=(red+wet*.333)*shade
    col[i+1]*=(green+wet*.724)*shade
    col[i+2]*=(blue+wet)*shade
   }
   const s=deep?-1:1
   pos[i]=(deep?2.6:0)+s*x*(deep?1.15:.921)
   pos[i+1]=(deep?4.491:1.456)+y*(deep?1.201:.964)
   pos[i+2]=(deep?16.18:-4.938)-s*z
   nor[i]*=s;nor[i+2]*=-s
  }
 }
 yield* bake(stone)
 yield* bake(spar,true)
 yield
 // One opaque batch per scene. Keep the same vertex layout as the shore.
 for(const v of spar.idx)stone.idx.push(stone.size+v)
 for(const a of ['pos','col','nor','uv'] as const)for(const v of spar[a])stone[a].push(v)
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false})
 return stone.end(material,parent,'The dark passage',false)!
}

import * as T from 'three'
import {TAU} from '../geo'
import {Brush,P,rgb} from '../world/mesh'
import {drawSeedEnvelope} from '../world/tools'
import {goggles} from '../world/goggles'
import {paperBird} from './skiff'

const {PI,sin,cos}=Math
const brass='#e2a24b',gold='#ffc96a',ink='#162f39',belt='#703825',thread='#ebbf79'
const green='#22736c',blue='#277c9d',copper='#b35832',hide='#a84e29',wine='#8f3829',ivory='#ffedbe'
const star=(b:Brush,x:number,y:number,z:number,r:number,tint:string)=>{
 b.rock(tint,x,y,z,r*.29,r,r*.24,[0,0,0],0)
 b.rock(tint,x,y,z,r*.74,r*.26,r*.22,[0,0,0],0)
}
function creel(b:Brush){
 const n=24
 const wicker=(i:number,t:number,shift=0)=>{
  const u=i*TAU/n,r=.86+.14*sin(PI*t)+shift
  return P(.315*r*sin(u),.345*t-.179,.202*r*cos(u))
 }
 for(let i=0;i<n;i++){
  const s=i%2?1:-1
  b.bar('#955025',wicker(i,.02),wicker(i,1),.019,.016,5)
  for(let j=0;j<9;j++){
   const offset=s*(j%2?.053:-.053)
   const a=(j+.11)/9,z=(j+1.02)/9
   b.face(wicker(i,a,offset),wicker(i+1,a,-offset),wicker(i+1,z,-offset),wicker(i,z,offset),
    i%3?'#af622e':'#af6635',i%2?'#ffc177':'#e9a84b')
  }
  for(const y of [0,.945,1.027])b.bar(y===1.027?gold:hide,wicker(i,y,.04),wicker(i+1,y,.04),.016,.014,6)
  b.face(wicker(i,0),wicker(i+1,0),P(0,-.179,0),null,belt)
 }
 b.rock('#335341',0,.15,0,.28,.085,.153,[0,0,.032],1)
 for(const s of [-1,1]){
  b.rock(s>0?'#548238':green,s*.095,.208,.045,.136,.043,.096,[.11,.03,s*.23],1)
  b.bar('#a6bb61',P(0,.248,.06),P(.205*s,.255,.023),.005)
  const tail=P(.344,.25+.091*s,-.017)
  b.face(P(.117,.157,-.004),tail,P(.314,.254,.023),null,'#9f4d29','#f29b60')
 }
 const handle=Array.from({length:19},(_,i)=>P(.275*cos(i*PI/18),.148+.247*sin(i*PI/18),-.019))
 b.limb(belt,handle,handle.map(()=>.018),6,0,0,0)
 b.box(hide,0,.11,.213,.071,.162,.023,[.21,0,0])
 b.pole(gold,0,.075,.225,.02,.009,10,[PI/2,0,0])
}
function lantern(b:Brush,mint=false){
 const n=8
 const p=(i:number,y:number,r:number)=>P(r*sin(TAU*(i+.5)/n),y,r*cos(TAU*(i+.5)/n))
 for(let i=0;i<n;i++){
  const a=(y:number,r:number)=>p(i,y,r),d=(y:number,r:number)=>p(i+1,y,r)
  const glass=mint?rgb('#70fff0',2):rgb('#ffb542',2)
  b.face(a(-.209,.182),d(-.209,.182),d(.181,.201),a(.181,.201),glass,mint?rgb('#cafbdd',2.8):rgb('#ffdf78',2.9))
  // The cage and folded flower round the cap are modelled on all sides.
  b.bar(ink,a(-.227,.188),a(.207,.213),.018,.013,6)
  b.bar(gold,a(-.204,.194),a(.198,.213),.008,.008,5)
  b.face(a(.23,.274),d(.23,.274),d(.359,.072),a(.359,.072),i%2?green:'#145450',ink)
  b.face(a(-.286,.152),d(-.286,.152),d(-.217,.237),a(-.217,.237),ink,green)
  b.bar(brass,a(.231,.274),a(.36,.073),.008,.011,6)
  const mid=(y:number,r:number)=>p(i+.5,y,r)
  for(const j of [-1,1]){
   b.bar('#944323',p(i+.5+.37*j,.188,.206),mid(.105,.195),.009)
   b.bar('#7e3f25',p(i+.5+.42*j,-.202,.194),mid(-.12,.187),.012)
  }
  b.bar('#914227',mid(-.083,.191),mid(.051,.194),.013,.023)
  b.bar('#914227',p(i+.35,-.017,.196),p(i+.65,-.017,.196),.014)
  const pin=mid(-.013,.207)
  b.rock(brass,pin.x,pin.y,pin.z,.019,.029,.019)
 }
 for(const [y,r,h,c] of [[-.317,.167,.036,ink],[-.301,.177,.012,brass],[-.27,.165,.023,green],[-.23,.224,.023,brass],[-.212,.223,.018,ink],[.191,.238,.029,ink],[.211,.269,.018,brass],[.225,.252,.026,green],[.363,.081,.041,brass],[.392,.048,.034,ink]] as const)b.pole(c,0,y,0,r,h,n,[0,PI/8,0])
 b.ring(gold,0,.461,0,.084)
 b.rock(brass,0,.412,.024,.032)
}
/** A crook of bent willow carries the ring from the right edge of the view.
 * The brass hook goes through the eye, leaving the lamp free to swing. */
export function lampHandle(material:T.Material){
 const root=new T.Group(),b=new Brush()
 const curve=[P(.038,.501,-.069),P(.004,.477,-.062),P(-.012,.472,.009),P(.001,.494,.077),P(.027,.561,.092),P(.065,.604,.054),P(.14,.62,0),P(.256,.606,-.026)]
 b.limb(brass,curve,[.012,.015,.017,.018,.02,.022,.022,.032],8,.06,0,0)
 b.rock(gold,.04,.505,-.066,.022)
 const tip=P(.273,.598,-.026),grip=P(.49,.429,-.081)
 b.limb('#883f24',[P(.155,.613,-.011),tip,P(.365,.548,-.05),grip,P(.624,.155,-.06),P(.871,-.227,.011),P(1.374,-.85,.14)],
  [.023,.039,.046,.051,.045,.063,.061],10,.025,.026,.015)
 const wrap=(a:T.Vector3,d:T.Vector3,start:number,end:number,r:number,color:string)=>{
  b.bar(color,a.clone().lerp(d,start),a.clone().lerp(d,end),r,r,10)
 }
 const lower=P(.624,.155,-.06),end=P(.871,-.227,.011)
 for(const [a,d,r] of [[grip,lower,.055],[lower,end,.062]] as const){
  wrap(a,d,.018,.98,r,belt)
  for(let i=1;i<8;i++)wrap(a,d,i/8,i/8+.027,r+.004,'#a3542d')
  for(const f of [0,.92])wrap(a,d,f,f+.08,r+.006,brass)
 }
 wrap(P(.17,.614,-.014),tip,.002,.57,.045,brass)
 b.rock(gold,.3,.59,.019,.041,.041,.017)
 b.rock(green,.3,.59,.033,.029,.029,.013)
 b.end(material,root,'Willow crook and brass hook',false)
 return root
}
function knight(b:Brush){
 const eye='#793120'
 for(const [y,r,h,c] of [[-.26,.264,.067,belt],[-.211,.25,.063,brass],[-.151,.192,.078,gold],[-.105,.206,.043,copper]] as const)b.pole(c,0,y,0,r,h,16)
 b.limb(brass,[P(0,-.086,0),P(-.058,.067,0),P(-.08,.216,0),P(.021,.341,0),P(.133,.236,0),P(.254,.163,0)],[.184,.164,.141,.132,.093,.074],10,.021,.01)
 for(let i=0;i<6;i++)b.rock(copper,-.217+.019*i,-.002+.074*i,0,.054,.068,.067)
 for(const k of [-1,1]){
  b.rock(gold,-.039,.433,.07*k,.047,.11,.041,[.073*k,0,.273])
  b.rock(eye,.097,.327,.108*k,.023)
  b.rock(ink,.263,.177,.062*k,.013)
 }
}
function glider(b:Brush){
 b.limb(copper,[P(0,0,-.29),P(0,0,0),P(0,0,.346)],[.028,.065,.059],9)
 for(const k of [-1,1]){
  b.box('#92c9b4',.284*k,.006,.057,.544,.043,.211,[0,0,k*.12])
  b.box(blue,.472*k,.032,.059,.044,.044,.213,[0,0,k*.12])
  b.box(brass,k*.077,0,-.243,.141,.018,.111)
 }
 b.box(blue,0,.059,-.252,.027,.109,.091)
 b.ring(gold,0,0,.311,.068)
 b.box('#d0794a',0,0,.354,.044,.325,.02,[0,0,.56])
 b.rock(gold,0,0,.379,.041)
}
function leaf(b:Brush){
 b.bar(belt,P(-.043,-.255,.017),P(.002,.026,0),.024,.024,6)
 for(let i=-2;i<=2;i++){
  const a=i*.674
  const p=(u:number,v=0)=>P(.03+sin(a)*u+cos(a)*v,cos(a)*u-sin(a)*v,.04*u)
  const c=i%2?'#f56e32':'#e0462c'
  for(const j of [1,-1]){
   b.face(p(0),p(.227,j*.112),p(.19,j*.057),p(.346-.02*Math.abs(i)),c,'#ffc84a')
   b.face(p(0),p(.167,j*.109),p(.326,j*.073),p(.346-.02*Math.abs(i)),c,'#ff9843')
  }
  b.bar('#ffcf6d',p(.006).add(P(0,0,.012)),p(.316).add(P(0,0,.011)),.007)
 }
}
function song(b:Brush){
 b.box(ivory,0,0,0,.74,.54,.014)
 for(const y of [-.253,.253])b.box(brass,0,y,.01,.715,.009,.01)
 for(const k of [-1,1]){
  b.box('#cd9458',k*.35,0,.009,.008,.496,.004)
  star(b,.216*k,.173,.013,.045,copper)
 }
 for(let i=-2;i<3;i++)b.box('#b58056',0,i*.044-.061,.011,.611,.006,.004)
 for(const [i,j] of [0,2,4,5,4].entries()){
  const x=(i-2)*.117-.016,y=-.15+j*.022
  b.rock(ink,x,y,.018,.035,.022,.012,[0,0,.37],1)
  b.box(ink,x+.026,y+.074,.018,.008,.136,.009)
 }
 b.box(ink,.026,.064,.021,.471,.026,.007,[0,0,.175])
}
function lark(b:Brush){
 b.rock(gold,.003,.031,0,.265,.163,.17,[0,0,.51],1)
 b.rock(gold,.184,.198,0,.136,.136,.131,undefined,1)
 b.rock('#d86829',.324,.173,0,.084,.046,.045)
 for(const k of [-1,1]){
  b.rock(ink,.237,.215,k*.117,.016)
  b.rock(green,-.059,.04,.12*k,.211,.101,.048,[.04,k*.117,.378])
  b.rock('#c5ba74',-.241,-.086,k*.032,.167,.049,.049,[0,0,.395])
  b.bar(copper,P(-.029,-.059,.057*k),P(-.056,-.24,k*.088),.016)
 }
 b.pole(belt,0,-.251,0,.19,.052,12)
 b.pole(gold,0,-.213,0,.154,.023,12)
}
function bluebell(b:Brush){
 b.ring(brass,0,.252,0,.065)
 b.limb(blue,[P(0,-.079,0),P(0,.078,0),P(0,.196,0)],[.269,.216,.081],12,.02,.06)
 b.pole('#13506d',0,-.089,0,.226,.01,12)
 b.pole(brass,0,-.076,0,.272,.018,12)
 b.bar(brass,P(0,-.059,0),P(0,-.252,0),.016)
 b.rock(gold,0,-.254,0,.064)
 star(b,0,.047,.225,.082,ivory)
}
function crystalLily(b:Brush,open:boolean){
 const root=P(0,.037,0)
 const axis=P(0,open?.363:.913,open?.925:.399).normalize()
 const across=P(0,axis.z,-axis.y)
 if(!open){
  // Short roots in a blue, fluted vial, tied with a turn of fine wire.
  b.limb('#207892',[-.41,-.372,-.165,-.124,-.06].map(h=>P(0,h,0)),[.049,.127,.148,.091,.087],12,.053,.071,.135)
  b.pole(ink,0,-.073,0,.083,.012,12)
  for(const [h,w] of [[-.388,.094],[-.167,.149],[-.069,.093]])b.ring(brass,0,h,0,w,[PI/2,0,0],12)
  b.limb(green,[P(.01,-.076,-.011),P(-.011,-.009,-.031),root],[.023,.03,.024],7)
  star(b,0,-.245,.148,.056,gold)
 }else{
  b.ring(gold,0,.021,-.036,.264)
  b.ring(gold,0,.323,-.051,.051)
  b.pole('#245d7d',0,.021,-.042,.243,.036,16,[PI/2,0,0])
 }
 for(let k=0;k<3;k++)for(let i=0;i<10-k*2;i++){
  const a=TAU*i/(10-k*2)+k*.397
  const direction=across.clone().multiplyScalar(cos(a)).add(P(sin(a),0,0))
  const tangent=direction.clone().cross(axis)
  const forward=.126+.063*k
  const reach=open?.36-.081*k:k===0?.316:.119-.038*k
  const base=rgb(k===0?'#1c676f':'#2c638e')
  const tip=rgb(k===0&&!open?'#89d18f':k===2?'#fff6a9':'#82f7f0',1.33)
  const pt=(x:number,w:number,y:number)=>root.clone().addScaledVector(direction,reach*x)
   .addScaledVector(axis,forward*y).addScaledVector(tangent,w*reach)
  const ridge=pt(.58,0,.416),end=pt(1,0,1)
  for(const s of [-1,1]){
   const edge=pt(.556,.189*s,.556)
   b.face(root,ridge,edge,null,base,rgb(tip,s===1?.446:.673))
   b.face(edge,ridge,end,null,rgb(tip,s===1?.497:.733),tip)
  }
 }
 for(let k=0;k<7;k++){
  const bulb=root.clone().addScaledVector(axis,open?.217:.238).addScaledVector(across,.071*cos(k*2.4))
  bulb.x+=.071*sin(k*2.4)
  b.bar(brass,root,bulb,.009,.009,6)
  b.rock(gold,bulb.x,bulb.y,bulb.z,.024)
 }
}
export function keepsake(id:string,material:T.Material,mint=false){
 const b=new Brush(),g=new T.Group()
 g.name='Pocket • '+id
 switch(id){
  case 'lantern':lantern(b,mint);break
  case 'creel':creel(b);break
  case 'moon-seeds':drawSeedEnvelope(b,2);break
  case 'crystal-cutting':case 'crystal-bloom':crystalLily(b,id==='crystal-bloom');break
  case 'glassfin-goggles':goggles(b);break
  case 'glassfin-scale':{
   const n=22
   const point=(i:number,r:number,side:number)=>{
    const a=TAU*i/n
    return P(.297*r*sin(a)*(1-.43*cos(a)),.367*r*cos(a),.084*(1-r*r)+side*.008)
   }
   for(let i=0;i<n;i++){
    for(const s of [-1,1]){
     const p=(k:number,r:number)=>point(k,r,s)
     for(let j=0;j<5;j++){
      const a=j*.199,d=(j+1)*.199
      const color=['#96fff2','#65d7ed','#577fca','#8d73ce','#a8e5e1'][j]
      const top=rgb(color,i%3?.822:1.17)
      if(j===0)b.face(p(i,d),p(i+1,d),p(i,0),null,top,'#ffffde')
      else b.face(p(i,a),p(i+1,a),p(i+1,d),p(i,d),top,rgb(color,1.2))
      if(j>0&&i%2)b.bar('#b5fffa',p(i,a),p(i,d),.005)
     }
    }
    b.bar(gold,point(i,1,0),point(i+1,1,0),.019,.019,6)
   }
   star(b,0,.04,.102,.082,'#fffbd0')
   b.ring(gold,0,.387,0,.044)
   break
  }
  case 'jelly-bell':{
   b.ring(gold,0,.355,0,.044)
   const profile=[[.03,.313],[.137,.277],[.224,.187],[.263,.066],[.246,.028]]
   const rim=(j:number,k:number)=>P(profile[k][0]*sin(j*TAU/30),profile[k][1],profile[k][0]*cos(j*TAU/30))
   for(let j=0;j<30;j++){
    for(let k=0;k<4;k++){
     const enamel=['#d8fff1','#65eee1','#309bbe','#725391','#ffb8b1']
     b.face(rim(j,k),rim(j+1,k),rim(j+1,k+1),rim(j,k+1),enamel[k],enamel[k+1])
     if(j%3===0)b.bar(gold,rim(j,k),rim(j,k+1),.008,.008,5)
    }
    b.bar(brass,rim(j,4),rim(j+1,4),.026,.026,6)
    if(j%3===0){
     const p=rim(j,4),q=p.clone().add(P(.021,-.241+.079*cos(j*4),.011))
     b.limb(gold,[p,p.clone().lerp(q,.52).add(P(.043,0,.032)),q],[.008,.01,.008],4)
     b.rock(['#a0fff9','#ff9883','#ffa9fe'][j/3%3],q.x,q.y,q.z,.023,.051,.023)
    }
   }
   b.bar(brass,P(0,.17,0),P(0,-.137,0),.032)
   b.rock(gold,0,-.156,0,.071)
   break
  }
  case 'rain-chime':{
   b.ring(brass,0,.249,0,.075)
   b.pole(gold,0,.173,0,.097,.032,10)
   b.limb(blue,[P(0,-.266,0),P(0,-.012,0),P(0,.18,0)],[.018,.138,.028],6,.05)
   b.ring(gold,0,-.017,0,.139,[PI/2,0,0])
   b.rock('#b1fff1',0,.043,.11,.043,.092,.026)
   break
  }
  case 'river-post':{
   // A wax seal and a gilt bridge above a small lapis river.
   b.box('#e5c083',0,0,0,.818,.513,.052)
   for(let i=0;i<8;i++){
    b.box(i%2?ivory:wine,(i-3.5)*.097,.231,.031,.095,.02,.012)
    b.box(i%2?blue:ivory,(i-3.5)*.097,-.231,.031,.095,.02,.012)
   }
   for(const s of [-1,1]){
    for(const k of [-1,1])b.bar('#a86631',P(.142*s,-.013,.028),P(.404*s,.22*k,.028),.012)
    b.box('#ab713e',s*.315,0,.028,.004,.127,.008)
   }
   b.pole(wine,0,0,.052,.186,.076,12,[PI/2,0,0])
   b.pole('#205268',0,0,.081,.136,.031,16,[PI/2,0,0])
   b.ring(gold,0,0,.092,.141)
   for(let j=-4;j<4;j++){
    const pt=(k:number)=>P(k*.027,.031-.004*k*k,.104)
    b.bar(gold,pt(j),pt(j+1),.013)
    if(j%2===0)b.bar(brass,pt(j),pt(j).add(P(0,.041,0)),.008)
   }
   b.bar(ivory,P(-.079,-.052,.098),P(.079,-.052,.098),.008)
   star(b,.008,.076,.105,.024,gold)
   break
  }
  case 'paper-crane':paperBird(b);break
  case 'pressed-maple':leaf(b);break
  case 'wren-feather':{
   b.bar(brass,P(-.221,-.34,0),P(.227,.34,0),.032)
   for(const s of [-1,1]){
    for(let j=0;j<9;j++){
     const h=j*.062-.206,x=h*.66
     const v=P(x-.096*s*(1-j*.062),h+.141+.06*s,0)
     b.bar(j%2?green:blue,P(x,h,0),v,.053,.039,6)
     b.bar(gold,v,v.clone().lerp(P(x,h,0),.21),.055,.041,6)
    }
   }
   b.ring(gold,-.208,-.315,.02,.068)
   break
  }
  case 'brass-knight':knight(b);break
  case 'blue-bell':bluebell(b);break
  case 'mill-song':
   b.box(green,0,0,0,.68,.51,.3)
   for(const s of [1,-1]){
    b.box(brass,0,s*.218,0,.695,.03,.318)
    b.bar(brass,P(.29*s,0,0),P(.4*s,0,0),.031,.031,6)
   }
   b.pole(ink,0,0,.154,.19,.044,16,[PI/2,0,0])
   for(let j=0;j<8;j++){
    const a=j*PI/4
    b.bar(gold,P(0,0,.194),P(.163*sin(a),.163*cos(a),.194),.024)
    b.rock(j%2?ivory:gold,.166*sin(a),.166*cos(a),.194,.026)
   }
   b.ring(gold,0,0,.188,.156)
   b.rock(gold,0,0,.216,.044)
   b.bar(gold,P(.398,0,0),P(.398,.124,0),.027)
   b.bar(wine,P(.398,.124,0),P(.495,.124,0),.034,.034,7)
   break
  case 'piano-page':song(b);break
  case 'lark':lark(b);break
  case 'glider':glider(b);break
  case 'moon-leaf':leaf(b)
   for(let i=0;i<b.col.length;i+=3){
    const intensity=b.col[i]
    b.col[i]=intensity*.29;b.col[i+1]=intensity*1.29;b.col[i+2]=intensity*.77
   }
   break
  default:star(b,0,0,0,.266,gold);b.ring(brass,0,0,0,.278)
 }
 const item=b.end(material,g,'From the valley',false)!
 const bounds=new T.Box3().setFromObject(item)
 item.position.sub(bounds.getCenter(P()))
 const span=bounds.getSize(P())
 const scale=.87/Math.max(span.x,span.y,span.z)
 item.position.multiplyScalar(scale)
 item.scale.setScalar(scale)
 // Preserve the mounting point through the display normalization.
 if(id==='lantern')g.userData.loop=P(0,.49,0).multiplyScalar(scale).add(item.position)
 return g
}

/** Shaped around a wooden last. Both the brass button and the stitch holes
 * live on the curved leather, so they stay in place as the bag turns. */
export function pack(material:T.Material){
 const root=new T.Group(),flap=new T.Group(),b=new Brush()
 const slots=32
 function edge(i:number,h:number,r:number){
  const a=TAU*i/slots
  const f=(n:number)=>Math.sign(n)*Math.pow(Math.abs(n),.42)
  return P(f(sin(a))*(.616+.022*sin(h*7.1))*r,h,f(cos(a))*(.212+.026*sin(h*7.1))*r)
 }
 for(let i=0;i<slots;i++){
  for(const [low,high,c] of [[.0,.053,belt],[.053,.433,hide],[.433,.515,'#be6637'],[.515,.542,belt]] as const){
   b.face(edge(i,low,1),edge(i+1,low,1),edge(i+1,high,1),edge(i,high,1),c,rgb(c,1.23))
   b.face(edge(i,low,.956),edge(i+1,low,.956),edge(i+1,high,.956),edge(i,high,.956),'#3b2421','#683928')
  }
  b.face(edge(i,.541,1.008),edge(i+1,.541,1.008),edge(i+1,.541,.95),edge(i,.541,.95),thread)
  b.face(edge(i,.025,1),edge(i+1,.025,1),P(0,.021,0),null,'#2d1c20')
  if(i%2===0)b.bar(thread,edge(i,.469,1.006),edge(i+.654,.469,1.006),.006,.006)
 }
 for(const k of [-1,1]){
  b.box(belt,k*.423,.287,.231,.101,.5,.067)
  for(let j=0;j<7;j++)b.rock('#372623',k*.423,.104+j*.06,.27,.01)
  for(const dir of [1,-1]){
   b.bar(brass,P(k*.423+dir*.066,.266,.28),P(k*.423+dir*.066,.416,.28),.016,.016,6)
   b.bar(brass,P(k*.423-.068,.341+dir*.072,.28),P(k*.423+.068,.341+dir*.072,.28),.016,.016,6)
  }
  b.bar(gold,P(k*.423,.3,.293),P(k*.423,.421,.293),.012)
  b.rock(gold,k*.423,.076,.277,.021)
  b.box(belt,k*.62,.34,-.026,.068,.291,.102)
  b.ring(brass,k*.628,.519,-.026,.073,[0,PI/2,0])
  const curve=[P(k*.624,.487,-.018),P(k*.717,.555,.017),P(k*.773,.51,.086),P(k*.807,.222,.114),P(k*.776,.035,.255),P(k*.605,.009,.327)]
  b.limb(belt,curve,[.022,.019,.023,.024,.023,.019],7)
 }
 b.limb(belt,[P(-.605,.009,.327),P(-.362,.018,.392),P(.071,.007,.51),P(.449,.013,.441),P(.605,.009,.327)],[.019,.02,.023,.02,.019],7)
 b.box('#713222',0,.226,.24,.621,.381,.069)
 b.box('#a7512c',0,.24,.281,.576,.315,.04)
 b.box('#cc7544',0,.346,.286,.584,.126,.052)
 for(const k of [-1,1])for(let i=0;i<7;i++)b.box(thread,k*.269,.108+i*.042,.313,.005,.022,.005)
 for(let i=0;i<15;i++)b.box(thread,-.254+i*.036,.105,.313,.019,.005,.007)
 b.box(ink,0,.262,.321,.154,.154,.019,[0,0,PI/4])
 star(b,0,.262,.343,.081,gold)
 b.end(material,root,'Stitched chestnut satchel',false)
 flap.position.set(0,.524,-.191)
 root.add(flap)
 b.box(belt,0,.237,0,1.16,.481,.051)
 b.box(hide,0,.237,.026,1.096,.436,.022)
 b.box(brass,0,.357,.044,.16,.045,.02)
 b.end(material,flap,'Hinged flap',false)
 return {root,flap}
}

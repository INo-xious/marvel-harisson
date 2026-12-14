import * as T from 'three'
import {seat,crossesBore,underLedge,ledgePath,readingLamp,random,fallLevel,stream,shore,halfWidth,waterline,pond,height,clamp,smooth,TAU,noise,crest,distance,type Vec} from '../geo'
import {Brush,Scatter,P,rgb,type Paint} from './mesh'
import {brassLamp,lettering} from './waymarks'
import type {Painter} from './shade'

const {sin,cos,PI,max,min,abs}=Math
type Random=ReturnType<typeof random>

/** The upright centre leaf is folded along the stalk, then fans back down. */
export function fern(b:Brush,rng:Random,x:number,y:number,z:number,h:number,green='#689041'){
 const {range:u}=rng
 const shade=rgb('#143f32'),mid=rgb(green),tip=rgb('#c2ca54')
 for(let j=0;j<8;j++){
  const a=j*2.4+u(0,.61),s=sin(a),c=cos(a),k=h*u(.69,1.15),reach=.34+.088*j
  const center=(t:number)=>P(x+k*c*t*reach,y+k*(1.25*t-.69*t*t*reach)*(.97-.057*j),z+k*s*t*reach)
  let q=center(0)
  for(let i=1;i<=6;i++){
   const f=i/6,n=center(f)
   const color=mid.clone().lerp(tip,.45*f).multiplyScalar(.73+.31*sin(a))
   const w=k*(.044+.107*sin(f*PI))
   const leaf=center(f+.09)
   const root=shade.clone().lerp(mid,f)
   const normal=P(-c*.19,.896,-s*.19)
   b.face(q,leaf,center(f-.049).add(P(-w*s,.23*w,w*c)),null,root,color,normal)
   b.face(q,center(f-.027).add(P(w*s,.32*w,-w*c)),leaf,null,color,root,normal)
   q=n
  }
 }
}

export function riverside(p:Painter){
 const bank=new T.Group();p.scene.add(bank);bank.name='Tiers of slate'
 const rng=random(5411),{range:u,pick}=rng
 const b=new Brush(),g=new Brush()
 const bench=new T.Group()
 const [mx,mz,my,angle]=seat
 bench.position.set(mx,my,mz);bench.rotation.y=angle;bench.name='In memory of three cities';bank.add(bench)
 const oak='#9a5033',end='#e2a861',iron='#2b4544',bronze='#aa7753'
 for(let i=-2;i<=2;i++){
  b.box(pick(['#67555a','#665454','#796865','#876b5e']),.474*i,-.166,0,.482,.29,.844,[.012,u(-.01,.01),0])
  b.box(pick(['#827062','#88766c','#998677']),.474*i,-.036,0,.465,.069,.8,[.012,.01,0])
 }
 for(const x of [-.792,.792]){
  for(const z of [-1,1]){
   b.bar(iron,P(x,.386,z*.14),P(x,0,.244*z),.088,.078)
   b.pole(bronze,x,.029,.24*z,.078,.046)
   b.bar(iron,P(x,.13,z*.211),P(x,.356,-z*.05),.049)
  }
  b.bar(iron,P(x,.223,-.172),P(x,1.081,-.368),.077,.074)
  b.box(iron,x,.404,.014,.102,.074,.568)
  b.box(iron,x,.547,.194,.066,.27,.077)
  b.ring(bronze,x,.566,.004,.139,[0,PI*.5,0],16)
  b.box('#83412b',x,.696,.017,.119,.058,.576)
 }
 for(let i=-2;i<=2;i++){
  const z=i*.106
  b.box(i%2?oak:'#b86738',0,.46,z,1.972,.065,.097)
  for(const s of [-1,1])b.pole(bronze,s*.79,.495,z,.012,.006,6)
 }
 for(let k=0;k<3;k++){
  const y=.676+.177*k,z=-.271-.038*k
  b.box(k===2?'#ab5b2d':oak,0,y,z,2.056,.159,.071,[-.21,0,0])
  b.box('#d38449',0,y+.062,z-.014,2.05,.019,.076,[-.21,0,0])
  for(const x of [-.78,.78])b.pole(end,x,y,z-.041,.016,.014,7,[1.571,0,0])
 }
 for(let i=0;i<3;i++){
  const x=(i-1)*.481
  b.box('#dab675',x,.861,-.359,.438,.136,.028,[-.21,0,0])
  b.box('#42403a',x,.861,-.377,.386,.11,.019,[-.21,0,0])
  const label=lettering(bench,['Osaka','Tokyo','Jakarta'][i],[x,.861,-.39],.306,.084)
  label.rotation.set(.21,PI,0,'YXZ')
 }
 // A dog-eared sketchbook and pencil someone has left on the seat.
 b.box('#214e4b',.477,.509,.032,.293,.042,.355,[0,.15,0])
 b.box('#ead5a6',.477,.518,.032,.286,.036,.348,[0,.15,0])
 b.box('#32675a',.477,.537,.032,.293,.012,.355,[0,.15,0])
 b.box('#d0a45e',.48,.547,.029,.087,.006,.1,[0,.15,0])
 b.bar('#dc8730',P(.401,.556,-.152),P(.635,.557,.103),.009,.009,6)
 b.end(p.ink('HOUSE'),bench,'Reading seat')
 const [x,z]=readingLamp,y=height(x,z)
 b.rock('#646365',x,y+.18,z,.304,.42,.297,undefined,-1)
 b.rock('#749040',x,y+.39,z,.302,.15,.286)
 b.pole('#533633',x,y+.59,z,.102,1.33,8)
 b.pole('#946046',x,y+1.22,z,.15,.086)
 brassLamp(p,b,g,x,y+1.578,z,.79,true);p.lamp([x,y+1.578,z],1.2)
 b.end(p.ink('HOUSE'),bank,'Lamp post')
 g.end(p.ink('GLOW'),bank,'Reading light',false)

 const stones=new Scatter()
 const palette=['#74625e','#5c5962','#58605f','#877169','#685863','#434c56','#6b695e']
 const rock=(x:number,y:number,z:number,r:number,H:number,depth:number,green:boolean)=>{
  // Leave the boards, the brass wheel and both lanterns clear, while
  // preserving the seed sequence of the rest of the riverbank.
  if(x< -22){
   const [a,v]=underLedge(x,z)
   if(crossesBore(x,z))y=0
   else if(v> -5.2&&v<3.1&&Math.abs(a-ledgePath(v))<.768+1.1*r)y-=2.5
  }
  const tint=rgb(pick(palette),u(.83,1.18)),a=u(-.83,.77)
  const rot:Vec=[u(-.117,.112),a,u(-.18,.11)]
  stones.rock(tint,x,y,z,r,H,depth,rot,-1,.29)
  stones.rock(rgb(tint,.73),x-.12*r,y-H*.43,z+depth*.12,r*1.07,H*.7,depth*1.067,rot,0,.24)
  if(green){
   const top=pick(['#667938','#739449','#5b7848','#8d9945','#8c9e4b'])
   stones.rock(top,x-.06*r,y+.712*H,z-.057*depth,r*.85,H*.359,depth*.813,rot,-1,.48)
   for(let j=0;j<6;j++){
    const a=j*2.389,R=.33+.049*j
    stones.rock(rgb(top,u(.74,1.17)),x+r*cos(a)*R,y+H*(.78+.15*sin(a)),z+sin(a)*R*depth,r*.334,H*.166,depth*.329)
   }
   if(r>.33&&rng.next()>.48)fern(g,rng,x,y+H*.944,z,u(.31,.72))
  }
 }
 // The pale ribbons alternate with dark, moss-covered steps and pools.
 for(const [X,Z,R,H] of [
  [-23.13,-1.98,.89,.58],[-23.47,-1.42,.72,.38],[-23.7,1.3,.84,.39],[-23.33,1.76,1.03,.64],[-22.97,2.43,1.24,1.09],[-23.97,2.74,1.37,.92],
  [-24.39,-2.86,1.15,.84],[-24.9,-1.6,.71,.51],[-24.68,.024,.83,.59],[-24.33,.41,.52,.46],[-24.81,.75,.65,.65],[-25.47,1.96,1.35,.88],[-25.01,2.66,.96,1.2],
  [-26.46,-3.74,1.03,.81],[-26.73,-2.94,.91,.71],[-26.89,-1.78,.82,.94],[-26.96,.46,1,.77],[-26.82,1.47,1.22,1.19],[-26.29,2.21,1.31,.78],[-27.49,1.13,1.61,1.03],
  [-21.73,-2.52,.64,.53],[-22.56,-.79,.39,.21],[-21.58,.94,.65,.38],[-21.86,1.5,.44,.5],[-21.06,2.96,.96,.65],[-20.64,2.8,.84,.64],
  [-28.4,1.4,1.3,1.66],[-29.2,2.46,1.52,1.78]
 ]){
  const Y=max(height(X,Z)-H*.18,fallLevel(X,Z)-H*.16)
  rock(X,Y,Z,R,H,R*u(.62,1.07),H>.35)
 }
 for(let j=0;j<125;j++){
  const x=u(-33,-20),side=pick([-1,1]),z=stream(x)+side*(halfWidth(x)+u(-.52,.35))
  const y=height(x,z),R=u(.19,.821)
  rock(x,max(y-.054,fallLevel(x,z)-R*.49),z,R,R*u(.59,1.01),R*u(.62,1.14),R>.527&&rng.next()>.33)
 }
 for(let j=0;j<67;j++){
  const x=u(-21.94,-16.08),z=stream(x)+pick([-1,1])*(halfWidth(x)+u(.31,1.12))
  if(distance(mx,mz,x,z)<1.29)continue
  const y=height(x,z),w=u(.121,.426)
  rock(x,y-.036,z,w,w*.726,w*.96,w>.33)
  if(y>.1&&rng.next()>.48)fern(g,rng,x,y,z,u(.37,.71))
 }
 stones.gather(p,'HOUSE',bank,'Wet stones')
 g.end(p.ink('MEADOW'),bank,'Cliff ferns',false)
 // Spray follows a short ballistic path from three bands of falling water.
 const burst=new T.BufferGeometry(),drop:number[]=[],speeds:number[]=[]
 for(let i=0;i<350;i++){
  const k=pick([-22.97,-24.31,-26.78]),z=stream(k)+u(-2.45,2.45)
  const x=k-(crest(k,z)-k)
  drop.push(x,fallLevel(x+.4,z)+.031,z)
  speeds.push(u(.33,1.35),u(.12,.41),rng.next())
 }
 burst.setAttribute('position',new T.Float32BufferAttribute(drop,3))
 burst.setAttribute('color',new T.Float32BufferAttribute(speeds,3))
 const fall=new T.Points(burst,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:p.uniforms,vertexShader:`
  uniform float clock,night;attribute vec3 color;varying float h,day;
  void main(){
    float f=fract(color.z+clock*(1.17+color.x*.66));
    h=1.-f*f;day=1.-night;
    vec3 v=position+vec3(f*color.x,4.*f*(1.-f)*color.y,.14*sin(color.z*283.)*f);
    vec4 p=modelViewMatrix*vec4(v,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=max(1.,(.3+color.y)*86./max(1.,-p.z));
  }`,fragmentShader:`varying float h,day;
   void main(){
    float a=length(gl_PointCoord-.5);
    gl_FragColor=vec4(mix(vec3(.25,.49,.71),vec3(.87,.98,.96),day),.64*h*(1.-smoothstep(.06,.49,a)));
   }`}))
 fall.name='Water spray';fall.renderOrder=5;bank.add(fall)
 return bank
}

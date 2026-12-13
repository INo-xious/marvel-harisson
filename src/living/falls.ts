import * as T from 'three'
import {fallPortal,ledgeFloor,ledgePath,random,smooth,TAU} from '../geo'
import {Brush,P,rgb} from '../world/mesh'
import {fern} from '../world/riverbank'
import type {Valley} from '../world/valley'
import {grotto} from './cavern'

const {PI,sin,cos}=Math
const brass='#e2a145',green='#165350',oak='#884327',iron='#343340',gold='#ffce75'
const lip=4.29
// Each half flows over the crest as one continuous, opaque sheet. The
// visible edge follows a moving wave from the sluice to the lower pool.
function water(w:Valley,parent:T.Group){
 const split={value:0}
 const uniform={...w.art.uniforms,split}
 const geometry=new Brush(),spray=new Brush(),rng=random(6283)
 for(const k of [-1,1]){
  const point=(x:number,t:number)=>P(k*x*1.54,lip*(1-t*t),.086+.616*t-.148*t*t)
  for(let i=0;i<24;i++){
   const x=i/24,X=(i+1)/24
   for(let j=0;j<24;j++){
    const a=j/24,b=(j+1)/24
    geometry.face(point(x,a),point(X,a),point(X,b),point(x,b),'#eefdfa',undefined,P(0,0,k),[x,a,X,b])
   }
  }
  for(let i=0;i<37;i++){
   const x=.013+(.973*i)/36,width=rng.range(.005,.04)
   const extra=rng.range(.011,.14)
   const ribbon=(s:number,t:number)=>point(s,t).add(P(0,0,extra*(.23+t)))
   for(let j=0;j<12;j++){
    const a=j/12,b=(j+1)/12
    spray.face(ribbon(x-width,a),ribbon(x+width,a),ribbon(x+width,b),ribbon(x-width,b),'#c0dfd8',undefined,P(0,0,k),[i,a,i+.96,b])
   }
  }
 }
 const vertexShader=`
   uniform float clock,split;
   varying vec2 st;
   varying float flow,bank;
   void main(){
    vec3 p=position;
    float t=uv.y;
    float x=abs(p.x)/1.54;
    float side=normal.z;
    float f=smoothstep(.025,.77,split-.215*t);
    float rim=1.-smoothstep(.0,1.,x);
    float wiggle=.038*sin(12.*x+clock*2.1-t*7.)+.023*cos(31.*x+t*11.-clock*4.);
    p.x+=side*(f*(.91+.22*t+.036*sin(clock*4.-t*16.))*(1.-x*.79)+wiggle*t*(1.-rim*(1.-f)));
    p.z+=.09*sin(x*13.+side*3.+t*4.-clock*3.7)*t+.024*cos(21.*x-clock*1.8);
    st=uv;flow=x;bank=side;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`
 const sheet=new T.ShaderMaterial({
  name:'The parted cascade',uniforms:uniform,side:T.DoubleSide,vertexShader,
  fragmentShader:`
   uniform float clock,night,dusk,split;
   uniform sampler2D paper;
   varying vec2 st;
   varying float flow,bank;
   void main(){
    float x=bank*flow,t=st.y;
    float a=t-clock*.872;
    vec2 whorl=texture2D(paper,vec2(x*1.68,a*.43)).rg;
    float thread=sin(x*62.+whorl.x*5.-t*2.4+1.27*sin(x*36.+a*9.));
    float current=.5+.5*sin(15.*a+whorl.y*9.+sin(38.*x)+cos(t*9.+x*17.));
    float white=.46*smoothstep(.0,.26,.24-t)+.59*smoothstep(.76,1.,t);
    white+=.78*smoothstep(.9,1.,thread)*current+.69*(1.-smoothstep(0.,.084,flow))*split;
    vec3 c=mix(vec3(.031,.201,.264),vec3(.211,.565,.61),.31+whorl.g*.49+.191*thread+.087*current);
    c=mix(c,vec3(.78,.99,.886),clamp(white,0.,.92));
    c*=mix(vec3(1.,.99,.94),vec3(.14,.32,.59),night)*mix(1.,.79,dusk);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 })
 geometry.end(sheet,parent,'Whitewater',false)
 const streaks=new T.ShaderMaterial({
  uniforms:uniform,vertexShader,transparent:true,side:T.DoubleSide,depthWrite:false,
  fragmentShader:`
   uniform float clock,night;
   varying vec2 st;
   void main(){
    float a=st.y*(18.+6.*sin(floor(st.x)))-clock*22.-3.*floor(st.x);
    float thread=smoothstep(.64,.96,.5+.5*cos(a));
    float k=(1.-smoothstep(.096,.487,abs(fract(st.x)-.48)))*(.096+.41*thread);
    gl_FragColor=vec4(mix(vec3(.74,1.,.91),vec3(.21,.54,.78),night),k);
   }`
 })
 streaks.forceSinglePass=true
 spray.end(streaks,parent,'Glints on the current',false)!.renderOrder=3
 const drops=new T.BufferGeometry(),ps=[]
 for(let i=0;i<331;i++)ps.push(rng.range(-1.55,1.55),rng.range(.019,.593),rng.next())
 drops.setAttribute('position',new T.Float32BufferAttribute(ps,3))
 const mist=new T.Points(drops,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:uniform,
  vertexShader:`
   uniform float clock,split;
   varying float opacity;
   void main(){
    float a=fract(position.z+clock*(1.15+.45*position.y));
    float x=position.x;
    x+=sign(x)*smoothstep(.25,1.,split)*1.17*(1.-abs(x)*.5);
    vec3 v=vec3(x+.26*sin(position.z*78.)*a,position.y*a*(1.-a)*4.1,.56+.53*a);
    vec4 p=modelViewMatrix*vec4(v,1.);
    opacity=.69*(1.-a);
    gl_PointSize=clamp((.22+position.y)*85./max(1.,-p.z),1.,31.);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float night;
   varying float opacity;
   void main(){
    float d=distance(gl_PointCoord,vec2(.5));
    gl_FragColor=vec4(mix(vec3(.78,.94,.89),vec3(.18,.52,.76),night),opacity*(1.-smoothstep(.12,.5,d)));
   }`
 }))
 mist.name='Spray at the basin';mist.renderOrder=4;parent.add(mist)
 return split
}

function wheel(w:Valley,parent:T.Group){
 const base=new Brush(),gear=new Brush(),wheel=new T.Group()
 base.box(oak,1.67,1.062,.887,.233,1.723,.218)
 for(const y of [1.123,1.807])base.box(brass,1.67,y,.887,.271,.084,.242)
 base.rock(iron,1.67,1.945,.887,.204,.149,.168)
 base.bar(iron,P(1.67,1.612,.99),P(1.67,1.612,1.243),.082,.082,9)
 base.end(w.art.ink('HOUSE'),parent,'Sluice post',false)
 wheel.name='Brass sluice wheel'
 wheel.position.set(1.67,1.612,1.185);wheel.rotation.y=-.324
 parent.add(wheel)
 gear.ring(brass,0,0,0,.312,undefined,32)
 gear.ring(green,0,0,.014,.233,undefined,29)
 for(let i=0;i<8;i++){
  const a=i*TAU/8
  gear.bar(brass,P(),P(.316*sin(a),.316*cos(a),0),.037,.031,6)
  gear.rock(gold,.317*sin(a),.317*cos(a),.028,.022)
 }
 gear.pole(green,0,0,.034,.108,.084,12,[PI/2,0,0])
 gear.rock(gold,0,0,.08,.057,.058,.025,[0,0,PI/4],-1)
 gear.pole(oak,.31,0,.111,.041,.196,10,[PI/2,0,0])
 gear.pole(gold,.31,0,.207,.045,.026,10,[PI/2,0,0])
 gear.end(w.art.ink('HOUSE'),wheel,'Crank and eight spokes',false)
 return wheel
}

export function falls(w:Valley){
 const group=new T.Group(),b=new Brush(),plants=new Brush()
 const rng=random(3689),{pick,range:r}=rng
 const {x,z,y,angle}=fallPortal
 group.position.set(x,y,z);group.rotation.y=angle
 group.name='A hollow in the slate'
 w.scene.add(group)
 const stones=['#57626a','#6e6570','#564c55','#59636b','#617472','#615763']
 function layer(x:number,y:number,z:number,W:number,H:number,D:number,grass=true){
  const a=r(-.29,.29),c=pick(stones)
  b.rock(c,x,y,z,W,H,D,[.04,a,r(-.12,.12)],-1,.36)
  b.rock(rgb(c,.67),x-.041,y-H*.59,z,W*1.05,H*.63,D*1.08,[0,a+.14,0],-1)
  if(!grass)return
  b.rock(pick(['#548141','#597641','#658347']),x,y+.73*H,z,W*.94,.363*H,D*.945,[.1,a,0],-1,.64)
  for(let j=0;j<4;j++){
   const a=j*2.38
   b.rock(pick(['#76a443','#83a54e','#7b963c']),x+.54*W*cos(a),y+.84*H,z+.553*D*sin(a),.391*W,H*.23,.38*D)
  }
  if(rng.next()>.33)fern(plants,rng,x,y+H*.91,z,r(.32,.81))
 }
 // A continuous shell around the stream, open only at the spillway.
 for(const k of [-1,1]){
  for(let j=0;j<7;j++){
   const z=-.63-.766*j
   layer(k*r(2.113,2.25),1.31,z,r(.721,.982),r(1.42,2.16),r(.89,1.29),false)
   if(j>0)layer(k*1.746,r(3.31,3.49),z,.897,r(.65,1.041),1.13)
  }
  layer(k*1.718,1.56,-.523,.578,1.91,.687)
  layer(k*1.81,3.59,-.581,.95,.78,.779)
  for(let j=0;j<5;j++)layer(k*r(2.138,2.9),.731,-1.59-j*.78,.842,r(.675,1.45),1.31)
 }
 for(let i=0;i<14;i++)layer(r(-1.51,1.32),r(4.466,4.73),r(-5.21,-1.47),1.43,.672,1.11)
 for(const x of [-1,0,1])layer(x,2.87,-5.67,1.28,1.37,.67)
 layer(-2.79,.72,-.169,.89,1.232,1.11)
 layer(0,4.017,-.918,1.694,.372,1.044,false)
 b.box('#358480',0,lip-.093,-.63,3.092,.186,1.55)
 for(let j=0;j<42;j++){
  const a=PI*j/41
  b.rock(pick(stones),1.184*cos(a),2.45+sin(a)*1.113,-.441,r(.072,.208),r(.133,.268),.314,[0,a,0])
 }
 b.end(w.art.ink('HOUSE'),group,'Shelves of moss and slate',false)
 plants.end(w.art.ink('MEADOW'),group,'Ferns of the upper brook',false)
 const split=water(w,group),handle=wheel(w,group)
 const gates=[-1,1].map(k=>{
  const arm=new T.Group()
  group.add(arm)
  arm.name='Crest gate';arm.position.set(0,lip+.014,.139)
  b.box(green,k*.464,.029,0,.941,.127,.142)
  b.box(brass,k*.454,.094,0,.967,.019,.162)
  b.end(w.art.ink('HOUSE'),arm,'Sluice lip',false)
  return arm
 })
 const path=new T.Group()
 path.name='Rising footway'
 group.add(path)
 for(let i=0;i<22;i++){
  const z=2.64-i*.182,x=ledgePath(z),y=ledgeFloor(z)
  const a=Math.atan((ledgePath(z+.05)-ledgePath(z-.05))*10)
  b.box(i%2?'#9f5c39':'#834332',x,y-.073,z,1.19,.146,.217,[0,a,0])
  for(const k of [-1,1])b.pole(brass,x+k*.483*cos(a),y+.006,z-k*.483*sin(a),.018,.013,8)
 }
 b.end(w.art.ink('HOUSE'),path,'Oak sleepers',false)
 const vault=grotto(group,w)
 return {group,handle,split,vault,set(q:number){
  handle.rotation.z=-q*TAU*1.35
  gates.forEach((g,i)=>g.rotation.y=(i===1?1:-1)*(1-smooth(0,.85,q))*1.456)
  split.value=q
  path.visible=q>.328
  path.position.y=-1.87*(1-smooth(.33,.987,q))
  vault.lights(q)
 }}
}

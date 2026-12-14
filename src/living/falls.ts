import * as T from 'three'
import {fallPortal,ledgeFloor,ledgePath,random,smooth,TAU} from '../geo'
import {Brush,P,rgb} from '../world/mesh'
import {fern} from '../world/riverbank'
import {shadeSource} from '../world/shade'
import {brookPaint} from '../world/water'
import type {Valley} from '../world/valley'
import {grotto} from './cavern'

const {PI,sin,cos}=Math
const brass='#e2a145',green='#165350',oak='#884327',iron='#343340',gold='#ffce75'
const lip=4.29
// A single surface runs down the high brook, rolls over the uneven lip
// and fans out below. Two banks share a centre seam until the wheel turns.
function* water(w:Valley,parent:T.Group){
 const split={value:0}
 const uniform={...w.art.uniforms,split}
 const geometry=new Brush(),spray=new Brush(),rng=random(6283)
 const bend=new T.CatmullRomCurve3([P(0,lip,.086),P(0,lip+.034,-1.09),P(.965,lip+.083,-2.96),P(2.83,lip+.17,-4.98),P(4.93,lip+.284,-7.83)])
 // All the vertices across a row share one section of the stream.
 const inlet=Array.from({length:26},(_,i)=>{
  const u=(i+1)/26,dir=bend.getTangent(u)
  const width=1.54+.94*smooth(.23,.94,u)+.09*sin(11*u)
  return {pos:bend.getPoint(u),right:P(-dir.z,0,dir.x).normalize(),width}
 })
 // t measures time in free fall. Negative t follows the incoming current.
 function point(side:number,s:number,t:number){
  const a=s*side
  if(t<0){
   const {pos,right,width}=inlet[Math.round(-t*13)-1]
   return pos.clone().addScaledVector(right,a*width)
  }
  const edge=smooth(.53,1,s)
  const fan=t*(.25+.169*sin(6*a)+.053*sin(23*a))
  const speed=.78+.23*cos(a*7.11)+.104*sin(33*a)
  return P(a*(1.54+fan-.136*edge*sin(t*4)),lip-(lip+.221)*t*t,
   .086+t*(.864*speed+.147*t)-edge*(.34+.197*sin(a*9))*t)
 }
 for(const k of [-1,1]){
  const side=P(0,0,k)
  const channel=(x:number,t:number)=>point(k,x,t)
  for(let i=0;i<34;i++){
   if(i%10===0)yield
   const x=i/34,X=(i+1)/34
   for(let j=-26;j<30;j++){
    const a=j<0?j/13:j/30,b=j<0?(j+1)/13:(j+1)/30
    geometry.face(channel(x,a),channel(X,a),channel(X,b),channel(x,b),'#f5faff',undefined,side,[x,a,X,b])
   }
  }
  yield
  // Broken veils spring off individual catches in the slate. Vary their
  // reach and curvature so they leave clear slits along the silhouette.
  for(let i=0;i<28;i++){
   const x=.041+.976*(i+.6*rng.next())/28,width=rng.range(.004,.034)
   const extra=rng.range(.028,.145)
   const ribbon=(s:number,t:number)=>channel(s,t).add(P(k*t*t*(i%4)*.038,0,extra*t))
   for(let j=0;j<18;j++){
    const a=j/18,b=(j+1)/18
    spray.face(ribbon(x-width,a),ribbon(x+width,a),ribbon(x+width,b),ribbon(x-width,b),'#c0dfd8',undefined,side,[x-width,a,x+width,b])
   }
  }
 }
 yield
 const vertexShader=`
   uniform float clock,split;
   varying vec2 st;
   varying vec3 worldPoint;
   varying float bank;
   void main(){
    vec3 p=position;
    float t=uv.y,x=uv.x,side=normal.z;
    float f=smoothstep(.025,.77,split-.215*max(0.,t))*smoothstep(-.273,0.,t);
    float a=x*side,d=max(0.,t);
    float rim=smoothstep(.0,.69,x);
    float wiggle=.057*sin(12.*a+clock*2.1-d*7.)+.028*cos(31.*a+d*11.-clock*4.);
    p.x+=side*(f*(.928+.231*d+.036*sin(clock*4.-d*16.))*(1.-x*.792)+wiggle*d*(rim+f*(1.-rim)));
    p.y+=(.035*sin(a*9.+t*4.6-clock*2.)+.013*sin(a*27.-clock*3.23))*(1.-smoothstep(.0,.38,t));
    p.z+=(.056*sin(a*13.+t*4.-clock*3.7)+.029*cos(21.*a-clock*1.8))*d;
    st=uv;bank=side;
    worldPoint=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
   }`
 const colour=shadeSource+brookPaint+`
   uniform float split;
   varying vec2 st;
   varying vec3 worldPoint;
   varying float bank;
   vec3 air(vec3 c){return mix(c,horizon(normalize(worldPoint-cameraPosition)),fogAmount(worldPoint));}
   vec3 surface(float x,float t,float foam){
    float a=t-clock*.927;
    vec2 w=texture2D(paper,vec2(x*.91,a*.82)).gr-.5;
    vec2 grain=texture2D(paper,vec2(x*2.5,a*1.03)+w*.16).rg-.5;
    float wave=sin(14.7*a+grain.x*4.+cos(18.*x+2.94*w.y)+2.77*w.x);
    float stroke=x+.019*w.y+.007*wave;
    float strands=sin(stroke*63.+4.14*w.x+sin(stroke*38.+a*6.));
    float folded=.5+.5*cos(18.*stroke+grain.y*3.+sin(11.*stroke+a*1.72));
    float tint=.83+.35*w.x+.37*grain.y+.26*folded+.04*wave;
    vec3 c=brookHue(.86-.36*folded)*tint;
    float light=.065+.083*folded+.071*night;
    c=mix(c,mix(haze,skyRim,.42+.41*w.x),light);
    float plume=smoothstep(.853,1.,strands)*smoothstep(-.23,.48,grain.x+w.y+.24*wave);
    float edge=smoothstep(.84,1.,abs(x))+(1.-smoothstep(.0,.121,abs(x)))*split;
    float crest=1.-smoothstep(.04,.27,abs(t-.051+.133*w.x));
    float base=smoothstep(.734,1.,t-.12*w.x);
    float airBubbles=clamp(.19+.97*grain.x+.68*w.y+.21*wave,.0,1.);
    float white=.47*plume+(.34*crest+.69*base+.56*edge)*(.371+airBubbles)+.12*airBubbles*folded;
    c=mix(c,brookFoam(),clamp(white+foam,0.,.97));
    c*=.782+.177*folded+.189*w.y;
    c*=1.-.19*drizzle-.136*dusk;
    return air(c);
   }`
 const sheet=new T.ShaderMaterial({
  name:'The parted cascade',uniforms:uniform,side:T.DoubleSide,vertexShader,
  fragmentShader:colour+`
   void main(){
    gl_FragColor=vec4(surface(bank*st.x,st.y,0.),1.);
    #include <colorspace_fragment>
   }`
 })
 geometry.end(sheet,parent,'Whitewater',false)
 const streaks=new T.ShaderMaterial({
  uniforms:uniform,vertexShader,transparent:true,side:T.DoubleSide,depthWrite:false,
  fragmentShader:colour+`
   void main(){
    float a=st.y-clock*.927;
    vec2 f=texture2D(paper,vec2(st.x*1.44,a*1.671)).rg;
    float k=smoothstep(.27,.67,f.x+.14*sin(28.*a+st.x*13.))*smoothstep(.0,.22,st.y);
    gl_FragColor=vec4(surface(bank*st.x,st.y,.21+f.y*.15),k*.485);
    #include <colorspace_fragment>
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
    vec3 v=vec3(x+.26*sin(position.z*78.)*a,position.y*a*(1.-a)*4.1,1.057+.57*a);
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
    gl_FragColor=vec4(mix(vec3(.78,.94,.89),vec3(.18,.236,.28),night),opacity*(1.-smoothstep(.12,.5,d)));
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

export function* falls(w:Valley){
 const group=new T.Group(),b=new Brush(),plants=new Brush()
 const rng=random(3689),{pick,range:r}=rng
 const {x,z,y,angle}=fallPortal
 group.position.set(x,y,z);group.rotation.y=angle
 group.name='A hollow in the slate'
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
  yield
  layer(k*1.718,1.56,-.523,.578,1.91,.687)
  layer(k*1.81,3.59,-.581,.95,.78,.779)
  for(let j=0;j<5;j++)layer(k*r(2.138,2.9),.731,-1.59-j*.78,.842,r(.675,1.45),1.31)
 }
 yield
 // Taper the cavern roof into the high bank. The stream starts in the
 // existing river upstream, then winds between these uneven shoulders.
 for(const [x,y,z,u,v,d] of [
  [-.31,3.967,-1.34,1.88,.348,1.67],[.56,3.939,-3,2.11,.41,1.71],
  [1.29,3.986,-4.31,2.93,.427,1.74],[2.4,3.896,-5.93,2.99,.54,1.78],
  [4.43,3.91,-6.86,2.86,.58,1.61]
 ])layer(x,y,z,u,v,d,false)
 for(const x of [-1.92,0,1.92])layer(x,x?2.87:4.344,x?-5.92:-7.279,x?.813:1.602,x?1.37:.632,x?.964:1.292)
 // Cap the notch above the tunnel. Broad shoulders meet the uncut bank.
 b.rock('#514b60',0,4.191,-6.83,1.891,.602,2.036,[0,.123,.018],-1)
 for(const sign of [-1,1]){
  b.rock('#464255',sign*1.964,2.338,-6.913,.911,2.074,1.691,[0,.075,sign*.109],-1)
  b.rock('#5a6177',sign*1.875,3.769,-7.391,.914,1.027,1.418,[0,.093,sign*.231],-1)
 }
 layer(-2.79,.72,-.169,.89,1.232,1.11)
 layer(0,3.971,-.918,1.694,.329,1.044,false)
 // Wet noses of slate support the gates when the stream is parted.
 b.box('#45545a',0,4.103,-.162,3.337,.269,.638)
 for(let j=0;j<14;j++)b.rock(pick(stones),(j-6.5)*.228,4.058,.052,r(.19,.251),r(.114,.19),r(.121,.244),[0,r(-.22,.22),.11],-1)

 yield
 for(const [x,y,z,u,v,d] of [
  [-1.89,3.95,-.128,.783,.651,.902],[-2.21,3.081,.34,.672,.976,.948],
  [-2.04,1.573,.846,1.044,.852,.946],[-1.79,.684,1.093,.772,.649,.952],
  [-1.35,.133,1.37,.483,.44,.683],[1.953,3.69,-.079,.712,.916,.613],
  [1.847,2.787,.02,.673,.68,.811],[1.787,1.841,.138,.472,.548,.743],
  [1.447,.649,.427,.481,.589,.529],[1.264,.128,.853,.328,.365,.54],
  [-1.994,4.068,-1.913,1.237,.996,1.21],[-1.183,4.174,-3.532,1.269,.723,1.521],
  [-.362,4.574,-4.439,.838,.785,.741],[-.073,4.477,-5.841,1.279,1.03,1.498],
  [1.39,4.617,-6.853,1.326,.981,1.412],[2.37,4.327,-8.327,1.068,1.058,1.387],
  [2.39,4.132,-1.439,.963,.739,.835],[2.944,4.434,-2.022,.972,1.024,1.321],
  [3.97,4.398,-2.865,1.489,.94,1.591],[5.73,4.516,-3.814,1.623,1.271,1.361],
  [7.21,4.561,-4.729,1.45,1.022,1.577],
  [3.137,2.747,-1.825,.866,1.336,1.141],[3.847,2.638,-2.88,1.455,1.572,1.293],
  [4.84,1.724,-2.74,1.374,1.153,1.354],[5.668,2.698,-4.714,1.552,1.528,1.914],
  [3.692,1.17,-1.722,.794,.909,1.532],
  [-2.748,2.59,-2.51,.948,.837,1.255],[-2.585,3.652,-3.876,.924,1.141,1.382],
  [-1.97,3.671,-5.26,1.052,.98,1.564],[-2.048,3.23,-7.15,1.133,1.164,1.093]
 ]){
  layer(x,y,z,u,v,d)
  yield
 }
 // Split ledges and roots cut across the seams where the rock meets water.
 for(const [x,y,z,s] of [[-1.78,4.47,.455,.81],[1.79,4.379,.25,.76],[-2.196,3.895,1.014,.93],[-1.829,2.31,1.39,.55],[1.846,3.265,.684,.5],[3.309,4.871,-.966,.86],[4.73,4.917,-1.938,1.179],[5.334,3.806,-2.645,.9],[-2.817,3.49,-2.91,.914]]){
  yield
  for(let i=0;i<7;i++){
   const shift=r(-.53,.51)*s,length=r(.47,1.843)*s
   const at=(q:number)=>P(x+shift+.082*sin(q*8+shift*7),y-q*length,z+.167*sin(q*PI)+.148*sin(i+.7))
   let a=at(0)
   for(let j=1;j<=8;j++){
    const c=at(j/8),tip=P(c.x+(j%2?1:-1)*r(.02,.089),c.y-.108,c.z+.03)
    plants.bar('#48412b',a,c,.009)
    plants.face(a,tip,c,null,j%2?'#43714a':'#74a151','#94a947')
    a=c
   }
  }
 }
 for(let j=0;j<42;j++){
  const a=PI*j/41
  b.rock(pick(stones),1.184*cos(a),2.45+sin(a)*1.113,-.441,r(.072,.208),r(.133,.268),.314,[0,a,0])
 }
 yield
 b.end(w.art.ink('HOUSE'),group,'Shelves of moss and slate',false)
 plants.end(w.art.ink('MEADOW'),group,'Ferns of the upper brook',false)
 const split=yield* water(w,group)
 yield group
 const handle=wheel(w,group)
 const gates=[-1,1].map(k=>{
  const arm=new T.Group()
  group.add(arm)
  arm.name='Crest gate';arm.position.set(0,lip-.005,.101)
  b.box(green,k*.464,.029,0,.941,.129,.142)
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
 yield
 const vault=yield* grotto(group,w)
 return {group,handle,split,vault,set(q:number){
  handle.rotation.z=-q*TAU*1.35
  gates.forEach((g,i)=>g.rotation.y=(i===1?1:-1)*(1-smooth(0,.85,q))*1.456)
  split.value=q
  path.visible=q>.328
  path.position.y=-1.87*(1-smooth(.33,.987,q))
  vault.lights(q)
 }}
}

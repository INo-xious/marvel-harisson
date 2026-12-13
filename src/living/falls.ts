import * as T from 'three'
import {fallPortal,random,TAU,type Vec} from '../geo'
import {Brush,P,rgb} from '../world/mesh'
import {brassLamp} from '../world/waymarks'
import {fern} from '../world/riverbank'
import type {Valley} from '../world/valley'
const {PI,sin,cos}=Math
/** Flow along real arcs rather than scrolling a picture over a wall.
 * The vertical spacing between samples increases with elapsed fall time. */
export function curtain(w:Valley,parent:T.Group,inside=false){
 const g=new T.Group(),b=new Brush(),rng=random(6283),r=rng.range
 const h=inside?3.28:3.34
 const span=inside?1.44:1.256
 parent.add(g)
 g.name='A curtain of falling water'
 for(let i=0;i<42;i++){
  const fx=i/41*2-1
  const x=span*fx,v=r(.465,.824),width=r(.028,.087)
  const offset=r(-.118,.083)
  const point=(t:number,s:number)=>P(x+s*width+.045*sin(t*3.21+i*.78),h*(1-t*t),
    offset+v*t-.033*t*t)
  for(let j=0;j<10;j++){
   const a=j/10,d=(j+1)/10
   b.face(point(a,-1),point(a,1),point(d,1),point(d,-1),rgb('#c0dfd8',.64+fx*.155),undefined,P(0,0,1),[i,a,i+.91,d])
  }
 }
 const mat=new T.ShaderMaterial({
  name:'Flow • foam and spray',uniforms:w.art.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   uniform float clock;
   varying vec2 u;
   void main(){
    float fall=uv.y;
    vec3 p=position;
    float i=floor(uv.x);
    p.x+=.038*sin(i*4.5+clock*2.1-fall*5.)*fall;
    p.z+=.058*cos(i+fall*7.-clock*4.)*fall;
    u=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform float clock,night,room;
   varying vec2 u;
   void main(){
    float edge=abs(fract(u.x)-.46);
    float id=floor(u.x);
    float a=sin(id*81.32)*4.518;
    float s=u.y-(clock*(1.173+.014*a));
    float silk=sin(19.*s+a)*.5+.5;
    float spray=smoothstep(.81,.99,u.y)+.73*(1.-smoothstep(.04,.31,u.y));
    float hole=1.-smoothstep(.0,.38,abs(id/42.-.46));
    float weight=.17+.13*silk+.213*spray+.27*smoothstep(.82,.99,silk)-hole*.159;
    vec3 shade=mix(vec3(.26,.57,.62),vec3(.76,.93,.91),silk*.46+spray*.49);
    shade*=mix(vec3(1.),vec3(.29,.61,.78),max(room,night));
    gl_FragColor=vec4(shade,(1.-smoothstep(.22,.47,edge))*weight);
   }`
 })
 const ribbons=b.end(mat,g,'Layered streams',false)!
 ribbons.renderOrder=3
 const drops=new T.BufferGeometry(),ps=[]
 for(let i=0;i<231;i++)ps.push(r(-span,span),r(.019,.593),rng.next())
 drops.setAttribute('position',new T.Float32BufferAttribute(ps,3))
 const mist=new T.Points(drops,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:w.art.uniforms,
  vertexShader:`
   uniform float clock;
   varying float opacity;
   void main(){
    float a=fract(position.z+clock*(1.15+.45*position.y));
    vec3 v=vec3(position.x+.26*sin(position.z*78.)*a,position.y*a*(1.-a)*3.1,.56+.53*a);
    vec4 p=modelViewMatrix*vec4(v,1.);
    opacity=.69*(1.-a);
    gl_PointSize=clamp((.22+position.y)*85./max(1.,-p.z),1.,27.);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float night,room;
   varying float opacity;
   void main(){
    float d=distance(gl_PointCoord,vec2(.5));
    vec3 light=mix(vec3(.72,.92,.87),vec3(.18,.54,.76),max(room,night));
    gl_FragColor=vec4(light,opacity*(1.-smoothstep(.04,.5,d)));
   }`
 }))
 mist.renderOrder=4;g.add(mist)
 return g
}
export function falls(w:Valley){
 const group=new T.Group(),b=new Brush(),f=new Brush(),lamps=new Brush()
 const rng=random(3689),{pick,range:r}=rng
 const {x,z,y,angle}=fallPortal
 group.position.set(x,y,z);group.rotation.y=angle
 w.scene.add(group)
 group.name='A hollow in the slate'
 const stones=['#57626a','#6e6570','#564c55','#59636b','#617472','#615763']
 function layer(x:number,y:number,z:number,W:number,H:number,D:number,grass=false){
  const angle=r(-.8,.9),c=pick(stones)
  b.rock(c,x,y,z,W,H,D,[0,angle,r(-.15,.15)],-1,.36)
  b.rock(rgb(c,.67),x-.041,y-H*.59,z,W*1.07,H*.643,D*1.11,[0,angle+.14,0],-1)
  if(grass){
   b.rock(pick(['#548141','#597641','#658347']),x,y+.73*H,z,W*.941,.353*H,D*.947,[.1,angle,0],-1,.64)
   for(let j=0;j<4;j++){
    const a=j*2.38
    b.rock(pick(['#76a443','#83a54e','#7b963c']),x+.54*W*cos(a),y+.84*H,z+.553*D*sin(a),.391*W,H*.23,.38*D)
   }
   if(rng.next()>.44)fern(f,rng,x,y+H*.91,z,r(.32,.81))
  }
 }
 // Broad, stepped shoulders climb back into the existing headwaters.
 for(let i=0;i<15;i++){
  const X=r(-3.22,.93),Z=r(-3.69,-1.61)
  layer(X,r(.52,1.45),Z,r(.85,1.79),r(.86,1.81),r(.74,1.61),true)
 }
 layer(-2.21,1.31,-.95,1.38,1.58,1.61,true)
 layer(-2.87,.77,-.28,1.03,1.262,.968,true)
 layer(-1.34,1.364,-.362,.746,1.66,.854,true)
 layer(1.38,1.13,-.48,.732,1.59,.976,true)
 layer(1.58,1.74,-1.12,.663,.782,.64,true)
 layer(.03,2.931,-.715,1.79,.496,.834,true)
 layer(-1.31,3.23,-1.27,1.13,.68,1.04,true)
 layer(.66,3.07,-1.74,.95,.486,1.18,true)
 b.box('#111d2a',0,1.45,-.821,2.18,2.92,.42)
 b.box('#212f33',0,.558,-.417,2.04,.48,.93)
 b.box('#337578',0,3.309,-.497,2.56,.111,1.005)
 for(let i=0;i<45;i++){
  const a=r(0,PI),x=cos(a)*.993
  b.rock(pick(stones),x,1.69+sin(a)*1.11,-.367,r(.074,.264),r(.094,.29),.14,[0,a,0])
 }
 for(let i=0;i<9;i++){
  const z=i*.169
  b.box(i%2?'#725739':'#7e6245',0,.796-.026*i,z-.54,.956,.117,.159,[0,r(-.038,.038),0])
 }
 for(const k of [-1,1]){
  b.pole('#643a25',k*.432,1.029,.428,.064,.816,8)
  b.ring('#dba751',k*.432,1.396,.435,.068,[PI/2,0,0])
 }
 brassLamp(w.art,b,lamps,-.38,1.725,-.335,.507,true)
 b.bar('#814a33',P(-.36,2.58,-.35),P(-.38,1.87,-.335),.023,.024,6)
 for(let i=0;i<11;i++){
  const t=i/10*TAU
  b.rock('#8bf3e5',.189*cos(t)+.286,1.694+.231*sin(t),-.548,.034,.047,.041)
 }
 const a=P(-.494,1.631,-.223).applyAxisAngle(P(0,1,0),angle).add(group.position)
 w.art.lamp(a.toArray(),.763)
 b.end(w.art.ink('HOUSE'),group,'Rock shelves and hidden landing',false)
 f.end(w.art.ink('MEADOW'),group,'Ferns of the upper brook',false)
 lamps.end(w.art.ink('GLOW'),group,'A lamp in the spray',false)
 curtain(w,group)
 return group
}

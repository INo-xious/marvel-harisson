import * as T from 'three'
import {random,TAU,inFalls,smooth,type Vec} from '../geo'
import {P,Brush,rgb} from '../world/mesh'
import {rootGate} from './seam'
import {brassLamp} from '../world/waymarks'
import type {Valley} from '../world/valley'
const {PI,sin,cos}=Math
const oak='#875038',end='#be7b43',tea='#244346',brass='#d99742',iron='#372c35'
export const poolFloor=-8.28

function mineralStream(root:T.Group,w:Valley){
 const m=new T.ShaderMaterial({
  name:'Blue water and mineral rings',side:T.DoubleSide,uniforms:w.art.uniforms,
  vertexShader:`
   varying vec2 lane;
   void main(){
    lane=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 lane;
   uniform float clock;
   uniform sampler2D paper;
   void main(){
    vec2 a=texture2D(paper,lane*.211+vec2(0.,clock*.056)).gb-.5;
    vec2 b=texture2D(paper,lane*.134+vec2(.026*clock,0.)).rg-.5;
    float s=sin(lane.y*7.28+clock+4.42*b.x+2.62*a.y);
    float k=lane.x+.38*a.x;
    float edge=smoothstep(.2,2.21,abs(k));
    vec3 c=mix(vec3(.014,.037,.072),vec3(.013,.171,.216),edge);
    c+=vec3(.058,.553,.487)*smoothstep(.89,1.,s)*(.118+a.y*a.x);
    float glint=exp(-pow(abs(abs(k)-1.11)*1.93,2.))*(.05+.28*max(0.,s));
    c+=vec3(.84,.41,.08)*glint*(.47+.4*sin(lane.y*3.+clock*.15));
    for(int j=0;j<4;j++){
     float n=float(j);
     float u=fract(clock*.584+n*.13);
     vec2 q=lane-vec2((1.7+.64*cos(31.*n))*sign(n-1.51),1.47*sin(17.*n));
     float d=length(q);
     c+=vec3(.13,.47,.45)*(1.-smoothstep(.014,.021,abs(d-u*.47)))*(1.-u);
    }
    gl_FragColor=vec4(c,1.);
   }`
 })
 const water=new T.Mesh(new T.PlaneGeometry(4.54,3.41),m)
 water.position.set(0,1.321,-3.372)
 water.rotation.x=-PI*.5;water.name='Underground stream'
 root.add(water)
}
function prism(b:Brush,at:T.Vector3,h:number,r:number,ink:string,yaw:number){
 const vec=(i:number,v:number)=>P(at.x+r*cos(i*TAU/5)+h*v*.42*sin(yaw),at.y+h*v,at.z+r*sin(i*TAU/5)+h*v*.42*cos(yaw))
 const tip=P(at.x+h*.42*sin(yaw),at.y+h,at.z+h*.42*cos(yaw))
 for(let i=0;i<5;i++){
  b.face(vec(i,0),vec(i+1,0),vec(i+1,.71),vec(i,.71),rgb(ink,.127),rgb(ink,.82+i*.071))
  b.face(vec(i,.71),vec(i+1,.71),tip,null,rgb(ink,.74+i*.07),'#e3ffef')
 }
}

export const chimes=['Amethyst','Aquamarine','Amber']
export const crystalHue=['#b585ff','#48f5d9','#ffb63f']
export const chimeAt=(i:number):Vec=>[(i-1)*.61,2.693,-4.61]
export function* grotto(root:T.Group,w:Valley){
 const b=new Brush(),crystals=new Brush(),lanterns=new Brush(),r=random(439005),u=r.range
 const stone=['#3d314b','#354255','#3d4652','#423954','#2d4a51','#293d4f']
 const vault=new T.Group()
 root.add(vault)
 vault.name='The echo pool'
 mineralStream(vault,w)
 // Vertical faces, narrow footings and overhanging rock surround the
 // whole cove. The channel beneath the path stays at the river's level.
 const gate=yield* rootGate(vault,w)
 yield
 for(const k of [-1,1])b.box('#0c1a2b',k*1.621,2.29,-5.21,1.143,3.51,.274)
 b.box('#192639',0,3.962,-2.79,4.38,.285,4.56)
 for(const k of [-1,1]){
  b.box('#162332',k*2.008,2.285,-2.841,.225,3.49,4.62)
  for(let j=0;j<27;j++){
   const x=k*u(1.761,2.017),y=u(1,3.72),z=u(-4.95,-.884)
   b.rock(r.pick(stone),x,y,z,u(.36,.659),u(.387,.768),u(.396,.789),[.18,j,.196],-1,.53)
  }
  for(let j=0;j<10;j++){
   const at=P(k*u(1.03,1.55),1.313,u(-4.83,-1.32))
   b.rock(r.pick(stone),at.x,at.y-.107,at.z,.337,.23,.396,[.07,j,.16],-1)
   for(let i=0;i<5;i++)prism(crystals,at.clone().add(P(.119*cos(i*1.256),.031,.141*sin(i*1.256))),
    u(.12,.52),u(.036,.102),r.pick(['#63b2f0','#34dfc9','#d497ec','#51cca8']),i*1.256)
  }
  for(const z of [-1.653,-2.96,-4.031]){
   const x=k*.743
   b.pole(oak,x,1.569,z,.057,.96,9)
   b.pole(brass,x,2.02,z,.071,.092,9)
   b.pole(tea,x,1.937,z,.062,.085,9)
   if(z===-1.653)brassLamp(w.art,b,lanterns,x,2.243,z,.457,true)
  }
  const cord=[P(k*.743,1.959,-1.653),P(k*.743,1.783,-2.32),P(k*.743,1.959,-2.96),P(k*.743,1.778,-3.61),P(k*.743,1.959,-4.031)]
  b.limb('#b89a6d',cord,cord.map(()=>.019),7,.08,.08,.03)
  b.bar(iron,P(k*.485,1.345,-1.389),P(k*.485,1.345,-4.17),.144,.151)
  yield
 }
 for(let j=0;j<16;j++){
  const z=-1.347-j*.18
  b.box(j%2?oak:'#9c5732',.014*u(-1,1),1.409,z,u(1.511,1.589),.139,.176,[0,u(-.02,.021),u(-.016,.017)])
  for(const k of [-1,1])b.pole(iron,k*.48,1.483,z,.018,.011,7)
 }
 for(let j=0;j<48;j++){
  const x=u(-2.01,2.01),z=u(-4.86,-.97)
  b.rock(r.pick(stone),x,u(3.913,4.047),z,u(.35,.693),u(.221,.341),u(.41,.68),[.1,x,-.148],-1)
  if(Math.abs(x)<.93)continue
  const h=u(.29,.82)
  b.limb(r.pick(stone),[P(x,3.6,z),P(x+.043,3.6-h*.43,z),P(x-.07,3.6-h,z+.109)],[h*.24,h*.148,.007],6,.04,.3)
 }
 yield
 // Three crystal pendulums. Hollow sockets over the arch catch each
 // successful note. The drop at the centre is the final keepsake.
 const brasswork=new Brush()
 const chimes=crystalHue.map((ink,i)=>{
  const [x,y,z]=chimeAt(i),angle=(i-1)*.64
  const g=new T.Group()
  vault.add(g);g.position.set(x,y+.743,z);g.name='Cut crystal '+i
  const body=new Brush()
  body.pole(brass,0,-.128,0,.013,.414,6)
  for(const k of [-1,1]){
   const radius=.164
   for(let j=0;j<6;j++){
    const a=j*TAU/6,t=a+TAU/6
    const at=(f:number)=>P(radius*cos(f),-.739,radius*sin(f))
    body.face(at(a),at(t),P(0,-.739+k*.392,0),null,rgb(ink,.64+.096*j),k===1?'#efffea':rgb(ink,.32))
   }
  }
  body.ring(brass,0,-.74,0,.165,[PI/2,0,0],12)
  body.pole(brass,0,-.382,0,.052,.072,7)
  body.end(w.art.ink('GEODE'),g,'Singing stone',false)
  const light=new Brush()
  light.rock('#e1fffb',0,-.744,.135,.046,.088,.037)
  light.ring(ink,0,-.738,0,.25,undefined,27)
  const flash=light.end(w.art.ink('GLOW'),g,'Echo',false)!
  flash.visible=false
  const jewel=new Brush()
  jewel.rock(ink,.49*sin(angle),3.274+.144*cos(angle),-4.371,.061,.061,.054)
  const notch=jewel.end(w.art.ink('GLOW'),vault,'Held note',false)!
  notch.visible=false
  brasswork.pole(brass,x,3.427,z,.074,.118,10)
  return {g,flash,notch,x,y:y+.743}
 })
 brasswork.bar(brass,P(-.93,3.465,-4.61),P(.93,3.465,-4.61),.058,.058,8)
 yield
 const rack=brasswork.end(w.art.ink('HOUSE UNDER'),vault,'The chime rail',false)!
 // Overlapping crowns meet the broken root faces when the rail retracts.
 for(let j=0;j<10;j++){
  const x=(j-4.5)*.226
  b.rock(stone[j%stone.length],x,3.723-.196*x*x,-4.887+.081*sin(j),.35,.319+.058*cos(j*3.7),.409,[.291,j,.317*x],-1,.49)
  if(j===1||j===8)for(let i=0;i<4;i++){
   const side=Math.sign(x),y=3.571+.013*i,dx=x+.076*(i-1.5),h=[.32,.57,.73,.41][i]
   const base=P(dx,y,-4.685+.042*cos(i)),tip=P(dx+.066*side,y-h,-4.714)
   b.limb('#375058',[base,P(dx+.056*side,y-h*.613,-4.673),tip],[.018,.012,.004],5)
   crystals.rock(i===1?'#509aab':'#69baba',tip.x,tip.y,tip.z,.015,.034,.015)
  }
 }
 for(const k of [-1,1])for(let j=0;j<14;j++)b.rock(r.pick(stone),k*u(1.247,1.79),u(1.09,3.91),-5.13,.479,.39,.238,[.12,.2,j],-1)
 b.end(w.art.ink('HOUSE UNDER'),vault,'Basalt ceiling and rope walk',false)
 crystals.end(w.art.ink('GEODE'),vault,'Prisms above the spring',false)
 lanterns.end(w.art.ink('GLOW'),vault,'Footlights',false)
 const light=w.art.lamp(inFalls(0,2.689,-2.612),0),mouth=w.art.lamp(inFalls(0,2.329,-.948),0)
 return {gate,chimes,rack,lights:(q:number)=>{
  light.power=.82*smooth(.32,.9,q);mouth.power=.568*smooth(.42,.99,q)
  vault.visible=q>.14
 }}
}

function arch(b:Brush,x:number,z:number){
 for(const s of [-1,1]){
  b.box(oak,x+s*1.079,1.068,z,.243,2.2,.34)
  b.box(tea,x+s*1.079,.158,z,.306,.321,.409)
  for(const y of [.296,1.705])b.box(brass,x+s*1.079,y,z,.275,.049,.379)
  b.bar(end,P(x+s*1.04,1.714,z),P(x+s*.64,2.524,z),.099,.174)
 }
 const p=(i:number)=>P(x+1.079*cos(i*PI/16),2.052+1.079*sin(i*PI/16),z)
 for(let i=0;i<16;i++){
  const a=p(i),d=p(i+1)
  b.bar(i%2?'#96593a':oak,a,d,.234,.339)
  b.bar(brass,a.clone().add(P(0,0,.171)),d.clone().add(P(0,0,.171)),.026)
 }
}
function furniture(b:Brush,x:number,z:number,width:number,depth:number){
 const top=.891
 for(let j=0;j<6;j++)b.box(j%2?end:'#ab623a',x,top,z+depth*(j-2.5)/6,width,.101,depth/6-.006)
 b.box(oak,x,.75,z,width-.15,.22,depth-.119)
 for(const k of [-1,1]){
  for(const d of [-1,1])b.box(oak,x+k*(width*.5-.144),.356,z+d*(depth*.5-.104),.141,.766,.12)
  b.box('#a96339',x+k*(width-.32)*.25,.746,z+depth*.5-.043,width*.456,.184,.046)
  b.rock(brass,x+k*width*.21,.761,z+depth*.5-.01,.052,.041,.043)
 }
}
/** The mill workshop has a single way in and out, through its service hatch. */
export function shop(root:T.Group,w:Valley){
 const b=new Brush(),g=new Brush(),r=random(1683),u=r.range
 const trim='#c48741',wall='#384854',beam='#50343a'
 for(const k of [-1,1]){
  b.box(wall,k*3.657,1.73,-4.791,.186,5.02,6.787)
  b.box(wall,k*2.294,1.73,-1.726,2.304,4.682,.197)
  for(let j=0;j<17;j++)b.box(j%2?oak:'#79402c',k*3.512,.682,-7.68+.36*j,.102,1.381,.34)
  b.box(trim,k*3.49,1.419,-4.792,.154,.077,6.42)
  for(let j=0;j<4;j++){
   const z=-1.78-j*2.06
   b.box(beam,k*3.407,1.79,z,.245,3.63,.23)
   b.bar(oak,P(k*3.42,2.31,z),P(k*2.17,3.489,z),.154,.156)
   b.box(brass,k*3.407,1.398,z,.276,.112,.276)
   b.box(beam,0,3.528,z,7.04,.221,.237)
  }
  b.box(beam,k*1.149,1.177,-2.057,.257,2.48,.282)
  b.bar(oak,P(k*.92,.029,-2.303),P(k*.92,.029,-1.34),.053,.05)
 }
 b.box(beam,0,3.911,-4.85,7.37,.341,6.632)
 b.box(tea,0,1.674,-7.894,7.39,4.179,.217)
 b.box(beam,0,3.478,-1.81,2.985,1.04,.418)
 b.box(beam,0,-.227,-4.732,7.46,.196,6.73)
 b.box(oak,0,3.345,-7.633,7.016,.185,.269)
 for(let i=0;i<28;i++){
  const z=-1.519-i*.233
  b.box(r.pick(['#753d2e','#884331','#6b3d36','#894932']),0,-.064,z,7.18,.135,.229)
  for(let j=0;j<4;j++)b.pole('#432c34',(j-1.5)*2.1,.011,z,.029,.018)
 }
 // Worn carpet between the two devices, dark painted borders and threads.
 for(const [width,depth,y,col] of [[3.31,2.43,.012,'#203740'],[3.12,2.235,.018,'#c28f59'],[2.976,2.08,.024,'#923c2b'],[2.72,1.831,.032,'#294a4a']] as const)b.box(col,-.218,y,-4.514,width,.008,depth)
 for(let i=-2;i<=2;i++){
  const x=-.218+i*.586
  b.box(i%2?end:trim,x,.042,-4.514,.338,.01,.338,[0,PI/4,0])
  b.box('#6c2e23',x,.049,-4.514,.221,.009,.221,[0,PI/4,0])
 }
 for(const side of [-1,1])for(let i=0;i<38;i++)b.bar('#ecd094',P(-.218+(i-19)*.086,.014,-4.514+side*1.191),P(-.218+(i-19)*.086,.013,-4.514+side*1.278),.008,.022)
 b.box(beam,0,1.36,-1.698,2.395,3.077,.217)
 arch(b,0,-1.87)
 for(let i=0;i<9;i++)b.box(i%2?tea:'#284d52',.223*(i-4),1.099,-1.849,.217,2.17,.069)
 // A stationary gear rack on the closed end wall.
 for(const [x,y,size] of [[-.454,1.465,.347],[.283,1.17,.388],[-.378,.772,.244]]){
  b.ring(trim,x,y,-1.903,size,undefined,20)
  for(let i=0;i<6;i++){
   const a=i*TAU/6
   b.bar(brass,P(x,y,-1.909),P(x+size*cos(a),y+size*sin(a),-1.909),.027,.026)
  }
  b.pole(beam,x,y,-1.914,.076,.124,9,[PI/2,0,0])
 }
 // Ladder and raised hatch to the mill.
 for(const d of [-1,1]){
  b.bar(oak,P(2.735,.004,-5.128+d*.44),P(3.273,3.621,-5.128+d*.44),.132)
  b.box(brass,2.786,.263,-5.128+d*.44,.159,.105,.148)
 }
 for(let i=0;i<12;i++){
  const h=i*.289+.214
  b.box(end,2.737+h*.147,h,-5.128,.127,.085,.923)
 }
 b.box('#160e20',2.86,3.72,-5.11,1.182,.054,1.336)
 for(const k of [-1,1])b.box(brass,2.86+k*.559,3.647,-5.11,.066,.106,1.51)
 b.box('#23786c',3.129,2.75,-5.128,.067,.375,.931)
 b.box(brass,3.089,2.75,-5.128,.024,.165,.165,[PI/4,0,0])
 // Drafting tools and timber leftovers. The prototypes animate separately.
 furniture(b,-.55,-6.961,3.758,1.075)
 furniture(b,-2.664,-3.34,1.44,1.545)
 for(const [x,z,h] of [[-2.88,-6.775,2.722],[2.72,-7.331,2.39],[.03,-2.116,2.697],[2.56,-4.14,2.119]]){
  brassLamp(w.art,b,g,x,h,z,.807,true)
  b.bar(iron,P(x,h+.231,z),P(x,3.71,z),.031,.031,6)
 }
 for(const k of [-1,1]){
  const x=k*2.92-.14
  for(let j=0;j<4;j++){
   const y=.404+j*.631
   b.box(oak,x,y,-7.538,1.022,.066,.498)
   for(let i=0;i<6;i++){
    const h=u(.192,.514)
    b.box(r.pick([tea,brass,oak,'#802e24','#305975']),x-.364+i*.14,y+h*.51,-7.543,.126,h,.302)
    b.box(trim,x-.364+i*.14,y+h*.81,-7.383,.112,.032,.016)
   }
  }
 }
 for(let i=0;i<13;i++){
  const x=u(-2.29,.995),z=u(-7.23,-6.68)
  if(Math.abs(x+.6)<.956)continue
  b.box('#eac487',x,.968+i*.003,z,.336,.009,.226,[0,u(-.23,.33),0])
 }
 for(let i=0;i<8;i++)b.pole(i%2?brass:tea,.654+.093*i,.997,-6.763,.044,.118,7)
 b.box(oak,-.621,2.189,-7.726,3.018,1.46,.116)
 b.box('#23556a',-.621,2.189,-7.65,2.904,1.33,.046)
 for(let i=-12;i<=12;i++)b.box('#457e85',-.621+i*.114,2.189,-7.622,.006,1.325,.004)
 for(let j=-5;j<=5;j++)b.box('#457e85',-.621,2.189+j*.118,-7.622,2.901,.006,.004)
 const chalk='#d5e6bc'
 for(const [a,d] of [[-.11,0],[.45,-.252],[-.457,-.176],[0,.221],[.074,.324]]){
  b.bar(chalk,P(-.621+a,2.189+d,-7.608),P(-.621-a*1.96,2.189-d*.41,-7.608),.015)
 }
 for(const k of [-1,1]){
  b.bar(chalk,P(-.63,2.136,-7.608),P(-.59+k*1.17,2.287,-7.608),.021)
  b.bar(chalk,P(-.59+k*1.17,2.287,-7.608),P(-.58+k*.095,2.006,-7.608),.014)
  b.ring(chalk,-.636+k*.31,1.922,-7.602,.144)
 }
 b.end(w.art.ink('HOUSE INSIDE'),root,'Twelve steps to the mill',false)
 g.end(w.art.ink('GLOW'),root,'Lights beneath the mill',false)
}

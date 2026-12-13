import * as T from 'three'
import {random,TAU,type Vec} from '../geo'
import {P,Brush,rgb} from '../world/mesh'
import {brassLamp} from '../world/waymarks'
import type {Valley} from '../world/valley'
import {curtain} from './falls'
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
 const water=new T.Mesh(new T.PlaneGeometry(10.5,6.59),m)
 water.position.set(0,-.346,1.1)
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

export function grotto(root:T.Group,w:Valley){
 const b=new Brush(),crystals=new Brush(),lanterns=new Brush(),r=random(439005),u=r.range
 const stone=['#674e63','#596377','#475361','#706378','#51676a','#3c5974']
 mineralStream(root,w)
 b.box('#152539',0,1.61,4.287,10.75,5.7,.285)
 b.box('#1b2933',0,4.39,1.04,10.75,.38,7.64)
 b.box('#0e1e2a',0,-.69,.98,10.57,.375,6.83)
 for(const k of [-1,1]){
  b.box('#1d3546',k*4.925,1.52,1.04,.39,6.46,7.82)
  b.box('#1d2939',k*3.03,1.6,-1.577,3.775,6.21,.84)
  for(let j=0;j<33;j++){
   const angle=u(-.23,.59),x=k*u(3.44,4.7),y=u(-.53,4.1),z=u(-1.67,4.12)
   b.rock(r.pick(stone),x,y,z,u(.59,1.47),u(.762,1.76),u(.804,1.35),[angle,j,.196],-1,.54)
  }
  for(let j=0;j<18;j++){
   const at=P(k*u(1.64,3.14),u(-.372,-.141),u(-1.39,3.37))
   b.rock(r.pick(stone),at.x,at.y,at.z,.591,.292,.737,[.07,j,.16],-1)
   const ink=r.pick(['#63b2f0','#34dfc9','#d497ec','#51cca8'])
   for(let i=0;i<5;i++){
    const h=u(.21,.951)
    prism(crystals,at.clone().add(P(.17*cos(i*1.256),.091,.171*sin(i*1.256))),h,u(.056,.16),ink,i*1.256)
   }
  }
  for(const z of [-.74,.558,1.97,2.84]){
   const x=k*.833
   b.pole(oak,x,.087,z,.081,1.316,9)
   b.pole(brass,x,.702,z,.082,.093,9)
   b.pole(tea,x,.623,z,.087,.091,9)
   if(z===-.74||z===1.97)brassLamp(w.art,b,lanterns,x,.948,z,.54,true)
  }
  const cord=[P(k*.83,.52,-1.52),P(k*.83,.602,-.74),P(k*.83,.432,-.082),P(k*.83,.602,.558),P(k*.83,.458,1.29),P(k*.83,.602,1.97),P(k*.83,.524,2.562),P(k*.83,.602,2.84)]
  b.limb('#c4915b',cord,cord.map(()=>.024),7,.08,.08,.03)
  b.bar(iron,P(k*.575,-.121,-1.39),P(k*.575,-.121,3.08),.144,.157)
  for(let j=0;j<8;j++)b.rock(r.pick(stone),k*u(1.78,3),u(.09,3.09),3.85,.596,1.3,.693,[.1,j,.1],-1)
 }
 for(let j=0;j<22;j++){
  const z=j*.201-1.275
  b.box(j%2?oak:'#9c5732',.014*u(-1,1),-.062,z,u(1.61,1.739),.126,.194,[0,u(-.02,.021),u(-.027,.027)])
  for(const k of [-1,1])b.pole(iron,k*.549,.007,z,.022,.012,7)
 }
 for(let j=0;j<65;j++){
  const x=u(-4.44,4.44),y=u(3.44,4.13),z=u(-1.52,4.17)
  b.rock(r.pick(stone),x,y,z,u(.8,1.42),u(.432,.951),u(.71,1.07),[.1,x,-.148],-1)
  const h=Math.abs(x)>1.59?u(.43,1.74):u(.19,.756)
  b.limb(r.pick(stone),[P(x,y,z),P(x+.043,y-h*.43,z),P(x-.07,y-h,z+.109)],[h*.384,h*.148,.007],6,.04,.3)
 }
 b.box(iron,0,3.625,-1.524,3.23,1.37,1.12)
 // The same falling streams seen from the back. Silver light catches
 // the rim of the tunnel and the first wet boards.
 const tunnel=curtain(w,root,true)
 tunnel.position.set(0,-.333,3.535);tunnel.rotation.y=PI
 b.end(w.art.ink('HOUSE UNDER'),root,'Basalt ceiling and rope walk',false)
 crystals.end(w.art.ink('GEODE'),root,'Prisms above the underground stream',false)
 lanterns.end(w.art.ink('GLOW'),root,'Footlights',false)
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
/** The suspended floor between the rock vault and the watermill. */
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
 arch(b,0,-1.404)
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

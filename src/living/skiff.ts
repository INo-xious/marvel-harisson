import * as T from 'three'
import {clamp,TAU} from '../geo'
import {Brush,P,rgb} from '../world/mesh'
import {surface} from '../world/drift'
import type {Valley} from '../world/valley'
const {sin,cos,pow,abs,atan2,PI}=Math
const gold='#efb455',wood='#974831',pine='#d68847',pitch='#42253a',lake='#28706e',ivory='#ffebc1'

/** A folded crane. Folds on the two sides meet at the same ridge. */
export function paperBird(b:Brush){
 const breast=P(.083,.087,0),tail=P(-.108,.073,0),head=P(.18,.301,0)
 for(const k of [-1,1]){
  const shoulder=P(.027,.105,.07*k),hip=P(-.117,.083,.051*k),tip=P(-.116,.221,.31*k)
  b.face(hip,shoulder,tip,null,'#f39160','#ffdf95')
  b.face(shoulder,P(.083,.108,.012*k),tip,null,'#cc5237',ivory)
  b.face(tail,shoulder,breast,null,'#fccc98')
  b.face(breast,shoulder,head,null,'#c3483e','#ffb468')
  b.face(head,P(.23,.268,0),P(.18,.25,.023*k),null,'#b3382a')
  b.face(tail,P(-.265,.214,0),hip,null,'#fff491','#f06345')
  b.face(shoulder,hip,P(-.018,.025,.044*k),null,'#e2623d')
 }
}
function rippleFan(w:Valley,parent:T.Group){
 const b=new Brush()
 for(const side of [1,-1])for(let n=0;n<3;n++){
  const line=(t:number,edge:number)=>{
   const a=t+n*.126
   return P(1.14-2.63*a,0,side*(.26+.82*Math.sqrt(a)+n*.13+.027*sin(a*18+.25)+edge*.042*sin(PI*t)))
  }
  for(let i=0;i<23;i++){
   const t=i/23,u=(i+1)/23
   b.face(line(t,0),line(u,0),line(u,1),line(t,1),ivory,ivory,P(0,1,0),[t,n,u,n])
  }
 }
 const stroke={value:0}
 const material=new T.ShaderMaterial({
  uniforms:{clock:w.art.uniforms.clock,night:w.art.uniforms.night,stroke},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   uniform float clock;
   varying vec2 line;
   void main(){
    vec3 p=(modelMatrix*vec4(position,1.)).xyz;
    p.y=.014+.011*(sin(2.6*p.x-4.1*p.z-clock)+sin(5.9*p.z+1.1*p.x+.81*clock));
    line=uv; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform float stroke,clock,night;
   varying vec2 line;
   void main(){
    float shimmer=.42+.16*sin(13.*line.y+20.*line.x-3.*clock);
    gl_FragColor=vec4(mix(vec3(.83,1.,.86),vec3(.15,.43,.72),night),shimmer*sin(3.14159*line.x)*stroke/(1.+line.y));
   }`
 })
 const water=b.end(material,parent,'Oar wash',false)!
 water.renderOrder=3
 return stroke
}
export class Skiff {
 readonly boat=new T.Group()
 private frame=new T.Group()
 private oars:T.Group[]=[]
 private wake:{value:number}
 private cycle=0
 private drive=0
 constructor(w:Valley){
  // Hull in the same frame as the sailboat. X is bow, Z is starboard.
  const b=new Brush(),frame=this.frame,mat=w.art.ink('HOUSE SKIFF')
  this.boat.add(frame)
  this.boat.name='Kingfisher · lake skiff'
  this.wake=rippleFan(w,this.boat)
  const pt=(u:number,k:number,h:number,rim=0)=>{
   const end=pow(abs(u),2.15)
   return P((1.028+h*.148)*u,-.118+.52*h+end*(.054+.072*h),k*((.34+.211*h)*(1-.828*end)*(1-.106*u)+rim))
  }
  const steps=18,tone=['#183946','#175057',lake,'#288782','#396e67']
  for(const k of [-1,1]){
   for(let i=0;i<steps;i++){
    const u=i*2/steps-1,v=(i+1)*2/steps-1
    for(let j=0;j<5;j++){
     const h=j*.2
     const normal=P(-u*.7,-.26,k).normalize()
     b.face(pt(u,k,h),pt(v,k,h),pt(v,k,h+.2,.012),pt(u,k,h+.2,.012),tone[j],rgb(tone[j],1.24),normal)
     b.face(pt(u,k,h,-.034),pt(v,k,h,-.034),pt(v,k,h+.2,-.034),pt(u,k,h+.2,-.034),j%2?wood:'#a95932','#cf8247',normal.negate())
    }
    b.bar(gold,pt(u,k,.77,.018),pt(v,k,.77,.018),.021,.019)
    b.bar(wood,pt(u,k,1,-.012),pt(v,k,1,-.012),.079,.079,6)
    b.bar(pine,pt(u,k,1.061,-.015),pt(v,k,1.061,-.015),.044,.04,6)
    if(i%3===0)b.bar(wood,pt(u,k,.31,-.069),pt(u,k,1,-.058),.042,.045)
    if(i%2===1){
     const stud=pt(u,k,.906,.022)
     b.rock(gold,stud.x,stud.y,stud.z,.017,.017,.014)
    }
    if(i>13){
     const x=pt((u+v)/2,k,.55,.022)
     const a=pt(u+.021,k,.55,.019),d=pt(v-.021,k,.55,.019)
     b.face(a,x.clone().add(P(0,.05,0)),d,x.clone().add(P(0,-.05,0)),gold,ivory)
    }
   }
   b.face(pt(k,1,0),pt(k,-1,0),pt(k,-1,1),pt(k,1,1),wood,pine)
   b.bar(gold,pt(k,1,1),pt(k,-1,1),.055,.043)
   b.bar(wood,pt(k,0,.14),pt(k,0,1.14),.09,.094,7)
   b.ring(gold,k*1.202,.628,0,.069,[0,0,0],12)
   b.pole(gold,.018,.478,.531*k,.036,.151,8)
   b.ring(gold,.018,.547,.531*k,.068)
  }
  for(let i=-6;i<=6;i++){
   const u=i/7.4
   b.box(i%2?'#975133':'#c97542',.135*i,.07,0,.129,.041,pt(u,1,.44).z*2-.086)
  }
  for(const u of [-.68,-.232,.48,.76]){
   const width=pt(u,1,.77).z*2-.086
   for(const j of [-1,1]){
    b.box(pine,u*1.14+j*.059,.289,0,.112,.046,width)
    for(const k of [-1,1])b.pole(gold,u*1.14+j*.059,.315,(width*.5-.044)*k,.013,.009,7)
   }
   b.box(pitch,u*1.14,.248,0,.147,.04,width)
  }
  for(let j=0;j<4;j++){
   b.ring('#eec184',.515,.328+j*.022,.15,.087+j*.005,[PI/2,0,0],15)
  }
  b.limb('#eec184',[P(.464,.334,.19),P(.39,.282,.12),P(.2,.131,.14),P(.039,.101,.222)],[.015,.015,.014,.015],6)
  b.box('#263e45',-.487,.187,-.194,.24,.171,.26)
  b.box('#cb5635',-.487,.276,-.194,.266,.038,.273)
  b.bar(gold,P(-.563,.318,-.192),P(-.413,.318,-.192),.024,.024,7)
  b.end(mat,frame,'Painted clinker hull • pine ribs and belaying ring',false)
  for(const k of [-1,1]){
   const hinge=new T.Group()
   hinge.position.set(.018,.547,.531*k)
   frame.add(hinge);this.oars.push(hinge)
   b.pole(pine,0,0,.3*k,.026,1.51,8,[PI/2,0,0])
   b.pole(wood,0,0,-.354*k,.032,.208,8,[PI/2,0,0])
   b.pole(gold,0,0,.04*k,.034,.129,8,[PI/2,0,0])
   for(let i=0;i<5;i++){
    const z=(.852+.099*i)*k,d=.055+sin(i*.61)*.124
    b.box(i===3?ivory:i===4?lake:pine,0,0,z,d,.034,.104)
   }
   b.end(mat,hinge,k===1?'Starboard oar':'Port oar',false)
  }
  this.moor()
  w.scene.add(this.boat)
 }
 hit(cast:T.Raycaster,ray:T.Ray){
  // Only board at the hull or a real oar. The fan of ripples and the open
  // water around the narrowing bow remain usable as fishing spots.
  if(!this.boat.visible)return Infinity
  cast.ray.copy(ray)
  return cast.intersectObject(this.frame,true)[0]?.distance??Infinity
 }
 moor(){
  this.boat.position.set(25.43,0,-11.49)
  this.boat.rotation.y=1.97
  this.drive=0;this.wake.value=0
 }
 pose(t:number,dt:number,still:boolean,speed:number,turn:number){
  const {position:{x,z},rotation:{y}}=this.boat
  const level=(u:number,v:number)=>surface(x+cos(y)*u+sin(y)*v,z-sin(y)*u+cos(y)*v,t)
  const a=level(.94,0),b=level(-.94,0)
  this.frame.position.y=(a+b)*.5
  this.frame.rotation.z=atan2(a-b,1.88)
  this.frame.rotation.x=clamp((level(0,-.46)-level(0,.46))*.58-turn*speed*.018,-.073,.073)
  this.wake.value=clamp(speed*.78)
  this.drive+=(clamp(abs(speed)*.73+abs(turn)*.4)-this.drive)*(1-Math.exp(-dt*7.7))
  this.cycle=(this.cycle+dt*(3.12+1.1*this.drive)*Math.sign(speed||1))%TAU
  for(const [i,oar] of this.oars.entries()){
   const k=i*2-1,amount=still?0:this.drive
   const yaw=(.54*cos(this.cycle)+.04)*amount-.42*(1-amount)
   const dip=.362+amount*(.203*sin(this.cycle)+.025)
   oar.rotation.set(k*dip,k*yaw-.166*turn,.06*amount*cos(this.cycle),'YXZ')
  }
 }
}

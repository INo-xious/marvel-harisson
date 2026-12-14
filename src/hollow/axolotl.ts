import * as T from 'three'
import {P,Brush,rgb} from '../world/mesh'
import {clamp,mix,random,smooth,TAU} from '../geo'

const {sin,cos,pow,abs}=Math
const vertex=/* glsl */`
 attribute vec3 color;
 attribute vec2 joint;
 uniform float time,stroke,fold,nod,glad,blink,breath,beat;
 uniform vec4 gesture;
 varying vec3 vNormal,vColor,vPoint,local;
 varying float lit;
 void main(){
  vec3 p=position,n=normal;
  local=p;
  float side=sign(p.x);
  float kind=joint.x,w=joint.y;
  float phase=time*1.97;
  if(kind==1.){
   // Flexible external gills. The fern blades flutter faster at the ends.
   float flare=gesture.w*sin(phase*4.2+side*1.37+3.2*w);
   float sway=.058*cos(phase*1.7+p.y*3.03+p.x*1.5)+.049*sin(phase*1.478+side)+.068*flare;
   p.z+=w*(sway-.233*stroke-.22*fold);
   p.x+=side*w*(.088*glad-.107*fold+.031*flare+.042*sin(phase+2.69*p.y));
   p.y+=w*(.051*sin(phase+.87*p.x)+.147*glad-.16*fold+.229*(side>0.?gesture.y:gesture.x));
  }else if(kind==2.){
   p.y=.11+(p.y-.11)*(1.-.971*blink);
  }else if(kind==3.){
   p.y+=glad*(.083*w-.021);
  }else if(kind==4.){
   float kick=phase*1.486+side*1.571+(p.z<-.8?3.14159:0.);
   p.z+=w*(.1+.193*stroke)*cos(kick);
   p.x+=w*side*(.062+.16*stroke)*sin(kick);
   p.y+=w*(.073+.16*stroke)*sin(kick+.571);
   // Lift a forepaw from the shoulder. The front toes turn out together.
   float wave=local.z>-.76?(side<0.?gesture.x:gesture.y):0.;
   float reach=side*.842*wave;
   vec2 hinge=vec2(.529*side,-.117);
   mat2 elbow=mat2(cos(reach),sin(reach),-sin(reach),cos(reach));
   p.xy=hinge+elbow*(p.xy-hinge);
   n.xy=elbow*n.xy;
   // A sweep of the elbow brings the webbed toes forward and
   // beyond the cheek. Keep the shoulder pinned to the torso.
   p.x+=w*side*.263*wave;
   p.y+=w*wave*(.087+.113*sin(phase*4.1));
   p.z+=w*wave*(.649+.087*cos(phase*4.1));
  }
  // A travelling bend passes from the hips into the paddle. Rotate the
  // whole cross-section with the tangent to preserve the tail's width.
  float s=max(0.,-p.z-.116);
  float size=.081+.112*stroke;
  float arg=beat-s*1.55;
  float delta=size*s*(.49+.366*s);
  float slope=atan(delta*1.55*cos(arg)-size*(.49+.732*s)*sin(arg));
  mat2 turn=mat2(cos(slope),-sin(slope),sin(slope),cos(slope));
  p.xz=vec2(delta*sin(arg),p.z)+turn*vec2(p.x,0.);
  n.xz=turn*n.xz;
  // Curl the back and whip the fin up last as the animal surfaces.
  float lift=smoothstep(.841,3.197,s)*gesture.z;
  p.y+=lift*(.323+.133*s);
  n.yz=mat2(cos(.46*lift),-sin(.46*lift),sin(.46*lift),cos(.46*lift))*n.yz;
  float head=smoothstep(-.85,.041,p.z);
  float angle=(nod+.021*sin(time*1.72))*head;
  mat2 tilt=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  p.yz=tilt*p.yz;
  n.yz=tilt*n.yz;
  p.y+=breath*.021*head+.018*sin(phase+s*1.74);
  lit=step(4.5,kind)+step(.5,kind)*(1.-step(1.5,kind))*w*.58;
  vNormal=normalize(mat3(modelMatrix)*n);
  vColor=color;
  vec4 world=modelMatrix*vec4(p,1.);
  vPoint=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
 }`
const fragment=/* glsl */`
 varying vec3 vNormal,vColor,vPoint,local;
 varying float lit;
 uniform float time,mirror,glad,wet,shade;
 void main(){
  if(mirror>.5&&vPoint.y<mirror-1.019)discard;
  vec3 n=normalize(vNormal),eye=normalize(cameraPosition-vPoint);
  vec3 key=normalize(vec3(-.54,.87,.54));
  float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),2.1);
  vec3 fill=mix(vec3(.465,.364,.617),vec3(1.18,1.121,1.213),.5+.5*n.y);
  fill+=vec3(.28,.119,.039)*clamp(dot(n,key),0.,1.);
  float pattern=sin(local.z*77.+local.y*7.)*sin(103.*local.y+4.*sin(local.x*73.));
  float fleck=smoothstep(.764,.962,pattern)*smoothstep(-.14,.45,local.y);
  vec3 tone=vColor*fill*(.811+fleck*.067);
  float dark=1.-smoothstep(.05,.19,dot(vColor,vec3(1.)));
  float gleam=pow(max(0.,dot(normalize(eye+key),n)),46.);
  tone+=(.073+.119*dark)*gleam;
  tone+=rim*vec3(.117,.258,.315)*(.97-.85*dark);
  tone+=vColor*lit*(.596+.262*sin(time*2.73+local.y*3.3)+glad*.52);
  // Keep the skin below the bloom threshold. Only the gill beads and
  // the pale dorsal markings are strong enough to glow through the mist.
  tone/=1.+.266*max(vec3(0.),tone-.314)*(1.-lit);
  float glint=sin(local.x*10.2+time+sin(local.z*9.7+time*1.4)*2.1);
  float submerged=wet*(1.-smoothstep(7.104,7.388,vPoint.y));
  tone+=vec3(.094,.212,.227)*submerged*smoothstep(.86,1.,glint)*max(n.y,.04);
  float below=1.-smoothstep(-.459,.073,vPoint.y);
  tone*=mix(vec3(1.),vec3(.537,.798,.999),max(below,submerged));
  if(mirror<.5&&wet<.5)tone=mix(tone,vec3(.021,.097,.163),.88*(1.-smoothstep(-.871,-.106,vPoint.y)));
  gl_FragColor=vec4(mix(tone*shade,vec3(.018,.113,.161),smoothstep(3.,19.,distance(vPoint,cameraPosition))*submerged*.819),1.);
 }`

type Point=T.Vector3
// Cross-sections from the end of the nose to the end of the tail.
// Each row gives depth, width, height and the height of the spine.
const sections=[
 [1.294,.006,.006,-.057],[1.278,.237,.133,-.043],[1.231,.463,.215,-.029],
 [1.163,.636,.291,-.018],[1.069,.782,.379,.005],[.941,.894,.459,.029],
 [.791,.974,.513,.044],[.617,1.014,.535,.054],[.435,.995,.518,.051],
 [.251,.94,.497,.035],[.037,.789,.471,.011],[-.123,.684,.449,-.015],
 [-.339,.652,.426,-.014],[-.641,.629,.411,-.022],[-.959,.586,.398,-.028],
 [-1.194,.511,.351,-.041],[-1.415,.383,.315,-.044],[-1.616,.301,.277,-.041],
 [-1.83,.243,.242,-.032],[-2.055,.18,.21,-.024],[-2.263,.132,.171,-.011],
 [-2.51,.093,.138,.013],[-2.719,.059,.116,.062],[-2.961,.041,.097,.104],
 [-3.164,.027,.068,.149],[-3.336,.016,.036,.18],[-3.492,.005,.003,.219]
]
const lerp=(a:T.Vector3,b:T.Vector3,k:number)=>a.clone().lerp(b,k)
function skin(tiny:boolean,coral:boolean){
 const b=new Brush(),rig:number[]=[]
 const bind=(part=0,weight?:(x:number,y:number,z:number)=>number)=>{
  while(rig.length<b.size*2){
   const i=rig.length*1.5
   rig.push(part,weight?weight(b.pos[i],b.pos[i+1],b.pos[i+2]):1)
  }
 }
 const r=random(23485),u=r.range
 const back=coral?'#ff956e':'#85bdcb',belly=coral?'#ffe6bd':'#ffead1'
 const middle=coral?'#ffb995':'#d7d9ed'
 const shade=coral?'#da5b73':'#579eaf'
 const flank=(idx:number,a:number)=>{
  const [z,w,h,y]=sections[idx]
  return P(w*cos(a),y+h*sin(a),z)
 }
 const n=tiny?18:36
 const index=b.size
 for(let i=0;i<sections.length;i++){
  const [z]=sections[i]
  for(let j=0;j<n;j++){
   const a=j*TAU/n
   const p=flank(i,a)
   const ds=flank(i,a+.002).sub(flank(i,a-.002))
   const dz=flank(Math.min(sections.length-1,i+1),a).sub(flank(Math.max(0,i-1),a))
   const normal=dz.cross(ds).normalize()
   const q=sin(a)
   const spot=.021*sin(z*7.+j)+.043*cos(j*2+z*2)
   const t=smooth(-.71,.421,q+spot)
   const col=rgb(belly).lerp(rgb(middle),t).lerp(rgb(back),smooth(.18,.963,q+spot))
   col.lerp(rgb(shade),smooth(.742,1.,q)*.27)
   b.add(p,normal,col,j/n,i/sections.length)
   if(i){
    const k=index+i*n+j,l=index+i*n+(j+1)%n
    b.idx.push(k-n,k,l,l,l-n,k-n)
   }
  }
 }
 // Dorsal and ventral fins grow from the same centre line as the tail.
 for(const side of [1,-1]){
  const ridge=(i:number,v:number)=>{
   const [z,w,h,y]=sections[i]
   const power=smooth(side>0?-.019:1.073,2.409,-z)*(1-smooth(2.717,3.508,-z))
   return P(.026*v*sin(z*4),y+side*(h*.723+v*power*(side>0?.487:.336)),z)
  }
  for(let i=side===1?11:16;i<sections.length;i++){
   for(const v of [0,.741,.941]){
    const next=v===0?.741:v<.8?.941:1
    const coat=v===0?shade:v<.8?'#8cdeec':'#ffe1b2'
    b.face(ridge(i-1,v),ridge(i,v),ridge(i,next),ridge(i-1,next),coat,v===0?'#a8deec':'#caffdf')
   }
  }
 }
 bind()
 // Short limbs with separate toes. Rear feet paddle half a beat behind.
 for(const s of [-1,1])for(const rear of [false,true]){
  const origin=rear?P(.367*s,-.107,-1.241):P(.529*s,-.117,-.164)
  const elbow=rear?P(.711*s,-.309,-1.488):P(.768*s,-.368,-.344)
  const paw=rear?P(.89*s,-.444,-1.747):P(.949*s,-.484,.067)
  b.limb(middle,[origin,elbow,paw],[.152,.132,.067],9,.083,.033,.034)
  b.rock(belly,paw.x,paw.y,paw.z,.115,.065,.112,undefined,tiny?0:1)
  const toes=rear?5:4
  for(let k=0;k<toes;k++){
   const a=(k/(toes-1)-.5)*1.916
   const tip=paw.clone().add(P(s*(.053+.171*sin(a)),-.085,(rear?-1:1)*.216*cos(a)))
   const mid=lerp(paw,tip,.62);mid.y+=.024
   b.limb('#ffcfaf',[paw,mid,tip],[.042,.032,.023],5,.021,.012)
   b.rock('#ffdaa7',tip.x,tip.y,tip.z,.033)
  }
  bind(4,(x,y,z)=>clamp(Math.hypot(x-origin.x,y-origin.y,z-origin.z)/.634))
 }
 // Six antler-like gill stalks branch into paired feathery filaments.
 for(const s of [-1,1])for(let j=0;j<3;j++){
  const root=P(s*(.544+.146*j),.286-.137*j,.282-.143*j)
  const end=P(s*[1.208,1.654,1.913][j],[1.422,.886,.248][j],[-.161,-.183,-.375][j])
  const bow=P(s*[.74,1.335,1.411][j],[1.132,.418,.011][j],.237)
  const point=(f:number)=>lerp(lerp(root,bow,f),lerp(bow,end,f),f)
  const len=end.distanceTo(root)
  const w=(x:number,y:number,z:number)=>clamp(Math.hypot(x-root.x,y-root.y,z-root.z)/len)
  const pink=coral?'#cd466b':'#f35e91',light=coral?'#ffe8a6':'#ffb7a1'
  const axis=Array.from({length:10},(_,k)=>point(k/9))
  b.limb(pink,axis,axis.map((_,k)=>.113-.0096*k),8,.03,.047)
  for(let k=0;k<9;k++){
   const q=axis[k].clone(),h=axis[k+1].clone()
   q.z+=.091-k*.008;h.z+=.091-(k+1)*.008
   b.bar('#ffc288',q,h,.022,.022,5)
  }
  const strands=tiny?7:12
  for(let k=0;k<strands;k++){
   const t=.118+.866*k/strands,at=point(t)
   const d=point(t+.012).sub(at).normalize()
   const across=P(-d.y,d.x,0).normalize()
   for(const sign of [-1,1]){
    const length=u(.202,.311)*(.736+.29*sin(t*3.19))
    const tip=at.clone().addScaledVector(across,length*sign).addScaledVector(d,.151+.067*t)
    tip.z+=u(-.034,.051)
    const mid=lerp(at,tip,.612).addScaledVector(d,-.058)
    const color=rgb(pink).lerp(rgb(light),t*.647)
    b.limb(color,[at,mid,tip],[.036,.038,.012],tiny?4:5,.132,.04)
    if(!tiny||k%2===1)b.rock(rgb(k%3?'#ffb695':'#ffefac',1.227),tip.x,tip.y,tip.z,.022,.029,.025)
   }
  }
  b.rock('#ffe299',end.x,end.y,end.z,.046)
  bind(1,w)
 }

 // Sample the head surface for every mark and each point in the smile.
 const face=(x:number,y:number)=>{
  for(let i=1;i<=7;i++){
   const [z,width,h,k]=sections[i]
   const level=(y-k)/h
   const q=(x/width)**2+level**2
   if(q>1)continue
   let a=0,b=1
   const [v,w,hh,kk]=sections[i-1]
   for(let t=0;t<11;t++){
    const f=(a+b)/2
    if((x/mix(w,width,f))**2+((y-mix(kk,k,f))/mix(hh,h,f))**2>1)a=f
    else b=f
   }
   return mix(v,z,(a+b)/2)
  }
  return .612
 }
 for(const s of [-1,1]){
  const x=.555*s,y=.111,z=face(x,y)
  const turn:[number,number,number]=[-.139,.37*s,0]
  const mark=(color:string,dx:number,dy:number,dz:number,w:number,h:number,d:number,k=1)=>
   b.rock(color,x+dx,y+dy,z+dz,w,h,d,turn,tiny?Math.max(1,k-1):k)
  mark('#f6e5c8',0,0,-.023,.189,.199,.097,2)
  mark('#301d44',0,0,.01,.164,.174,.108,2)
  mark('#733550',.013*s,-.041,.028,.141,.132,.103,2)
  mark('#f4a644',.021*s,-.037,.048,.123,.121,.092,2)
  mark('#180f2a',.017*s,.015,.057,.121,.133,.098,2)
  mark('#fff9db',-.047+.048*s,.069,.155+s*.017,.038,.042,.019)
  mark('#fffbdc',.056+.066*s,-.036,.132-s*.03,.019,.021,.014)
  bind(2)
  b.rock('#855168',.175*s,.044,face(.175,.044)+.003,.024,.015,.011,[0,s*.063,0])
  const blushZ=face(.609,-.109)
  b.rock('#f79293',.609*s,-.109,blushZ-.018,.144,.067,.046,[.193,s*.438,.094*s],tiny?0:2)
  for(let i=0;i<5;i++){
   const x=(.548+.047*i)*s,y=-.094+.038*cos(2.417*i)
   b.rock('#ffe6ac',x,y,face(x,y)+.034,.012,.013,.009)
  }
  bind()
 }
 const lip=[],throat=[]
 for(let i=0;i<27;i++){
  const x=(i/13-1)*.396
  const y=-.139+.061*pow(abs(x/.396),2.381)
  const point=P(x,y,face(x,y)+.009)
  lip.push(point)
  throat.push(point.clone().add(P(0,-.029,-.014)))
 }
 b.limb('#f5b6a1',throat,lip.map((_,i)=>.007+.019*sin(i*TAU/52)),6,.014,.013)
 b.limb('#43243e',lip,lip.map((_,i)=>.009+.009*sin(i*TAU/52)),7,.011,.01)
 bind(3,x=>abs(x/.396)**1.83)
 // A small branch of bioluminescent spots between the eyes continues
 // along the back so a swimmer seen from above is still recognizable.
 for(let i=4;i<23;i++){
  for(const s of [-1,1]){
   const a=TAU*.25+s*(i<9?.263:.538)
   for(let j=0;j<(tiny?1:3);j++){
    const p=flank(i,a+u(-.19,.19))
    const size=(i>18?.51:1)*(j?u(.013,.028):.041)
    b.rock(rgb(j?'#affbdc':'#fff6b0',1.284),p.x,p.y-.003,p.z,size,size*.74,size)
   }
  }
 }
 bind(5)
 const object=new T.Group()
 const temp=new T.MeshBasicMaterial()
 const mesh=b.end(temp,object,'External gills, toes, face and paddle',false)!
 const geometry=mesh.geometry
 temp.dispose()
 geometry.setAttribute('joint',new T.Float32BufferAttribute(rig,2))
 geometry.boundingSphere!.radius+=1.28
 return geometry
}

export class Axolotl{
 readonly mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
 private uniforms
 private last?:number
 constructor(parent:T.Object3D,mirror:{value:number},small=false,coral=false,wet=false,template?:Axolotl){
  this.uniforms={
   time:{value:0},stroke:{value:0},fold:{value:0},glad:{value:0},nod:{value:0},mirror,
   beat:{value:0},gesture:{value:new T.Vector4(0,0,0,0)},blink:{value:0},breath:{value:0},shade:{value:1},wet:{value:wet?1:0}
  }
  const material=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,uniforms:this.uniforms})
  const mesh=this.mesh=new T.Mesh(template?.mesh.geometry??skin(small,coral),material)
  mesh.name=coral?'The little lantern':'The keeper of the lake'
  parent.add(mesh)
 }
 gesture(left=0,right=0,tail=0,flutter=0){
  this.uniforms.gesture.value.set(left,right,tail,flutter)
 }
 animate(t:number,stroke=0,nod=0,glad=0,closed=0,shade=1){
  const u=this.uniforms,phase=(t+.23)%5.183
  // Integrate the stroke rate. Multiplying the global clock by the
  // current speed makes the tail snap when a swimmer starts or stops.
  if(this.last===undefined||t<this.last)u.beat.value=t*1.8518
  else u.beat.value+=(t-this.last)*(1.8518+.676*stroke)
  this.last=t
  u.time.value=t
  u.breath.value=sin(t*2.51)
  u.stroke.value=stroke;u.nod.value=nod;u.glad.value=glad
  u.blink.value=Math.max(closed,1-smooth(.016,.108,abs(phase-1.67)))
  u.fold.value=closed
  u.shade.value=shade
 }
}

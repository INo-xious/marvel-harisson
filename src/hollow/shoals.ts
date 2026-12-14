import * as T from 'three'
import {P,Brush,rgb,pack} from '../world/mesh'
import {mix,random,smooth,TAU} from '../geo'

const {cos,sin}=Math
// Each little reef has open water on every side. A shoal can circle the
// coral and scatter away from an approaching swimmer without hitting bark.
export const reefs=[P(2.151,3.596,-1.279),P(-5.378,2.647,-9.327),P(4.513,3.64,-20.562)]
export const pigments=[
 ['#1b5c94','#20bec8','#9fffee','#fff2a1'],
 ['#703461','#fc7661','#ffc78f','#fff3c9'],
 ['#3c3a98','#9570ed','#fdabfb','#dafff9']
]
type Point=T.Vector3
const vertex=/* glsl */`
 attribute vec3 color;
 attribute vec4 tide;
 uniform float t;
 varying vec3 dye,face,point;
 varying float gloss;
 void main(){
  vec3 q=position;
  float phase=tide.x+t*5.016+tide.z;
  float u=clamp(.317-q.z,0.,1.36);
  float flex=.283*sin(phase*1.929+q.z*4.11);
  q.x+=flex*u*u;
  q.y+=.067*u*u*sin(phase*.934+2.7*q.z);
  vec3 n=normal;
  n.z+=n.x*flex*u*1.48;
  point=(instanceMatrix*vec4(q,1.)).xyz;
  face=normalize(mat3(instanceMatrix)*n);
  dye=color;
  float pulse=.5+.5*cos(2.11*t+3.9*position.z+tide.x);
  gloss=pulse;
  float k=smoothstep(.04,.36,dot(color,vec3(1.)));
  dye=mix(dye,vec3(1.74,.807,.077)*(.271+.47*color.r+.11*pulse)+color*.113,k*tide.y);
  dye*=tide.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
 }`
const fragment=/* glsl */`
 varying vec3 dye,face,point;
 varying float gloss;
 void main(){
  vec3 v=cameraPosition-point;
  float d=length(v);
  float rim=1.-abs(dot(normalize(v),normalize(face)));
  vec3 c=dye*(.838+.39*face.y+.119*gloss+rim*rim*.37);
  c=mix(c,vec3(.015,.157,.214),1.-exp(-.00469*d*d));
  if(d<.79 && smoothstep(.258,.783,d)<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
  gl_FragColor=vec4(c,1.);
 }`

function silver(style:number){
 const b=new Brush(),[shade,mid,pearl,light]=pigments[style]
 const n=10
 // +Z is the nose. Cross sections taper to a narrow tail stock.
 const bones=[[-.538,.037,.021],[-.35,.141,.078],[-.157,.232,.139],[.111,.27,.163],[.319,.206,.156],[.453,.112,.107],[.51,.027,.029]]
 const point=(k:number,i:number)=>{
  const [z,h,w]=bones[k],a=i*TAU/n
  return P(w*sin(a),h*cos(a)*(style===2?1.12:style===0?.813:1.014)+.064*z,z)
 }
 for(let j=0;j<bones.length-1;j++){
  for(let k=0;k<n;k++){
   const f=cos((k+.5)*TAU/n)
   const c=rgb(f>.83?shade:f>.011?mid:pearl,j===0?.64:j===3&&style===1?.836:1)
   b.face(point(j,k),point(j,k+1),point(j+1,k+1),point(j+1,k),c,rgb(c,1.12))
   if(j===5)b.face(point(j+1,k),point(j+1,k+1),P(0,.018,.52),null,pearl)
  }
 }
 for(const s of [-1,1]){
  // Large glass eyes, a dotted lateral line, and paired gauzy fins.
  b.rock('#0c1737',s*.141,.062,.293,.046,.065,.061)
  b.rock('#edffff',s*.183,.084,.329,.013,.019,.016)
  for(let i=0;i<4;i++){
   const p=point(i+1,s>0?2:8)
   b.rock(rgb(light,1.62),p.x,p.y-.044,p.z,.021,.026,.032)
  }
  const hinge=P(s*.129,-.058,.182)
  const edge=P(s*.387,-.131,-.164)
  b.face(hinge,P(s*.188,.029,.056),edge,P(s*.17,-.132,-.139),mid,pearl)
  b.bar(light,hinge,edge,.011)
  const tip=P(s*.056,s*(style===2?.363:.284)-.041,style===1?-.936:-.873)
  const notch=P(0,-.029,-.688)
  const base=P(0,-.014,-.446)
  const wing=P(0,s*.154-.038,-.624)
  b.face(base,wing,tip,notch,mid,rgb(pearl,1.607))
  b.face(base,P(s*.049,-.036,-.584),notch,tip,shade,pearl)
  b.bar(rgb(pearl,1.44),wing,tip,.018)
  if(style!==1){
   const fin=tip.clone().add(P(.01,s*.016,-.228))
   b.bar(light,tip,fin,.009)
  }
 }
 b.face(P(0,.18,.12),P(.01,.192,-.219),P(0,.346,-.344),P(0,.327,-.064),mid,pearl)
 if(style===0){
  const root=P(0,.152,.327),peg=P(0,.357,.432),bulb=P(0,.348,.608)
  b.limb(mid,[root,peg,bulb],[.022,.016,.009],4)
  b.rock(rgb(light,2.331),bulb.x,bulb.y,bulb.z,.053)
 }else{
  b.face(P(0,-.177,.089),P(0,-.213,-.154),P(0,-.378,-.348),null,mid,pearl)
 }
 const m=new T.ShaderMaterial({name:'Lanternfish',side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,uniforms:{t:{value:0}}})
 const mesh=b.end(m,new T.Group(),'Lanternfish',false)!
 pack(mesh.geometry)
 return {g:mesh.geometry,m}
}

const streams=[P(-2.196,4.718,-6.212),P(1.226,2.648,-13.828),P(-6.88,2.169,-21.899),P(7.665,3.051,-7.319)]
export function shoals(scene:T.Scene,simple:boolean){
 const r=random(3726),u=r.range
 const collections=pigments.map((_,kind)=>{
  const {g,m}=silver(kind)
  const pod=(center:Point,index:number,count:number)=>Array.from({length:count},(_,i)=>{
   const reef=index>=0
   const scale=(i===0&&reef?.706:u(.253,.406))*(reef?1:.772)
   return {center,index,scale,radius:u(1.168,1.866)*(reef?1:.74),
    phase:TAU*i/count+u(-.369,.371),speed:u(.771,.981)*(1+kind*.103),
    height:u(-.401,.68),light:u(.679,1.183),dash:0,offset:P(),yaw:0,lift:0,wiggle:u(0,TAU)}
  })
  const fish=pod(reefs[kind],kind,simple?8:13)
  streams.forEach((point,i)=>{if(i%3===kind)fish.push(...pod(point,-1,simple?4:7))})
  const tide=new T.InstancedBufferAttribute(new Float32Array(fish.length*4),4)
  tide.setUsage(T.DynamicDrawUsage)
  g.setAttribute('tide',tide)
  const mesh=new T.InstancedMesh(g,m,fish.length)
  mesh.name=['Lanternfish','Peach veilfins','Violet swallowtails'][kind]
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return {fish,mesh,tide,kind}
 })
 const rig=new T.Object3D(),p=P(),shy=P(),old=P()
 let init=true
 return (t:number,dt:number,player:Point,gold:number[],pulse:number[],still:boolean)=>{
  for(const {fish,mesh,tide,kind} of collections){
   const dir=kind===1?1:-1
   mesh.material.uniforms.t.value=t
   for(let i=0;i<fish.length;i++){
    const f=fish[i],reef=f.index>=0
    const lit=reef?gold[kind]:0
    const answer=reef?pulse[kind]:0
    const a=dir*(f.phase+t*f.speed+.212*sin(t*1.31+f.phase))+.261*answer
    const radius=f.radius*(1-.24*lit+.296*answer)
    const x=radius*sin(a),z=radius*cos(a)*.86
    p.copy(f.center)
    p.x+=x;p.z+=z
    p.y+=f.height+.166*sin(2.071*a)+.128*sin(a*1.74+t+f.phase)+answer*1.136
    shy.subVectors(p,player)
    const d=shy.length()
    const startle=still?0:1-smooth(.363,1.319,d)
    f.dash=mix(f.dash,startle,1-Math.exp(-dt*(startle>.11?9.83:3.15)))
    const strength=reef?1-lit*.871:1
    old.copy(f.offset)
    f.offset.lerp(shy.normalize().multiplyScalar(.836*f.dash*strength),1-Math.exp(-dt*7.16))
    p.add(f.offset)
    const dx=(f.offset.x-old.x)/Math.max(dt,.007),dz=(f.offset.z-old.z)/Math.max(dt,.007)
    const angle=Math.atan2(dir*radius*cos(a)+dx,-dir*.86*radius*sin(a)+dz)
    const diff=Math.atan2(sin(angle-f.yaw),cos(angle-f.yaw))
    f.yaw+=diff*(init||still?1:-Math.expm1(-dt*7.89))
    f.wiggle+=still?0:dt*f.dash*4.64
    rig.position.copy(p)
    rig.rotation.set(-.146*cos(a+t)-.171*answer,f.yaw,-.072*dir-.143*sin(a+f.phase),'YXZ')
    rig.scale.setScalar(f.scale)
    rig.updateMatrix()
    mesh.setMatrixAt(i,rig.matrix)
    tide.setXYZW(i,f.phase*9.41,lit,f.wiggle,f.light*(reef?.907+.194*answer:.802))
   }
   tide.needsUpdate=true
   mesh.instanceMatrix.needsUpdate=true
  }
  init=false
 }
}

import * as T from 'three'
import {P,Brush,rgb,pack} from '../world/mesh'
import {smooth,random,TAU} from '../geo'
import {pigments,reefs} from './shoals'
import {floor} from './channels'

const {sin,cos}=Math
const bellVertex=/* glsl */`
 attribute vec3 color;
 uniform float t,glow,wake,song;
 varying vec3 hue,world,facet;
 varying vec2 coords;
 void main(){
  float age=t*2.518;
  vec3 q=position;
  float skirt=smoothstep(-.192,.093,-q.y);
  float loose=smoothstep(.099,1.286,-q.y);
  float contract=sin(age+1.476*q.y);
  q.xz*=.829+.171*wake+skirt*.139*contract;
  q.y*=1.-.119*contract;
  q.x+=loose*(.187*sin(t*2.633+2.466*position.y)+.064*position.z);
  q.z+=loose*(.153*cos(t*1.177+3.096*position.y+.744*position.x));
  q.y+=loose*.312*(1.-wake);
  hue=mix(color,vec3(1.791,.947,.083)*(.683+color.r),glow);
  hue*=.483+.297*wake+song*.342+.091*contract;
  facet=mat3(modelMatrix)*normal;
  world=(modelMatrix*vec4(q,1.)).xyz;
  coords=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const bellFragment=/* glsl */`
 varying vec3 world,facet,hue;
 varying vec2 coords;
 void main(){
  vec3 v=cameraPosition-world;
  float d=length(v);
  float rim=1.-abs(dot(normalize(v),normalize(facet)));
  vec3 c=hue*(.969+.72*rim*rim);
  float a=.91;
  if(coords.y>1.01){
   float ridge=sin(coords.x*50.266);
   c+=hue*(.21*ridge+.143*ridge*ridge)+vec3(.048,.171,.196)*rim;
   a=.48+.39*rim+.076*ridge;
  }
  gl_FragColor=vec4(c,clamp(a,0.,1.)*smoothstep(.29,.86,d)*(1.-smoothstep(6.1,21.,d)));
 }`
const circle=(r:number,y:number,a:number)=>P(r*cos(a),y,r*sin(a))

function medusa(kind:number,simple:boolean){
 const body=new Brush()
 const [dark,mid,pale,shine]=pigments[kind]
 const n=simple?28:40
 const slice=[[.002,.582],[.281,.554],[.462,.453],[.594,.291],[.661,.093],[.669,-.026],[.633,-.086],[.608,-.079]]
 const pt=(a:number,k:number)=>{
  const [r,h]=slice[k]
  return circle(r+.036*r*cos(8*a),h-.057*sin(a*8)*(k/7)**2,a)
 }
 const colors=[shine,pale,mid,mid,dark,pale,shine,pale]
 for(let j=0;j<n;j++){
  const a=TAU*j/n,d=TAU*(j+1)/n
  for(let k=1;k<slice.length;k++){
   body.face(pt(a,k-1),pt(d,k-1),pt(d,k),pt(a,k),colors[k-1],colors[k],undefined,[j/n,2+(k-1)/7,(j+1)/n,2+k/7])
  }
  const p=pt(a,5)
  if(j%2===0)body.rock(rgb(shine,1.884),p.x,p.y,p.z,.028)
 }
 body.rock(rgb(shine,1.196),0,.197,0,.223,.187,.229,undefined,1)
 for(let i=0;i<12;i++){
  const a=TAU*i/12
  const twist=Array.from({length:9},(_,j)=>circle(.174+.371*sin(j*.196+.29),.234-.144*j,a+.26*cos(j*.73)))
  body.limb(i%2?mid:pale,twist,twist.map((_,j)=>.026+.023*cos(j*2.213)),5)
  const l=1.12+.219*cos(a*3)+.192*sin(7*a)
  const thread=Array.from({length:14},(_,j)=>circle(.521+.058*sin(a*5+j*.927),.161-l*j/12,a+.126*sin(j*.691+a)))
  const tip=thread[thread.length-1]
  body.limb(rgb(pale,1.171),thread,thread.map((_,j)=>.013+.005*sin(j*.726)),4)
  body.rock(shine,tip.x,tip.y,tip.z,.026,.071,.026)
 }
 const uniforms={t:{value:0},glow:{value:0},wake:{value:0},song:{value:0}}
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms,vertexShader:bellVertex,fragmentShader:bellFragment,name:'Moon jelly'})
 const obj=body.end(m,new T.Group(),'Moon jelly',false)!
 pack(obj.geometry,true)
 return {g:obj.geometry,m,uniforms}
}

export function jellies(scene:T.Scene,simple:boolean){
 const r=random(338871),u=r.range
 const forms=reefs.map((p,i)=>{
  const {g,m,uniforms}=medusa(i,simple)
  const medusae=Array.from({length:simple?3:5},(_,k)=>{
   const o=new T.Mesh(g,m)
   o.name=k?'Moon jelly fry':'Moon jelly'
   o.renderOrder=6
   scene.add(o)
   return o
  })
  return {medusae,uniforms,p}
 })
 // Wanderers near the flooded columns. The taller reefs have their own
 // sleeping family. These smaller ones drift between them from the start.
 const wild=[P(-6.417,5.319,-2.697),P(5.618,4.685,-7.423),P(.899,5.19,-11.18),P(-.966,4.368,-17.817),P(-6.31,4.618,-21.416),P(6.116,2.637,.581)]
 const drift=wild.map((p,i)=>{
  const src=forms[i%3].medusae[0]
  const material=(src.material as T.ShaderMaterial).clone()
  material.uniforms.wake.value=1
  const mesh=new T.Mesh(src.geometry,material)
  mesh.scale.setScalar(u(.292,.644));mesh.renderOrder=6
  mesh.name='Drifting veil'
  scene.add(mesh)
  return {mesh,p}
 })
 return (t:number,gold:number[],open:number[],pulse:number[])=>{
  for(let i=0;i<forms.length;i++){
   const {p,medusae,uniforms}=forms[i]
   uniforms.t.value=t+.841*i
   uniforms.wake.value=open[i];uniforms.glow.value=gold[i]*(1-.928*open[i]);uniforms.song.value=pulse[i]
   for(let j=0;j<medusae.length;j++){
    const q=medusae[j]
    const a=j*2.399+.386*t+.913*i
    const sway=(.062+.264*open[i])*(j===0?1:3.41)
    const grown=j===0?1:smooth(.18,.97,open[i])
    const y=j===0?2.019:1.096+.257*sin(a+1.178*j)
    q.visible=grown>.004
    q.position.copy(p).add(P(sway*cos(a),.126+y*open[i]+(.116+.086*open[i])*sin(t*2.34+i+j),sway*sin(a)))
    q.rotation.set(.073*sin(a),a,.093*cos(a*2.416))
    q.scale.setScalar(j===0?.593+.578*open[i]:grown*(.211+.029*j))
   }
  }
  drift.forEach(({mesh,p},i)=>{
   const a=t*.527+i*5.28
   mesh.position.copy(p).add(P(.826*sin(a),.588*sin(a*.937)+.074*sin(t*2.8),.761*cos(a)))
   mesh.rotation.set(.171*sin(a),a,.159*cos(a*1.31))
   mesh.material.uniforms.t.value=t+.746*i
  })
 }
}

// Coral grows from the floor up to each bell. Forked branches leave the
// front open for the visitor to come close.
export function coral(stone:Brush,plant:Brush,prism:Brush,simple:boolean){
 const r=random(51574),u=r.range
 for(const [i,p] of reefs.entries()){
  const [dark,mid,light]=pigments[i],bottom=floor(p.x,p.z)-.351
  const left=p.x>0?1:-1
  const base=P(p.x,bottom,p.z)
  for(let k=0;k<11;k++){
   const foot=base.clone().add(circle(u(.227,1.293),.166,k*2.399))
   stone.rock(dark,foot.x,foot.y,foot.z,.667,u(.524,1.069),.696,[.14,k,.113],-1)
  }
  const bud=p.clone().add(P(0,-.691,0))
  const branch=(o:T.Vector3,angle:number,h:number,w:number,n:number)=>{
   const tip=o.clone().add(circle(h*u(.391,.594),h,angle))
   const fork=o.clone().lerp(tip,.588).add(circle(.049,.013,angle+.6))
   plant.limb(n>1?dark:mid,[o,fork,tip],[w,w*.758,w*.539],6)
   if(n){
    branch(tip,angle+u(-.59,.59),h*u(.49,.748),w*.602,n-1)
    branch(fork,angle+u(.72,2.92),h*u(.39,.731),w*.586,n-1)
   }else{
    prism.rock(rgb(light,1.161),tip.x,tip.y,tip.z,.042,.091,.045)
   }
  }
  for(let k=0;k<9;k++){
   const a=TAU*k/9
   const at=base.clone().add(circle(.325,.056,a))
   branch(at,a,(p.y-bottom)*u(.238,.405)*(.887+.152*left*cos(a)),.148,(k%3?3:4)-(simple?1:0))
   const point=bud.clone().add(circle(.438,.042,a))
   const stem=[base,at.clone().add(circle(.226,.42,a)),bud.clone().add(circle(.268,-.306,a+.478)),point]
   stone.limb(dark,stem,[.299,.214,.127,.071],7)
   const k1=point.clone().add(circle(.121,.197,a))
   prism.limb(light,[point,k1],[.057,.018],6)
  }
  prism.rock(mid,bud.x,bud.y-.116,bud.z,.478,.237,.441)
 }
}

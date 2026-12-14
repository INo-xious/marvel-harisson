import * as T from 'three'
import {P,Brush,rgb,pack} from '../world/mesh'
import {clamp,mix,random,TAU} from '../geo'
import {floor,nursery,lost,lilies,pillars} from './channels'
import type {CavernPaint} from './pigment'

const {sin,cos,PI}=Math
const reed=['#348a8b','#4e7dad','#3f9581','#43748a','#247683','#2d96ae']
const rock=['#41476d','#384872','#364777','#465d7d','#326280']
const gem=['#77ddeb','#388dcb','#7d8be2','#ad77ce','#926fee','#43baa7']
const vertex=/* glsl */`
 attribute vec3 color;
 uniform float t,heat;
 varying vec3 tint,surface,p;
 varying vec2 local;
 void main(){
  vec3 q=position;
  #ifdef LEAF
   q.x+=.114*sin(1.36*t+1.732*q.x+.419*q.z)*uv.y*uv.y;
   q.z+=.067*sin(1.74*t+.466*q.y+.436*q.x+.13*q.z)*uv.y;
  #endif
  #ifdef LILY
   // The centre stays on its calyx while each outer petal unfolds.
   float a=uv.y;
   q.xz*=.35+.65*heat;
   q.y+=a*a*(.551-.641*heat)+.032*sin(t+3.16*position.x)*a;
  #endif
  #ifdef ROOF
   q.y+=.061*sin(1.41*q.x+q.z*.71+t)+.039*cos(1.27*q.z-q.x*.81-t);
  #endif
  tint=color;surface=normalize(mat3(modelMatrix)*normal);
  p=(modelMatrix*vec4(q,1.)).xyz;
  local=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
const dye=/* glsl */`
 uniform sampler2D water;
 uniform float t,heat;
 uniform vec3 swimmer;
 varying vec3 tint,surface,p;
 varying vec2 local;
 void main(){
  vec3 d=cameraPosition-p;
  vec3 v=normalize(d),n=normalize(surface);
  float dist=length(d);
  // The swimmer can turn with a root just behind the camera. Clear a
  // soft aperture along that short sight line before sampling the water.
  if(dist<4.83){
   vec3 line=swimmer-cameraPosition;
   float u=dot(-d,line)/max(dot(line,line),.0001);
   float side=length(-d-u*line);
   float coverage=smoothstep(.61,1.42,dist);
   if(u<.969){
    float gap=.962-.387*max(u,0.);
    coverage*=smoothstep(gap,gap+.524,side);
   }
   float stipple=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
   if(coverage<=stipple)discard;
  }
  float rim=pow(1.-abs(clamp(dot(n,v),-1.,1.)),2.);
  vec2 q=vec2(p.x+.192*p.y,p.z-.311*p.y);
  vec2 dr=vec2(.241,-.117)*t;
  vec2 ripple=texture2D(water,.072*q+.063*dr).gb-.5;
  vec3 cur=texture2D(water,q*.172+.087*ripple-.074*dr).rgb;
  float a=sin(5.84*q.x+2.79*q.y+t*.661+.612*sin(q.x*3.43-q.y+t)+2.6*cur.b);
  float b=sin(4.71*q.y-q.x*2.975-t*.59+1.93*ripple.x+2.1*cur.r);
  float caustic=smoothstep(.696,1.049,.573*a+.458*b+.32*ripple.x);
  float shaft=.75+.61*cos(p.x*.593+.428*p.y+1.54*cos(.602*p.z)+t*.276+cur.r*.217);
  vec3 turquoise=vec3(.077,.371,.408);
  vec3 deep=vec3(.0054,.029,.081);
  vec3 sky=mix(deep,vec3(.027,.266,.315),smoothstep(-.57,.946,-v.y+.068*p.y));
  float near=1.-smoothstep(.7,3.731,length(p-swimmer));
  float fresnel=clamp(.3+.4*n.y+.315*n.x-.13*n.z,.111,1.);
  vec3 color=tint*(.254+.887*fresnel+.163*shaft+.127*cur.x)*vec3(.534,.823,.976);
  color+=vec3(.05,.164,.168)*(caustic*.671+.041*cur.r+.077*rim)*(.36+shaft+near);
  color+=vec3(.081,.109,.169)*near*.261;
  #ifdef LEAF
   color+=tint*(.516*local.y*local.y+.312*rim);
  #endif
  #ifdef PRISM
   color+=tint*(.23+local.y*.47+.44*rim);
   color+=vec3(.15,.39,.52)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.23,.89,.374)))),21.);
  #endif
  #ifdef LILY
   color=(.472+.257*rim+.163*cur.y+heat*1.16)*tint;
   color+=vec3(.07,.26,.32)*heat*pow(local.y,5.);
  #endif
  #ifdef ROOF
   float day=.15+.45*cur.r+.42*cur.b+.14*shaft+.344*caustic;
   color=mix(turquoise*day,vec3(.387,.859,.926),smoothstep(.56,.91,abs(v.y))*(.36+.526*day));
   sky+=vec3(.071,.16,.17)*max(0.,-v.y);
  #endif
  float mist=1.-exp(-.0048*dist*dist);
  color=mix(color,sky,mist);
  color+=vec3(.048,.17,.19)*(.56+.43*shaft)*smoothstep(-.71,.79,-v.y)*min(1.,dist*.057);
  gl_FragColor=vec4(color,1.);
 }`

type Pt=T.Vector3
const offset=(p:Pt,r:number,h:number,a:number)=>p.clone().add(P(r*sin(a),h,r*cos(a)))
const seed=(point:Pt,top:number,s:number,c:string,b:Brush)=>{
 const a=point.x+point.z,n=5
 for(let i=0;i<n;i++){
  const u=a+i*TAU/n,v=a+(i+1)*TAU/n
  const p=offset(point,s,top*.761,u),q=offset(point,s,top*.761,v)
  const f=.79+.224*cos(i*3.611)
  b.face(offset(point,s*.91,0,u),offset(point,s*.91,0,v),q,p,rgb(c,.164*f),rgb(c,.83*f))
  b.face(p,q,offset(point,.07*top,top,a),null,rgb(c,.922*f),rgb('#96fff8',1.37))
 }
}

function petal(b:Brush,origin:Pt,w:number,h:number,width:number,a:number,base:string,tip:string,dy=0){
 const color=rgb(base),glow=rgb(tip)
 const detail=6
 const pt=(k:number,s:number)=>{
  const f=k/detail,d=f*w
  const edge=Math.pow(Math.max(0,sin(f*PI)),.626)*width*s
  const mid=offset(origin,d,h*f+.066*Math.abs(s)*sin(PI*f)+dy*sin(PI*f),a)
  return offset(mid,edge,0,a+PI/2)
 }
 for(let k=1;k<=detail;k++){
  const v0=(k-1)/detail,v1=k/detail
  const head=color.clone().lerp(glow,v0*v0)
  const end=color.clone().lerp(glow,v1*v1)
  for(const s of [-1,1]){
   const side=s<0?.931:1.091
   b.face(pt(k-1,0),pt(k-1,s),pt(k,s),pt(k,0),rgb(head,side),rgb(end,side),undefined,[0,v0,1,v1])
  }
 }
}

function flower(b:Brush,index:number){
 const colors=[['#156498','#a4fff1'],['#963758','#ffbf51'],['#633297','#ffa7f0']]
 const [base,end]=colors[index]
 for(let i=0;i<10;i++)petal(b,P(),.884,.357,.206,(i+.3)*TAU/10,base,end,-.076)
 for(let i=0;i<7;i++)petal(b,P(0,.028,0),.596,.537,.183,i*TAU/7,base,end,.062)
 for(let i=0;i<6;i++)petal(b,P(0,.09,0),.323,.447,.127,(i+.56)*TAU/6,end,'#fff6a8')
 for(let i=0;i<10;i++){
  const tip=P(.175*sin(i*2.4),.484+.064*sin(i*3.17),.173*cos(i*2.4))
  b.bar('#f9d8ab',P(0,.12,0),tip,.016,.016,5)
  b.rock('#ffe495',tip.x,tip.y,tip.z,.031,.071,.031)
 }
 b.rock(rgb('#ffebae',1.88),0,.266,0,.209,.291,.209,undefined,1)
}

export class Flooded{
 readonly scene=new T.Scene()
 private t={value:0}
 private opening:{value:number}[]=[]
 private seed={value:P()}
 private uniforms
 private petals:T.Mesh[]=[]
 private shoot:T.Mesh
 private growth={value:0}
 private destination={value:P()}
 private glint={value:0}
 private origin={value:P()}
 constructor(art:CavernPaint){
  this.scene.background=new T.Color('#063451')
  this.uniforms={t:this.t,water:art.uniforms.fiber,swimmer:this.seed}
  const r=random(7615),u=r.range
  const cliff=new Brush(),branches=new Brush(),reeds=new Brush(),jewels=new Brush()
  const stone=()=>{
   const x=u(-11,11),z=u(-26,6),h=floor(x,z),w=u(.046,.327)
   cliff.rock(r.pick(rock),x,h-.032,z,w,w*.606,w*u(.86,1.326),[.32,x,-.13],-1)
  }
  const px=(x:number,z:number)=>P(x,floor(x,z),z)
  for(let x=-16;x<16;x++)for(let z=-30;z<11;z++){
   cliff.face(px(x,z),px(x,z+1),px(x+1,z+1),px(x+1,z),r.pick(['#6d6e85','#677788','#57748a','#4d7690']))
  }
  for(let i=0;i<(art.simple?421:733);i++)stone()
  // Great columns braid together into archways at the roof of the nursery.
  for(const [i,[x,z,w]] of pillars.entries()){
   const base=P(x,-1,z)
   const trunk=Array.from({length:14},(_,j)=>offset(base,w*(.083+.092*cos(j*.486)),.813*j,i*.729+j*.592))
   const radius=trunk.map((_,j)=>w*(.823+.106*sin(j*1.413+i)+.44*Math.exp(-j)))
   branches.limb('#483850',trunk,radius,15,.09,.083,.11)
   for(let j=0;j<9;j++){
    const a=j*TAU/9
    const twist=trunk.map((p,k)=>offset(p,radius[k]*.948,0,a+.119*k+.188*cos(k*.617)))
    const tint=j%3?'#6a5268':'#535379'
    branches.limb(tint,twist,radius.map(v=>.133*v),5,.094,.07,.097)
    const fork=trunk[2].clone()
    const feet=[fork,offset(base,w*.97,1.188,a),offset(base,w*1.449,.97,a+.198),offset(base,w*2.21,.492,a+.32)]
    branches.limb(tint,feet,[.336*w,.25*w,.152*w,.047*w])
    const l=twist[5+j%3]
    seed(l,u(.254,.816),.132,r.pick(gem),jewels)
   }
   if(i%2===0){
    const [tx,tz]=pillars[i+1]
    const arc=Array.from({length:16},(_,j)=>{
     const s=j/15
     return P(mix(x,tx,s),5.881+1.953*Math.pow(Math.max(.00001,sin(s*PI)),.601),mix(z,tz,s)+.827*sin(s*PI))
    })
    branches.limb('#523d59',arc,arc.map((_,k)=>.492+.086*sin(1.261*k)),11)
    for(let k=4;k<12;k++){
     const start=arc[k]
     const at=offset(start,.12,-u(.531,1.09),k)
     reeds.limb('#3e9589',[start,at],[.059,.012],5)
     jewels.rock('#87fdd3',at.x,at.y,at.z,.036,.082,.036)
    }
   }
  }
  for(let i=0;i<118;i++){
   const side=i%4
   const x=side<2?u(-14.631,14.631):(side===2?-1:1)*u(13.612,16.657)
   const z=side===0?u(-30.61,-28.383):side===1?u(9.45,11.533):u(-27.427,9.563)
   cliff.rock(r.pick(rock),x,u(1.491,4.643),z,u(1.84,3.751),u(5.442,8.431),u(1.672,3.643),[.113,i,.173],-1)
   const bank=P(.837*x,-.69,.852*(z+9)-9)
   for(let j=0;j<5;j++)seed(offset(bank,u(.16,1.247),0,j),u(.871,4.811),u(.169,.476),r.pick(gem),jewels)
  }
  // Kelp with forked leaves, and little groups of crystal buds.
  for(let i=0;i<(art.simple?425:791);i++){
   const x=u(-10.628,10.711),z=u(-24.662,6.842),root=px(x,z)
   root.y-=.163
   const length=u(.293,.847),a=u(0,TAU)
   for(let j=0;j<7;j++){
    const angle=a+j*2.39996
    const mid=offset(root,length*.259,.694*length,angle)
    const end=offset(root,length*u(.277,.983),u(.62,1.29)*length,angle+.22)
    const c=r.pick(reed),w=u(.029,.092)
    const left=offset(mid,w,0,angle-1.571),right=offset(mid,w,0,angle+1.571)
    reeds.face(root,left,end,right,'#185978',c,undefined,[0,0,1,1])
   }
   if(i%4===0){
    for(let j=0;j<4;j++)seed(offset(root,u(.092,.193),0,j),u(.163,.763),u(.036,.088),r.pick(gem),jewels)
   }
  }
  for(const [i,p] of lilies.entries()){
   const foot=p.clone().add(P(.041,-p.y-.72,0)),base=p.clone().add(P(0,-.547,0))
   const stem=[foot,foot.clone().lerp(base,.361).add(P(-.349,0,-.086)),foot.clone().lerp(base,.739).add(P(-.176,0,.126)),base]
   cliff.limb('#3b7d81',stem,[.176,.119,.109,.147],8)
   for(let j=0;j<8;j++){
    const a=j*2.399
    petal(reeds,stem[1+j%3],u(.5,1.13),u(.15,.467),.156,a,'#195584','#76ceb6',.184)
   }
   for(let j=0;j<7;j++)seed(offset(foot,.64,0,j),u(.759,1.21),.117,gem[2*i+j%2],jewels)
   const fl=new Brush(),heat={value:.13}
   this.opening.push(heat)
   flower(fl,i)
   const mesh=fl.end(this.material('LILY',heat),this.scene,'Crystal lily '+(i+1),false)!
   mesh.position.copy(base)
   this.petals.push(mesh)
  }
  // A constant-depth shell closes the seams behind the distant crystals.
  for(let i=0;i<64;i++){
   const p=(j:number,y:number)=>offset(P(0,0,-9),31.6,y,j*TAU/64)
   cliff.face(p(i,-6),p(i+1,-6),p(i+1,9),p(i,9),'#284d65')
  }
  this.nest(cliff,reeds,jewels)
  const shoot=new Brush()
  flower(shoot,0)
  this.shoot=shoot.end(this.material('LILY',this.growth),this.scene,'A new lily',false)!
  this.shoot.position.copy(nursery).add(P(-.081,-1.061,-.047))
  this.shoot.visible=false
  cliff.end(this.material('BED'),this.scene,'A bed of blue shale',false)
  branches.end(this.material('WALL'),this.scene,'Under the roots',false)
  reeds.end(this.material('LEAF'),this.scene,'Waterweed',false)
  jewels.end(this.material('PRISM'),this.scene,'The crystal garden',false)
  const roof=new T.Mesh(new T.PlaneGeometry(75,72,37,36),this.material('ROOF'))
  roof.position.set(0,7.27,-9.4);roof.rotation.x=PI*.5
  roof.name='Daylight on the water'
  for(const child of this.scene.children){
   if(child instanceof T.Mesh)pack(child.geometry)
  }
  this.scene.add(roof)
  this.shafts(art.simple)
  this.life(art.simple)
 }
 private material(name:string,heat={value:0}){
  return new T.ShaderMaterial({name:'Flooded · '+name,uniforms:{...this.uniforms,heat},
   defines:{[name]:1},side:T.DoubleSide,vertexShader:vertex,fragmentShader:dye})
 }
 private nest(stone:Brush,weed:Brush,crystal:Brush){
  const r=random(71731),u=r.range
  for(const center of [nursery,lost]){
   const hole=center===lost
   const origin=center.clone()
   const base=origin.clone()
   base.y=-.33
   for(let j=0;j<19;j++){
    const a=j*TAU/19
    const h=.292+.142*sin(j*3.74)
    const p=offset(base,hole?1.392:1.967,.095,a)
    stone.rock(r.pick(rock),p.x,p.y,p.z,.53,.59+h,.594,[.32,j,.078],-1)
    const end=offset(p,.309,.32,a)
    for(let k=0;k<4;k++){
     const plant=offset(end,.218,.047,a+1.648*k)
     seed(plant,u(.39,1.083),.116,r.pick(hole?['#ad79ed','#e082b4']:['#c27794','#efd47e']),crystal)
    }
    if(hole&&cos(a)>.166)continue
    for(let k=0;k<4;k++){
     const stem=offset(p,.281,.016,2.423*k)
     petal(weed,stem,u(.227,.642),u(.819,1.519),.193,a,'#216f83',hole?'#7680b6':'#62caa1',.264)
    }
   }
   if(hole){
    // A small open pocket, with a root curving protectively overhead.
    for(let l=0;l<3;l++){
     const branch=Array.from({length:19},(_,j)=>{
      const a=PI*j/18
      return base.clone().add(P((1.596-.198*l)*cos(a),3.749*sin(a),-.819-.414*l+.206*cos(2*a)))
     })
     stone.limb(['#624977','#725077','#665077'][l],branch,branch.map((_,i)=>.29+.094*sin(i*2.828)),10)
     for(let k=2;k<17;k+=2){
      const at=branch[k]
      crystal.rock('#c485e5',at.x,at.y+.064,at.z+.314,.074,.149,.061)
     }
    }
   }else{
    for(let j=0;j<17;j++)petal(weed,base.clone().add(P(0,.31,0)),1.713,.41+.297*sin(j),.379,j*TAU/17,'#72385d','#f58e6d',.159)
    for(let j=0;j<21;j++){
     const p=offset(base,u(.26,.915),u(.629,.775),j*2.399)
     crystal.rock(rgb('#ffb382',u(.432,1.23)),p.x,p.y,p.z,.16,.209,.166,undefined,1)
     crystal.rock('#ffefae',p.x-.056,p.y+.147,p.z+.081,.036)
    }
   }
  }
 }
 private shafts(simple:boolean){
  const b=new Brush(),r=random(4964),u=r.range
  for(let i=0;i<(simple?13:24);i++){
   const x=u(-11,10),z=u(-22,3),w=u(.361,1.476)
   const q=P(x,-.64,z),p=P(x+1.669,7.394,z-1.474)
   b.face(offset(q,1.73*w,0,-.857),offset(q,1.73*w,0,PI-.857),offset(p,w,0,PI-.857),offset(p,w,0,-.857),'#ffffff')
  }
  const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:this.uniforms,
   vertexShader:`varying vec2 v;varying float d;
   void main(){
    vec4 p=viewMatrix*vec4(position,1.);
    d=length(p.xyz);v=uv;
    gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:`varying vec2 v;varying float d;uniform float t;
    void main(){
     float x=v.x+.036*sin(7.28*v.x+1.08*t+1.21*v.y);
     float f=pow(max(4.*x*(1.-x),0.),1.88)*(.66+.35*cos(x*16.+t*.572));
     float opacity=smoothstep(.0,.81,v.y)*smoothstep(.74,4.143,d)*(1.-smoothstep(11.,31.,d));
     gl_FragColor=vec4(.113,.529,.637,f*opacity*.209);
    }`
  })
  const rays=b.end(mat,this.scene,'Light filtering through the lake',false)!
  rays.renderOrder=3
 }
 private life(simple:boolean){
  const seed=random(7151),u=seed.range,g=new T.BufferGeometry()
  const pos:number[]=[],traits:number[]=[]
  for(let i=0;i<(simple?629:1261);i++){
   const type=i<31?2:i%7===1?1:0
   pos.push(u(-10,10),u(0,7.27),u(-24,5))
   traits.push(u(.112,1.73),type,type===2?i/31:u(0,TAU))
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('trait',new T.Float32BufferAttribute(traits,3))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{...this.uniforms,dest:this.destination,start:this.origin,shine:this.glint},
   vertexShader:`uniform float t,shine;uniform vec3 dest,start;attribute vec3 trait;
    varying float alpha,kind;varying vec3 tint;
    void main(){
     kind=trait.y;
     float age=trait.z+t;
     vec3 p=position;
     p.y=mod(p.y+t*(.09+.33*kind)*trait.x,7.28);
     p.xz+=vec2(cos(age),sin(age*.79))*vec2(.201,.173);
     float size=trait.x*(14.+28.*kind);
     tint=vec3(.559,.948,1.);
     alpha=.421+.23*cos(age*1.772);
     if(kind>1.5){
      float u=fract(trait.z+age*.087);
      p=mix(start,dest,u);
      float w=mix(.073,.391,smoothstep(.3,1.,u));
      p+=vec3(w*cos(37.11*u+age*1.12),.427*sin(3.14*u)+w*sin(33.39*u+age),.3*w*cos(37.11*u));
      size=46.+31.*u+12.*cos(age*5.2);
      tint=vec3(1.38,.778,.216);
      alpha=(.19+.69*u+.13*sin(age*3.69+u*17.))*shine;
     }
     vec4 eye=viewMatrix*vec4(p,1.);
     float d=length(eye.xyz);
     alpha*=smoothstep(.63,1.42,d)*(1.-smoothstep(8.,20.,d));
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(size/max(.68,d),1.3,33.);
    }`,
   fragmentShader:`varying float alpha,kind;varying vec3 tint;
    void main(){
     vec2 uv=gl_PointCoord-.5;
     float r=dot(uv,uv);
     float a=exp(-r*17.)*.451+exp(-r*136.)*2.17;
     if(kind>.5&&kind<1.5){
      a=.861*exp(-abs(r-.117)*67.)+.285*exp(-r*19.)+.541*exp(-82.*dot(uv+.164,uv+.164));
     }
     gl_FragColor=vec4(tint,a*alpha);
    }`
  })
  const foam=new T.Points(g,mat)
  foam.frustumCulled=false;foam.renderOrder=5;foam.name='Rising bubbles and lily pollen'
  this.scene.add(foam)
 }
 update(t:number,pos:Pt,target:Pt|undefined,hot:number,dt:number,home:boolean){
  this.t.value=t
  if(home){
   this.shoot.visible=true
   this.growth.value=Math.min(1,this.growth.value+(dt>=1?1:.62*dt))
   this.shoot.scale.setScalar(.771*this.growth.value)
  }
  this.seed.value.copy(pos)
  this.origin.value.copy(pos)
  this.glint.value=target?1:0
  if(target)this.destination.value.copy(target)
  this.opening.forEach((lamp,i)=>{
   const draw=hot===i
   const f=hot>i?1:draw?.384+.073*sin(t*3.3):.13
   lamp.value+=clamp(f-lamp.value,-dt*1.411,dt*1.411)
   this.petals[i].rotation.y=t*.113+i
  })
 }
 dispose(){
  const materials=new Set<T.Material>()
  const geometry=new Set<T.BufferGeometry>()
  this.scene.traverse(p=>{
   if(p instanceof T.Mesh||p instanceof T.Points){
    geometry.add(p.geometry)
    for(const material of [p.material].flat())materials.add(material)
   }
  })
  geometry.forEach(g=>g.dispose())
  materials.forEach(m=>m.dispose())
  this.scene.clear()
 }
}

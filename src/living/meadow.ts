import * as T from 'three'
import {TAU,clamp,distance,height,random,smooth,type Pair} from '../geo'
import {P,Brush,rgb} from '../world/mesh'
import type {Valley} from '../world/valley'
import type {Living} from './village'
import {btn} from '../ui/destinations'

const {sin,cos,PI}=Math
const centres=[[-11.056,10.73,.971],[-11.211,11.907,1.55],[-10.147,12.142,1.054]]
const stars=centres.map(([x,z,h])=>P(x,height(x,z)+h,z))
const names=['Wind lily','River lily','Moon lily']
const colours=['#7adad9','#ebb9ff','#ffcf81']
const notes=[0,2,4]
const here=(x:number,z:number)=>distance(x,z,-9.13,10.28)

function leaf(b:Brush,x:number,y:number,z:number,a:number,r:number,lift:number,c:string){
 const base=P(x,y,z),v=P(cos(a),0,sin(a)),tip=base.clone().addScaledVector(v,r)
 tip.y+=lift
 const edge=P(sin(a),0,-cos(a))
 const back=base.clone().lerp(tip,.48)
 back.y+=.063
 const ridge=back.clone().add(P(0,.036,0))
 for(const k of [-1,1]){
  const edgeP=back.clone().addScaledVector(edge,k*r*.18)
  b.face(base,edgeP,tip,ridge,c,rgb(c,1.42))
 }
}
function clearing(w:Valley,parent:T.Group){
 const {range:r,pick}=random(37530)
 const b=new Brush()
 // Moss, fallen bark and groups of parasol mushrooms around a low ring
 // of white stones. Leave the centre open for a visitor and the cat.
 for(let i=0;i<101;i++){
  const a=(i/100)*4.76+.164
  const x=-9.28+sin(a)*r(2.7,3.91),z=10.55+cos(a)*r(2.28,3.42)
  if(z<9.7&&x>-8.21)continue
  const y=height(x,z)
  const sz=r(.084,.31),c=pick(['#568276','#929c80','#7a8183','#608479'])
  b.rock(c,x,y-.01,z,sz,sz*.56,sz*r(.54,.95),[.04,a,.23])
  if(i%3)continue
  for(let j=0;j<6;j++)leaf(b,x,y+.067,z,j*1.013+a,r(.19,.52),r(.1,.36),pick(['#478975','#617d49','#71a463']))
  for(let j=0;j<3;j++){
   const u=x+r(-.35,.35),v=z+r(-.43,.43),h=r(.123,.286),base=height(u,v)
   b.pole('#ffe6ba',u,base+h*.5,v,.021,h,6)
   b.rock(j===1?'#e8ac5d':'#c56845',u,base+h,v,h*.46,.053,h*.43,[0,a,.126],-1)
   for(let d=0;d<3;d++)b.rock('#fff1bd',u+.041*cos(d*2),base+h+.049,v+.041*sin(2*d),.011,.009,.012)
  }
 }
 for(const [i,c] of stars.entries()){
  const {x,y,z}=c,v=height(x,z)
  const a=P(x,v+.015,z),mid=P(x+.144*sin(i*2),y-.38,z-.119)
  b.rock('#89a8a6',x,v-.064,z,.487,.244,.386,[.1,i,.26],-1)
  b.rock('#659364',x,v+.062,z,.423,.124,.353,[.1,i,.27],-1)
  b.limb('#77ac68',[a,mid,c],[.048,.029,.018],7)
  for(let j=0;j<11;j++){
   const q=a.clone().lerp(mid,r(.13,.84))
   leaf(b,q.x,q.y,q.z,.734*j+i,r(.22,.51),r(.14,.56),pick(['#69a249','#467969','#8fb579','#3c9a78']))
  }
  b.rock('#edbe6b',x,y+.031,z,.086,.071,.085,undefined,1)
  for(let j=0;j<8;j++){
   const a=j*PI/4,v=P(x+.093*cos(a),y+r(.112,.176),z+.093*sin(a))
   b.bar('#f8bc5b',c,v,.0055)
   b.rock('#ffffaa',v.x,v.y,v.z,.018,.026,.018)
  }
 }
 b.end(w.art.ink('PLAIN'),parent,'Parasol mushrooms, moss and flower stems',false)
}
// Each petal rotates about its own hinge below the anthers. The two
// overlapping rows settle at different angles. One draw for all 48.
function corollas(parent:T.Group){
 const b=new Brush()
 const point=(u:number,v:number)=>{
  const width=Math.pow(Math.max(0,sin(u*PI)),.763)
  return P(v*.107*width,.415*u,.058*width+.023*u-.031*width*v*v)
 }
 for(let j=0;j<6;j++)for(let i=-2;i<2;i++){
  const u=j/6,v=(j+1)/6,a=i*.5,d=a+.5
  // At the stem both edges meet at one point. Use the surface tangent
  // for the normal so the first triangle cannot seed NaNs into bloom.
  const normal=P((a+d)*.24,-.07-.41*cos((u+v)*PI*.5),1).normalize()
  b.face(point(u,a),point(u,d),point(v,d),point(v,a),'#fff','#fff',normal,[u,a,v,d])
 }
 const mat=new T.ShaderMaterial({
  name:'Luminous veins',side:T.DoubleSide,
  vertexShader:`
   varying vec3 pigment;
   varying vec2 v;
   void main(){
    vec3 light=normalize(mat3(instanceMatrix)*normal);
    pigment=instanceColor*(.64+.42*abs(light.y));
    v=uv;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 pigment; varying vec2 v;
   void main(){
    float ribs=.18*pow(abs(cos(v.y*8.1)),7.);
    vec3 interior=mix(vec3(1.16,.49,.068),pigment,smoothstep(0.,.46,v.x));
    gl_FragColor=vec4(interior*(.77+ribs)+vec3(.021,.058,.078)*v.x*v.x,1.);
   }`
 })
 const sample=b.end(mat,new T.Group(),'Sample petal',false)!
 const petals=new T.InstancedMesh(sample.geometry,mat,48)
 petals.name='Wind, river and moon lilies'
 petals.instanceMatrix.setUsage(T.DynamicDrawUsage)
 petals.frustumCulled=false
 parent.add(petals)
 const a=new T.Object3D(),color=new T.Color()
 return (amount:number[],night:number,clock:number)=>{
  for(let i=0;i<48;i++){
   const n=i>>4,c=stars[n],f=amount[n],inner=i%16>=8
   const angle=i*PI/4+(inner?.344:0)
   const tilt=.204+night*.185+f*(inner?.36:.897)+.077*sin(i*2.4+clock*.57)
   a.position.set(c.x+.026*sin(angle),c.y+(inner?.022:0),c.z+.026*cos(angle))
   a.rotation.set(tilt,angle,0,'YXZ')
   a.scale.setScalar(inner?.79:1)
   a.updateMatrix()
   petals.setMatrixAt(i,a.matrix)
   color.set(colours[n]).multiplyScalar((.54+.108*night+.328*f)*(inner?1.15:.843))
   petals.setColorAt(i,color)
  }
  petals.instanceMatrix.needsUpdate=petals.instanceColor!.needsUpdate=true
 }
}
function flyers(parent:T.Group){
 const rng=random(5645),attr=new Float32Array(3*186)
 for(let i=0;i<attr.length;i++)attr[i]=rng.next()
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(attr,3))
 const u={t:{value:0},focus:{value:new T.Vector3()},stars:{value:stars},glow:{value:0},density:{value:1}}
 const mat=new T.ShaderMaterial({
  name:'Fireflies above the lilies',uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float t,glow,density;
   uniform vec3 stars[3],focus;
   varying float tint,lit;
   void main(){
    int i=gl_VertexID%3;
    vec3 heart=stars[i];
    float seed=position.x*54.98;
    float age=t*(.32+position.y*.68)+seed;
    float f=smoothstep(position.z*.42,.56+position.z*.4,focus[i]);
    float turn=age+t*.45+3.7*f;
    float band=1.41+2.32*position.y;
    float radius=mix(band,.12+position.z*.49,f);
    vec3 from=mix(vec3(-9.4,1.5,10.4),heart,.36+.64*f);
    from.x+=cos(turn)*radius;
    from.z+=sin(turn)*radius;
    from.y+=mix(position.z*1.75+.36*cos(age*1.7),.34+.41*position.y+.224*cos(turn),f);
    vec4 p=modelViewMatrix*vec4(from,1.);
    float d=-p.z;
    tint=position.z;
    lit=glow*(.18+.82*pow(.5+.5*sin(age*3.4),2.))*smoothstep(.25,1.,d);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(density*(47.+31.*position.z)/max(.4,d),4.,36.);
   }`,
  fragmentShader:`
   varying float tint,lit;
   void main(){
    float d=distance(gl_PointCoord,vec2(.5));
    vec3 light=mix(vec3(.54,1.,.43),vec3(1.,.53,.117),tint);
    float fire=exp(-d*d*26.)*.42+2.42*exp(-d*d*488.);
    gl_FragColor=vec4(light,fire*lit);
   }`
 })
 const cloud=new T.Points(g,mat)
 cloud.name='Firefly meadow'
 cloud.frustumCulled=false;cloud.renderOrder=8
 parent.add(cloud)
 return (amount:number[],night:number,t:number,level:string)=>{
  cloud.visible=night>.03
  u.glow.value=night;u.t.value=t;u.focus.value.fromArray(amount)
  u.density.value=clamp(innerHeight/820,.8,1.4)
  g.setDrawRange(0,level==='low'?78:level==='balanced'?132:186)
 }
}
function trail(w:Valley,parent:T.Group){
 const b=new Brush()
 const stops:Pair[]=[[-.64,5.74],[-1.73,6.28],[-2.55,6.81],[-3.45,7.27],[-4.92,7.73],[-5.79,8.34],[-6.73,8.98],[-7.66,9.63]]
 for(const [i,[x,z]] of stops.entries()){
  const y=height(x,z)+.094
  const angle=.42*sin(i*4)+.7
  const a=P(x,y,z),end=P(x-.246,y+.039,z+.165)
  const edge=a.clone().lerp(end,.5)
  for(const k of [-1,1]){
   const q=edge.clone().add(P(.059*k,.018*angle,.073*k))
   b.face(a,q,end,null,i%2?'#e49436':'#fada77','#ffdb88')
  }
  b.bar('#fff3a9',a,end,.009)
 }
 return b.end(w.art.ink('TOKEN'),parent,'A trail of brass leaves',false)!
}

export class Meadow {
 private group=new T.Group()
 private awake=[0,0,0]
 private open=[0,0,0]
 private petals?:ReturnType<typeof corollas>
 private dust?:ReturnType<typeof flyers>
 private tracks?:T.Mesh
 private lamp?:ReturnType<Valley['art']['lamp']>
 private get t(){return this.host.t}
 get near(){
  const t=this.t,[x,,z]=t.current.eye
  return !t.room&&!t.rest&&!t.boat&&t.mode==='walk'&&here(x,z)<3.61
 }
 get count(){return this.awake[0]+this.awake[1]+this.awake[2]}
 constructor(private host:Living){
  for(const [i,v] of stars.entries()){
   host.prop({id:'meadow-'+i,floor:'outside',label:names[i],
    center:[v.x,v.y+.107,v.z],size:[.83,.91,.832],pin:[v.x,v.y+.548,v.z],
    reach:5.16,enabled:()=>this.near,act:()=>this.touch(i)})
  }
 }
 private build(){
  const w=this.host.world
  this.group.name='Firefly meadow';w.scene.add(this.group)
  clearing(w,this.group)
  this.petals=corollas(this.group)
  this.dust=flyers(this.group)
  this.lamp=w.art.lamp([-10.47,2.26,11.23],0)
  this.tracks=trail(w,this.group)
 }
 private touch(i:number){
  const h=this.host
  if(!h.night){h.time('evening');return}
  if(!h.pocket.light){h.act('carry-light');return}
  if(this.count===3)this.awake.fill(0)
  this.awake[i]=1
  h.io.cue('chime',notes[i])
  if(this.count===3)h.collect('moon-leaf','Moon glass','Three lilies form a leaf of green glass. Slip it into your lantern to change the light.')
  h.redraw()
 }
 panel():[string,string,string?]{
  const h=this.host,lamp=h.pocket.light
  if(!h.night)return ['Lily meadow',btn('meadow-0','Wait for nightfall')]
  if(!lamp)return ['Firefly meadow',btn('carry-light','Light the lantern')]
  const next=this.awake.indexOf(0)
  return ['Firefly meadow',btn('meadow-'+Math.max(0,next),next===-1?'Ring again':'Ring the '+names[next].toLowerCase())+(next===-1?btn('inspect-glass','Moon glass'):''),
     next===-1?'':this.count===0?'Touch the three lilies.':'']
 }
 tick(dt:number){
  const {t,host:h}=this,w=h.world
  const [x,,z]=t.current.eye,d=here(x,z)
  const show=d<(h.pocket.light?14:10.4)&&!t.room&&!t.boat&&!t.rest
  if(!show&&!this.petals)return
  if(show&&!this.petals)this.build()
  this.group.visible=show
  if(!show){
   this.lamp!.power=0
   if(d>15)this.awake.fill(0)
   return
  }
  const night=smooth(.49,.91,t.light),time=w.time
  if(!h.night)this.awake.fill(0)
  for(let i=0;i<3;i++)this.open[i]=h.still?this.awake[i]:clamp(this.open[i]+(this.awake[i]?1:-1)*dt*1.13)
  this.lamp!.power=night*(.43+.24*this.count)
  this.tracks!.visible=h.pocket.light
  this.petals!(this.open,night,time)
  this.dust!(this.open,night,time,w.level)
 }
}

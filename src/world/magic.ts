import {silkmoth} from './silkmoth'
import {Hearth} from './hearth'
import * as T from 'three'
import {random,plans,toWorld,type Vec,height,stream} from '../geo'
import {P,rgb} from './mesh'
import type {Painter} from './shade'

const {sin,cos}=Math
function sprite(p:Painter, tint:string, alpha:number,add=true){
 const mat=new T.ShaderMaterial({transparent:true,blending:add?T.AdditiveBlending:T.NormalBlending,depthWrite:false,
  uniforms:{tint:{value:rgb(tint)},opacity:{value:alpha}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 tint;uniform float opacity;varying vec2 vUv;
  void main(){float f=length(2.*(vUv-.5));gl_FragColor=vec4(tint,opacity*pow(max(1.-f,0.),2.3));}`})
 const o=new T.Mesh(new T.PlaneGeometry(),mat)
 o.renderOrder=20;o.frustumCulled=false
 return o
}

function specks(p:Painter){
 const {range:u}=random(757)
 const pts=[],data=[]
 // Seeds catch shafts beneath the willows. Fireflies stay close to wet ground.
 for(let i=0;i<655;i++){
  const early=i<238
  const x=early?u(-8,12):u(-30,29),z=early?u(6,24):stream(x)+u(-8.4,8.6)
  pts.push(x,Math.max(.14,height(x,z))+u(.13,early?5.8:2.07),z)
  data.push(u(-10,10),early?0:1,u(.62,1.42))
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(data,3))
 const m=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:p.uniforms,
 vertexShader:`uniform float clock,night;attribute vec3 color;varying float flicker;
 void main(){
  float a=color.x;
  vec3 q=position+vec3(.44*sin(a*7.+clock*.63),.33*cos(clock*(.64+.1*a)+a*6.),.4*sin(clock*.74+a))*color.z;
  vec4 mv=viewMatrix*vec4(q,1.);
  float d=max(1.,-mv.z);
  float glow=.48+.48*cos(a*13.+clock*(1.4+.051*a));
  flicker=glow*glow*mix(.43+night*.13,night,color.y)*(1.-smoothstep(13.,30.,d));
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp((29.+95.*night)*color.z/d,2.,17.);
 }`,
 fragmentShader:`varying float flicker;void main(){
   float d=length(gl_PointCoord-.5)*2.;
   float alpha=.57*pow(max(1.-d,0.),2.)+1.4*(1.-smoothstep(.065,.29,d));
   gl_FragColor=vec4(2.,1.52,.36,alpha*flicker);
 }`})
 const points=new T.Points(geo,m)
 points.name='Pollen and fireflies';points.renderOrder=14;p.scene.add(points)
}
export function vapour(p:Painter,origin:Vec,thin=false){
 const geo=new T.BufferGeometry()
 const {range:u}=random(13617)
 const count=thin?13:29,field=[]
 for(let i=0;i<count;i++)field.push(u(1,12),u(-5,5),i/count)
 geo.setAttribute('position',new T.Float32BufferAttribute(field,3))
 const mat=new T.ShaderMaterial({uniforms:{...p.uniforms,thin:{value:thin?1:0}},
 transparent:true,depthWrite:false,vertexShader:`
 uniform float clock,thin,night;
 varying float strength;
 void main(){
   float t=clock*mix(.18,.45,thin);
   float age=fract(position.z+t);
   vec3 rise=vec3((sin(position.x+3.*age)*.083-age*age*1.19),age*2.9,sin(position.x+7.*age)*.12);
   rise=mix(rise,vec3(.032*sin(age*7.+position.x*.43),age*.55,.015*cos(position.y+age*4.)),thin);
   vec4 view=modelViewMatrix*vec4(rise,1.);
   gl_Position=projectionMatrix*view;
   gl_PointSize=(200.+age*635.)*mix(1.,.14,thin)/max(1.,-view.z);
   strength=.127*sin(3.14159*age)*(1.-.54*night);
 }`,fragmentShader:`
 varying float strength;
 void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.94,.91,.82,(1.-smoothstep(.095,.493,d))*strength);}`})
 const points=new T.Points(geo,mat)
 points.frustumCulled=false;points.renderOrder=17;points.position.set(...origin);points.name=thin?'Tea steam':'Chimney smoke';p.scene.add(points)
 return points
}
export class Magic{
 hearth?:Hearth
 guide
 chimney
 cup
 halos:T.Mesh[]=[]
 constructor(public p:Painter){
  specks(p);this.guide=silkmoth(p,sprite(p,'#ffbd44',.22))
  this.chimney=vapour(p,toWorld('cottage',plans.cottage.anchors!.Smoke))
  this.cup=vapour(p,toWorld('cottage',plans.cottage.inside!.anchors.Steam),true)
  for(const x of [-1.205,1.205])for(const z of [-5,5]){
    const g=sprite(p,'#ff9f42',.52);g.name='Glass halation';g.position.set(x,3.05,z);g.scale.setScalar(2.18)
    this.halos.push(g);p.scene.add(g)
  }
 }
 update(t:number,pos:T.Vector3,room?:HouseKey,still=false){
  const {guide}=this
  const here=room==='cottage'
  if(here)this.hearth??=new Hearth(this.p)
  this.hearth?.update(t,here,still)
  this.cup.visible=here;this.chimney.visible=!here
  guide.step(t,pos,!!room,still)
 }
}
type HouseKey=import('../geo').House

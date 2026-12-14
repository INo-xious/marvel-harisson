import * as T from 'three'
import {random,TAU} from '../geo'
import {P,Brush,pack,rgb} from '../world/mesh'
import {capBrushes} from './mooncaps'
import {pillars,waterline} from './channels'
import type {CavernPaint} from './pigment'

// The flooded roots have a dry side. The last metre of every underwater
// column is inside a tapering stalk, so a jump works anywhere on the lake.
export function* canopy(art:CavernPaint,swimmer:{value:T.Vector3}){
 const upper=new T.Scene()
 upper.name='Above the crystal garden'
 upper.background=new T.Color('#182e50')
 const {cos,sin}=Math,r=random(191),u=r.range
 const {shell,wood,gill,large,small}=capBrushes(true,true)
 const crystal=new Brush(),y=waterline
 const palette=[0,1,4,2,3,0,1,4,3,2]
 for(const [i,[x,z,w]] of pillars.entries()){
  if(i%2===0)yield
  const h=[6.1,5.62,7.252,6.389,7.309,5.11,6.18,6.761,5.963,7.811][i]
  large(x,y-.287,z,h,w*3.35,palette[i],u(-.076,.097),u(-.067,.068))
  // A fluted collar rises from the same footprint as the submerged roots.
  const foot=P(x,y-.38,z)
  const neck=P(x,y+1.036,z)
  wood.limb('#6e5077',[foot,P(x,y+.197,z),neck,P(x,y+2.579,z)],
   [w*1.062,w*.923,w*.696,w*.351],14,.169,.129)
  for(let j=0;j<14;j++){
   const a=TAU*j/14
   const edge=(radius:number,h:number)=>P(x+w*radius*sin(a+.167*h),y+h,z+w*radius*cos(a+.167*h))
   const plume=[edge(1.03,-.21),edge(.95,.027),edge(.77,.513),edge(.476,1.41)]
   wood.limb(j%2?'#735075':'#684872',plume,[.166*w,.198*w,.147*w,.042*w],5)
   if(j%4===1)gill.limb(rgb(['#48d2f1','#ff7d92','#bd8be1'][i%3],.75),[edge(1.118,.01),edge(1.142,.064),edge(.939,.413),edge(.531,1.041)],[.013,.034,.011,.004],4)
  }
 }
 const rock=['#332953','#393360','#473660','#465a81','#384578']
 const gems=['#64c4f0','#7354bc','#3fb6b9','#8a80de','#a564db']
 // A low shelf with pockets of light, then taller basalt, then a roof
 // narrowing to pointed pendants. The shelf overlaps the underwater banks.
 const axis=P(0,y,-9.6)
 const rim=(a:number,k:number,h:number)=>{
  const x=cos(a),z=sin(a),d=k*(1+.052*cos(a*9)+.04*sin(a*6))
  return P(16*x*d,y+h,axis.z+20.681*z*d)
 }
 for(let j=0;j<52;j++){
  if(j%16===0)yield
  const a=TAU*j/52
  const bank=rim(a,1.13,u(.174,1.451))
  wood.rock(r.pick(rock),bank.x,bank.y,bank.z,u(2.12,3.251),u(3.09,4.54),u(2.55,3.71),[u(-.2,.2),a,.211],-1)
  const face=rim(a,1.218,u(5.140,6.64))
  wood.rock(r.pick(rock),face.x,face.y,face.z,u(3.2,4.73),u(7.429,10.812),u(3.81,5.58),[.17,j,.197],-1)
  const tip=rim(a,1.083,u(6.731,10.561))
  const from=rim(a,1.14,15.011)
  wood.limb('#363464',[from,from.clone().lerp(tip,.582),tip],[1.868,.736,.021],6)
  const foot=rim(a,1.022,-1.817)
  for(let k=0;k<6;k++){
   const p=foot.clone().add(P(u(-1.056,1.056),0,u(-1.012,1.012)))
   const h=u(2.1,j%4===1?9.291:5.397),w=u(.213,.709)
   const q=p.clone().add(P(u(-1.146,1.146),h,u(-1.146,1.146)))
   const body=p.clone().lerp(q,.884)
   const tint=r.pick(gems)
   const side=(origin:T.Vector3,l:number)=>origin.clone().add(P(w*cos(l*TAU/5),0,w*sin(l*TAU/5)))
   for(let f=0;f<5;f++){
    const s=side(body,f),t=side(body,f+1),light=.425+.158*sin(f*4.2)
    crystal.face(side(p,f),side(p,f+1),t,s,rgb(tint,.162),rgb(tint,light))
    crystal.face(s,t,q,null,rgb(tint,light*1.416),rgb('#bafffd',1.713))
   }
  }
  if(j%5===2){
   const perch=rim(a,.975,-.412)
   large(perch.x,perch.y,perch.z,u(3.11,8.271),u(1.42,3.29),r.pick(palette),.164,-.12)
  }
  const col=r.pick(palette)
  const sow=rim(a,.947,.016)
  wood.rock('#474671',sow.x,y-.423,sow.z,1.823,.962,1.881,undefined,-1)
  for(let k=0;k<6;k++)small(sow.clone().add(P(u(-.698,.698),.239,u(-.691,.691))),u(.19,1.167),col)
  const end=rim(a,1.68,14)
  const next=rim(TAU*(j+1)/52,1.68,14)
  wood.face(end,next,axis.clone().add(P(0,18,0)),null,'#333662','#3e5278')
 }
 // These draw in a second scene only during a breach. Reuse the shader
 // programs and paper grain but give the garden its own material lifetimes.
 const finish=(b:Brush,source:T.Material,name:string)=>{
  const m=new T.ShaderMaterial({side:T.DoubleSide})
  if(source instanceof T.ShaderMaterial){
   m.name=source.name
   m.uniforms={...source.uniforms,swimmer}
   m.vertexShader=source.vertexShader
   m.fragmentShader=source.fragmentShader
   m.defines={...source.defines,GARDEN:1}
  }
  const o=b.end(m,upper,name,false)!
  pack(o.geometry,source===art.cap)
 }
 yield
 finish(wood,art.shale,'The tide pool banks')
 finish(shell,art.cap,'Dew caps')
 finish(gill,art.light,'Lamellae of the garden')
 finish(crystal,art.prism,'Cliff geodes')
 const count=art.simple?327:723,spots=new Float32Array(count*3)
 for(let i=0;i<count;i++){
  spots[3*i]=u(-14,14);spots[3*i+1]=u(y+.41,y+9);spots[3*i+2]=u(-26,7)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(spots,3))
 const pollen=new T.Points(g,new T.ShaderMaterial({
  uniforms:{seconds:art.uniforms.seconds},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
  vertexShader:`uniform float seconds;varying float opacity;
   void main(){
    float a=position.x*6.9+position.z*4.71+seconds*.872;
    vec3 q=position+vec3(.183*sin(a),.29*cos(.927*a),.261*cos(a));
    vec4 eye=viewMatrix*vec4(q,1.);
    opacity=smoothstep(.56,2.66,-eye.z)*(.47+.421*cos(a*2.114));
    gl_PointSize=clamp(151./max(.28,-eye.z),1.6,24.);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying float opacity;
   void main(){
    vec2 v=gl_PointCoord-.5;
    float r=dot(v,v);
    gl_FragColor=vec4(.296,.857,1.,opacity*(2.6*exp(-192.*r)+.469*exp(-19.*r)));
   }`
 }))
 pollen.name='Spore lights'
 upper.add(pollen)
 return upper
}

import * as T from 'three'
import {random,TAU} from '../geo'

// A thin crown of water rolls outwards, breaks along its crest and
// collapses before the last drops finish their individual ballistic arcs.
// All positions are local to the impact point, never attached to the swimmer.
export class Splash{
 private root=new T.Group()
 private phase={value:0}
 private power={value:1}
 private inner={value:1}
 constructor(scene:T.Scene,light:boolean){
  const {sin,cos}=Math,r=random(4916),u=r.range
  const uniforms={phase:this.phase,power:this.power,inner:this.inner}
  const crest=new T.BufferGeometry()
  const cells=light?74:139
  const arc:number[]=[],index:number[]=[],heights:number[]=[]
  for(let i=0;i<cells;i++){
   const a=TAU*i/cells
   const h=(.52+.13*sin(7*a)+.211*cos(11*a)+u(-.26,.26))*(.38+.65*Math.abs(sin(a)))
   const delay=u(0,.067)+.041*cos(a*4)
   for(let j=0;j<5;j++){
    arc.push(sin(a),j/4,cos(a))
    heights.push(h,delay)
    if(j){
     const k=i*5+j,v=(k+5)%(cells*5)
     index.push(k-1,v-1,v,v,k,k-1)
    }
   }
  }
  crest.setIndex(index)
  crest.setAttribute('position',new T.Float32BufferAttribute(arc,3))
  crest.setAttribute('lift',new T.Float32BufferAttribute(heights,2))
  const rim=new T.Mesh(crest,new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,uniforms,
   vertexShader:`uniform float phase,inner,power;
    attribute vec2 lift;
    varying vec3 edge;
    void main(){
     float age=max(0.,phase-lift.y);
     float t=clamp(age*1.74,0.,1.);
     float q=position.y;
     float swell=max(0.,4.*t*(1.-t));
     float radius=inner+.093+1.61*age+.36*q*swell+.077*lift.x;
     float high=lift.x*power*swell;
     vec3 p=vec3(position.x*radius,.018+q*high,position.z*radius);
     edge=vec3(q,smoothstep(0.,.08,age)*(1.-smoothstep(.66,1.,t)),lift.x);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`varying vec3 edge;
    void main(){
     float foam=smoothstep(.68,1.,edge.x)+.27*edge.z;
     vec3 c=mix(vec3(.028,.312,.453),vec3(.521,1.097,1.173),foam);
     gl_FragColor=vec4(c,edge.y*(.221+.411*foam)*smoothstep(0.,.13,edge.x));
    }`
  }))
  rim.material.forceSinglePass=true
  const cloud=new T.BufferGeometry(),origin:number[]=[],v:number[]=[],timing:number[]=[]
  for(let i=0;i<(light?271:618);i++){
   const a=u(0,TAU),k=i%3===0
   const radius=u(-.174,.215),jet=u(.81,2.86),life=u(.74,1.219)
   const h=(k?u(.962,1.614):u(.292,.981))*(.562+.455*Math.abs(sin(a)))
   origin.push(sin(a),radius,cos(a))
   v.push(jet,h,life)
   timing.push(u(.011,k?.347:.661),u(.31,.976),u(.71,1.328))
  }
  cloud.setAttribute('position',new T.Float32BufferAttribute(origin,3))
  cloud.setAttribute('v',new T.Float32BufferAttribute(v,3))
  cloud.setAttribute('seed',new T.Float32BufferAttribute(timing,3))
  const drops=new T.Points(cloud,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms,
   vertexShader:`uniform float phase,power,inner;
    attribute vec3 v,seed;
    varying vec2 fade;
    void main(){
     float age=max(0.,phase-seed.x);
     float speed=sqrt(power*v.y);
     float time=age*v.z/max(.01,speed);
     float y=max(0.,4.*time*(1.-time))*power*v.y;
     float r=inner+position.y+age*v.x;
     vec4 eye=modelViewMatrix*vec4(position.x*r,y+.035,position.z*r,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(73.*seed.y/max(.3,-eye.z),1.,13.);
     fade=vec2(smoothstep(.004,.095,age)*(1.-smoothstep(.81,1.,time)),seed.z);
    }`,
   fragmentShader:`varying vec2 fade;
    void main(){
     vec2 d=(gl_PointCoord-.5)*vec2(1.263,.956);
     float r=length(d);
     vec3 c=mix(vec3(.164,.671,.93),vec3(.94,1.42,1.71),1.-smoothstep(.073,.317,length(d+vec2(.081,.117))));
     gl_FragColor=vec4(c*fade.y,fade.x*(1.-smoothstep(.228,.49,r)));
    }`
  }))
  rim.frustumCulled=drops.frustumCulled=false
  rim.renderOrder=7;drops.renderOrder=8
  this.root.name='Splash and falling spray'
  this.root.add(rim,drops)
  this.root.visible=false
  scene.add(this.root)
 }
 hide(){this.root.visible=false}
 show(age:number,x:number,y:number,z:number,radius:number,height:number,size=1,yaw=0){
  this.root.visible=age>=0&&age<2.65
  if(!this.root.visible)return
  this.phase.value=age/Math.sqrt(size)
  this.power.value=height
  this.inner.value=radius
  this.root.scale.setScalar(size)
  this.root.rotation.y=yaw
  this.root.position.set(x,y,z)
 }
}

import * as T from 'three'
import {random,TAU} from '../geo'
import {P} from '../world/mesh'
import {bath} from './path'
import type {CavernPaint} from './pigment'

const {sin,cos}=Math
// A few of the warm lights lift out of the steam and fly in the same
// direction as the crest before the camera looks across the lake.
export function risingLights(art:CavernPaint){
 const g=new T.BufferGeometry(),r=random(4071),u=r.range
 const points:number[]=[],phases:number[]=[]
 for(let i=0;i<57;i++){
  const a=i*2.391,d=u(.029,.681)
  points.push(bath.x+.224+d*sin(a),bath.y-.041,bath.z-.191+d*cos(a))
  phases.push(u(-.09,1.096),u(.44,1.381),a)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(phases,3))
 const clock={value:0}
 const light=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock},
  vertexShader:`attribute vec3 seed;uniform float clock;
    varying float warmth,energy;
    void main(){
     float age=max(clock-seed.x,0.);
     float t=smoothstep(0.,3.17,age);
     vec3 p=position+vec3(6.85*t*t+.125*sin(seed.z+age*4.72),seed.y*sin(t*2.39)*1.26,-.181*t+.121*cos(seed.z+age*3.6));
     vec4 eye=viewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(73./max(1.,length(eye.xyz)),2.,49.);
     warmth=.5+.5*sin(seed.z);
     energy=smoothstep(.1,.52,age)*(.78+.29*cos(seed.z+age*7.))*(1.-smoothstep(.82,1.,t));
    }`,
  fragmentShader:`varying float warmth,energy;void main(){
    vec2 uv=gl_PointCoord-.5;
    float q=dot(uv,uv);
    vec3 c=mix(vec3(.21,.93,1.),vec3(1.3,.69,.25),warmth);
    gl_FragColor=vec4(c,energy*(.353*exp(-q*16.)+1.71*exp(-q*186.)));
   }`
 })
 const lights=new T.Points(g,light)
 lights.visible=false
 lights.frustumCulled=false
 lights.name='A current in the steam'
 lights.renderOrder=6
 art.scene.add(lights)
 return (age:number)=>{
  clock.value=age
  lights.visible=age>0&&age<4.31
 }
}

// Droplets leave the moving gill tips and the crescent around the snout.
// A second low spray lands in the wake. One draw for all three arcs.
export function pearls(art:CavernPaint){
 const r=random(7091),u=r.range
 const positions:number[]=[],seeds:number[]=[],speed:number[]=[]
 for(let i=0;i<(art.simple?308:734);i++){
  const atGill=i%3===0,side=i%2===1?1:-1
  const a=atGill?side*u(.916,1.416):u(-1.487,1.487),w=atGill?u(1.228,1.813):u(.932,1.089)
  const h=atGill?u(.473,1.277):0
  const f=atGill?u(.513,.936):u(.136,.829)
  positions.push(w*sin(a),h,atGill?u(.14,.38):w*cos(a)+.315)
  speed.push(.581*f*sin(a),atGill?-.23:f*1.56,.626*f*cos(a))
  seeds.push((atGill?u(3.161,5.524):u(2.197,4.29))+.37*cos(a),u(.91,1.178),u(9,39))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3))
 g.setAttribute('speed',new T.Float32BufferAttribute(speed,3))
 const age={value:0}
 const mat=new T.ShaderMaterial({
  uniforms:{age},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`attribute vec3 seed,speed;uniform float age;
    varying float opacity;
    void main(){
     float f=max(0.,age-seed.x)*seed.y;
     vec3 p=position+speed*f;
     p.y-=1.64*f*f;
     vec4 q=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*q;
     gl_PointSize=clamp(seed.z/max(.71,length(q.xyz)),1.,10.);
     opacity=.82*smoothstep(.0,.043,f)*smoothstep(-.01,.123,p.y);
    }`,
  fragmentShader:`varying float opacity;
   void main(){
    vec2 q=gl_PointCoord-.5;
    float d=length(q*vec2(1.42,.969));
    gl_FragColor=vec4(.547,.942,1.,opacity*(1.-smoothstep(.084,.49,d)));
   }`
 })
 const drops=new T.Points(g,mat)
 drops.visible=false
 drops.renderOrder=6;drops.name='Water dripping from the gills'
 art.scene.add(drops)
 return (time:number,body:T.Mesh)=>{
  drops.visible=time>2.197&&time<6.81
  if(!drops.visible)return
  age.value=time
  drops.position.set(body.position.x,.036,body.position.z)
  drops.rotation.y=body.rotation.y
  drops.scale.copy(body.scale)
 }
}

export const bloom=P(0,.713,-2)

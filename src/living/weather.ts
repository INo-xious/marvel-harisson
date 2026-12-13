import * as T from 'three'
import type {UpperFloor} from './contracts'
import type {Valley} from '../world/valley'
import {fallPortal,random,plans,places,smooth,clamp} from '../geo'
export type Forecast='auto'|'clear'|'rain'
const key='willow.brook.weather.1'
const forecast=(s:string|null):s is Forecast=>s==='clear'||s==='auto'||s==='rain'
/** One camera-sized periodic volume. Wrapping occurs at the far faces in
 * world coordinates, so moving the viewer doesn't drag a curtain past them.
 * Drop positions advance on the GPU. In cross section the roof is a local
 * rectangle: nothing falls in the room, even through an open casement. */
function shower(w:Valley){
 const {range}=random(126603)
 const count=1900,geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3))
 geo.setIndex([0,1,2,0,2,3])
 const seeds=new Float32Array(count*4)
 for(let i=0;i<seeds.length;i++)seeds[i]=range(0,1)
 geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
 const uniforms={
  clock:w.art.uniforms.clock,night:w.art.uniforms.night,drizzle:w.art.uniforms.drizzle,
  shelter:{value:new T.Vector4()},wall:{value:new T.Vector4()},stride:{value:1}
 }
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
  vertexShader:`
   uniform float clock,drizzle,stride;
   uniform vec4 shelter,wall;
   attribute vec4 seed;
   varying vec2 st;
   varying float strength;
   void main(){
    float t=clock*(5.7+seed.w*3.21);
    vec3 size=vec3(18.,10.,18.);
    vec3 start=seed.xyz*size+vec3(t*.123+.43*sin(clock*.63),-t,.034*t);
    vec3 offset=mod(start-cameraPosition+.5*size,size)-.5*size;
    vec3 p=cameraPosition+offset;
    float d=length(offset);
    float k=seed.w*.68+.32;
    strength=smoothstep(.61,2.69,d)*(1.-smoothstep(7.,9.,d))*k*drizzle;
    vec2 r=p.xz-shelter.xy;
    vec2 xz=vec2(r.x*shelter.z-r.y*shelter.w,r.x*shelter.w+r.y*shelter.z);
    if(xz.x>wall.x&&xz.y>wall.y&&xz.x<wall.z&&xz.y<wall.w)strength=0.;
    vec3 segment=vec3(-.115,1.,-.032)*(.086+.101*k)*position.y;
    vec3 side=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
    p+=segment+side*(position.x*(.0021+.00066*d)*stride);
    st=position.xy;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float strength;
   uniform float night;
   void main(){
    vec3 colour=mix(vec3(.77,.93,1.),vec3(.356,.478,.682),night);
    gl_FragColor=vec4(colour,strength*(1.-abs(st.x))*(1.-st.y*.83)*.48);
    #include <colorspace_fragment>
   }`
 })
 material.forceSinglePass=true
 const rain=new T.Mesh(geo,material)
 rain.name='Fine rain over the valley'
 rain.frustumCulled=false;rain.renderOrder=8
 w.scene.add(rain)
 return rain
}
export class Weather{
 mode:Forecast='auto'
 cover?:UpperFloor['rainCover']
 private elapsed=0
 private rain?:ReturnType<typeof shower>
 private preview=false
 constructor(private w:Valley){
  try{
   const choice=localStorage.getItem(key)
   if(forecast(choice))this.mode=choice
  }catch{/* session only */}
  const view=new URLSearchParams(location.search).get('weather')
  if(forecast(view))this.mode=view
  w.rain=this.mode==='rain'?1:0
 }
 set(mode:string){
  if(!forecast(mode))return
  this.mode=mode
  this.preview=true
  try{localStorage.setItem(key,mode)}catch{/* current visit */}
 }
 frame(dt:number,still:boolean){
  const w=this.w
  // A little over a minute under dry leaves before clouds build. The
  // next front comes from the west after a longer clear interval.
  this.elapsed+=dt
  const t=this.elapsed%407
  const front=smooth(73,128,t)*(1-smooth(166,210,t))+.77*smooth(289,315,t)*(1-smooth(327,356,t))
  const goal=this.mode==='rain'?1:this.mode==='clear'||still?0:front*(.86+.14*Math.sin(.26*t))
  w.rain=this.preview||still?goal:w.rain+clamp(goal-w.rain,-dt*.43,dt*.38)
  this.preview=false
  const u=w.art.uniforms
  u.drizzle.value=w.rain
  u.damp.value=still?w.rain:Math.max(w.rain,u.damp.value-.036*dt)
  if(this.mode==='clear'&&w.rain===0)u.damp.value=0
  if(still||w.rain<.055||this.cover==='all'){
   if(this.rain)this.rain.visible=false
   return
  }
  const rain=this.rain??=shower(w)
  const rainU=rain.material.uniforms
  if(w.room){
   const [x,z,,a]=places[w.room].house
   rainU.shelter.value.set(x,z,Math.cos(a),Math.sin(a))
   const [left,far,right,near]=plans[w.room].footprint
   if(this.cover)rainU.wall.value.fromArray(this.cover)
   else rainU.wall.value.set(left-.27,far-.27,right+.27,near+.24)
  }else{
   // The stone roof shelters the tunnel, leaving the doorway wet.
   const {x,z,angle}=fallPortal
   rainU.shelter.value.set(x,z,Math.cos(angle),Math.sin(angle))
   rainU.wall.value.set(-2.71,-5.21,2.19,-.09)
  }
  rain.visible=true
  rainU.stride.value=innerWidth<651?1.28:1
  const maximum=w.level==='high'?1900:w.level==='low'?630:1190
  rain.geometry.instanceCount=Math.floor(maximum*(.46+.54*w.rain))
 }
 // The rain above the main lens shouldn't follow its reflection underground.
 beforeMirror(){if(this.rain)this.rain.visible=false}
 afterMirror(still:boolean){if(this.rain)this.rain.visible=!still&&this.cover!=='all'&&this.w.rain>=.055}
}

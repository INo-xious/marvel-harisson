import * as T from 'three'
import {places,toWorld,random} from '../geo'
import type {SceneView} from '../play/views'

// Tenth bay of the twelve-sided observatory, measured in the same local
// coordinates as the arch in blender/houses/observatory.py. Trace each
// surface and mote back to the opening as the sun drops across the ridge.
const angle=-Math.PI/3
const radial=places.observatory.house[3]+angle
const windowCentre=toWorld('observatory',[3.86*Math.sin(angle),0,3.86*(Math.cos(angle)-1)])
export function domeUniforms(){
 return {
  ridge:{value:0},bay:{value:new T.Vector3(...windowCentre)},
  outwards:{value:new T.Vector2(Math.sin(radial),Math.cos(radial))},
 }
}
export const archLight=/*glsl*/`
uniform float ridge;
uniform vec3 bay;
uniform vec2 outwards;
vec3 eveningRay(){
 float low=smoothstep(.08,.84,ridge);
 vec2 sun=outwards+vec2(outwards.y,-outwards.x)*mix(.114,.832,low);
 return vec3(sun.x,mix(.64,.027,low),sun.y);
}
float westWindow(vec3 w,vec3 beam){
 vec3 delta=w-bay;
 float deep=-dot(delta.xz,outwards);
 vec3 crossing=delta+deep*beam;
 vec2 p=vec2(dot(crossing.xz,vec2(outwards.y,-outwards.x)),crossing.y);
 float penumbra=.035+.019*abs(deep);
 float cut=max(.982-p.y,length(vec2(p.x,max(0.,p.y-2.738)))-.642);
 float arch=1.-smoothstep(-penumbra,penumbra,cut);
 float gold=smoothstep(.06,.37,ridge)*(1.-smoothstep(.602,.811,ridge));
 return gold*arch*smoothstep(.0,.126,deep);
}
`

// Specks of dust are real points in the beam. One depth-tested draw only
// while the glass is in use and the sun is above the mountains.
export function lensDust(view:SceneView){
 const rand=random(383).next
 const positions:number[]=[]
 for(let i=0;i<272;i++){
  positions.push(...toWorld('observatory',[-3.16+3.08*rand(),.7+2.38*rand(),-6.32+3.114*rand()]))
 }
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 const {clock,ridge,outwards,bay,drizzle}=view.art.uniforms
 const material=view.own(new T.ShaderMaterial({
  uniforms:{clock,ridge,outwards,bay,drizzle},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:/*glsl*/`
   ${archLight}
   uniform float clock,drizzle;
   varying float gain;
   void main(){
    float t=clock*.47+position.x*11.3+position.z*3.53;
    vec3 w=position+vec3(.053*sin(t),.167*sin(.68*t),.08*cos(t));
    vec4 eye=viewMatrix*vec4(w,1.);
    gain=westWindow(w,eveningRay())*(.55+.24*cos(3.32*t))*(1.-.74*drizzle);
    gl_PointSize=clamp(6./max(.1,-eye.z),1.4,5.);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:/*glsl*/`
   varying float gain;
   void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(2.8,1.52,.54,gain*(1.-smoothstep(.06,.5,r)));
   }`
 }))
 const dust=new T.Points(shape,material)
 dust.name='Dust over the meridian'
 view.group.add(dust)
 return ()=>{dust.visible=ridge.value>.06&&ridge.value<.812&&drizzle.value<.95}
}

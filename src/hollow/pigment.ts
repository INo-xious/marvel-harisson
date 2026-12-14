import * as T from 'three'
import {P} from '../world/mesh'
import type {Valley} from '../world/valley'
import {at,start,soak} from './path'

const common=/* glsl */`
 uniform float seconds,ring,mirror;
 uniform vec3 origin;
 uniform sampler2D fiber;
 #ifdef GARDEN
  uniform vec3 swimmer;
 #endif
 varying vec3 pos,tint,facet;
 varying vec2 local;
 float pulse(vec3 p){
  float x=distance(p.xz,origin.xz);
  float v=(x-ring);
  return exp(-.17*v*v);
 }
 vec3 fog(vec3 c){
  float dist=length(pos-cameraPosition);
  float d=dist*.021;
  vec3 deep=mix(vec3(.01,.024,.083),vec3(.036,.081,.167),smoothstep(1.,19.,pos.y));
  vec3 blue=mix(deep,vec3(.018,.031,.069),smoothstep(13.,40.,pos.y));
  return mix(c,blue,(1.-exp(-d*d))*.918);
 }
`
const vertex=common+/* glsl */`
 attribute vec3 color;
 void main(){
  local=uv;
  tint=color;
  pos=(modelMatrix*vec4(position,1.)).xyz;
  facet=dot(normal,normal)<.001?vec3(0.,1.,0.):normalize(mat3(modelMatrix)*normal);
  #ifdef CANOPY
   pos.y+=.058*pulse(pos);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }
`

const colour=common+/* glsl */`
 vec3 lamp(vec3 p,vec3 hue,float power,vec3 n) {
  vec3 ray=p-pos;
  float contribution=.17+.83*max(0.,dot(n,normalize(ray)));
  return hue*(power*contribution/(1.+dot(ray,ray)));
 }
 void main(){
  // Zero means the eye pass. Otherwise keep only the geometry above
  // the selected pool (1.0 for the lake, 2.703 for the warm spring).
  if(mirror>.5&&pos.y<mirror-1.012)discard;
  #ifdef GARDEN
   if(pos.y<7.197)discard;
   // Keep the swimmer in view when surfacing beside a root.
   if(mirror<.5){
    vec3 line=swimmer-cameraPosition;
    vec3 d=pos-cameraPosition;
    float u=dot(d,line)/max(dot(line,line),.0001);
    if(u<.992){
     float gap=.968-.419*max(u,0.);
     float alpha=smoothstep(gap,gap+.384,length(d-u*line))*smoothstep(.293,.92,length(d));
     if(alpha<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
    }
   }
  #endif
  vec3 N=normalize(facet);
  vec3 V=normalize(cameraPosition-pos);
  float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),2.);
  vec2 co=pos.xz*.17+pos.y*vec2(.072,.16);
  vec3 dust=texture2D(fiber,co).xyz-.5;
  float tooth=dot(dust,vec3(.43,.36,.32));
  float glow=pulse(pos);
  vec3 col=tint;
  #ifdef CLIFF
   float face=.5+.5*dot(N,normalize(vec3(-.6,.74,-.26)));
   float moon=1.-smoothstep(2.,25.,length(pos.xz-vec2(2.,-16.)));
   vec3 light=mix(vec3(.178,.156,.34),vec3(.393,.617,.906),face*face);
   light+=vec3(.079,.24,.409)*moon;
   light+=lamp(vec3(-6.7,7.25,-5.4),vec3(.22,1.,.97),30.,N);
   light+=lamp(vec3(9.7,4.7,.7),vec3(1.,.171,.167),27.,N);
   light+=lamp(vec3(-12.6,2.7,6.7),vec3(.451,.411,1.),7.,N);
   light+=lamp(vec3(4.7,6.9,10.7),vec3(.33,.83,1.),9.,N);
   light+=lamp(vec3(-20.6,4.2,-7.2),vec3(1.,.419,.176),38.,N);
   light+=lamp(vec3(-20.419,2.72,-9.463),vec3(1.,.459,.127),3.,N);
   light+=lamp(vec3(-14.4,4.1,-3.05),vec3(.58,.29,1.),9.,N);
   light+=lamp(vec3(-3.36,4.69,8.9),vec3(1.,.344,.184),4.,N);
   col*=light*(.87+.41*tooth);
   col+=vec3(.013,.027,.042)*rim*(.48+face);
   col*=.644+.356*smoothstep(-.25,1.,pos.y);
   col+=.14*glow*col;
  #endif
  #ifdef CANOPY
   float stria=sin(8.*local.y+11.*local.x+2.*dust.y);
   float edge=1.-smoothstep(0.,.184,abs(.754-local.y));
   col*=.75+.21*stria+.18*tooth+.51*rim;
   col+=tint*edge*.73;
   col+=vec3(.016,.021,.043)*rim;
   col*=.88+glow*1.72;
  #endif
  #ifdef PRISM
   float bend=pow(max(0.,dot(reflect(-V,N),normalize(vec3(.47,.81,.26)))),12.);
   float zone=sin(4.*pos.y+1.72*pos.x+.7*dust.g+.22*seconds);
   float grain=texture2D(fiber,vec2(dot(pos.xz,vec2(.64,1.01)),pos.y*.086)).b;
   col*=.96+.267*zone+1.161*grain;
   col+=vec3(.58,.96,1.)*bend*.54+tint*rim*.67;
   col*=.87+glow*2.09;
  #endif
  #ifdef GILL
   float flicker=.5+.5*sin(seconds*1.62+pos.y*.95+pos.x*.38);
   col*=.87+.247*flicker+rim*.21+.081*tooth+1.546*glow;
  #endif
  gl_FragColor=vec4(fog(col),1.);
 }`

export class CavernPaint{
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(63,1,.035,140)
 uniforms
 shale:T.ShaderMaterial
 cap:T.ShaderMaterial
 prism:T.ShaderMaterial
 light:T.ShaderMaterial
 readonly simple:boolean
 constructor(readonly w:Valley){
  this.simple=w.level==='low'||matchMedia('(pointer:coarse)').matches&&w.level!=='high'
  this.scene.background=new T.Color('#182e50')
  this.uniforms={
   glasses:{value:0},seconds:{value:0},mirror:{value:0},fiber:{value:w.art.uniforms.paper.value},
   ring:{value:-42},origin:{value:at(start).p.clone()},hook:{value:P(0,0,-1)},
   threshold:{value:P(0,0,0)},bather:{value:P(soak.x,soak.z,0)},wake:{value:P(0,0,0)},ripple:{value:P(0,0,-1)}
  }
  const make=(part:string)=>new T.ShaderMaterial({
   name:'Mooncap · '+part,uniforms:this.uniforms,defines:{[part]:1},side:T.DoubleSide,
   vertexShader:vertex,fragmentShader:colour
  })
  this.shale=make('CLIFF');this.cap=make('CANOPY');this.prism=make('PRISM');this.light=make('GILL')
 }
 wave(pos:T.Vector3){
  this.uniforms.origin.value.copy(pos)
  this.uniforms.ring.value=0
 }
 step(dt:number){
  this.uniforms.seconds.value+=dt
  const r=this.uniforms.ring
  if(r.value>=0&&r.value<90)r.value+=dt*6.26
 }
 dispose(){
  const materials=new Set<T.Material>([this.shale,this.cap,this.prism,this.light])
  const geometries=new Set<T.BufferGeometry>()
  this.scene.traverse(o=>{
   if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){
    geometries.add(o.geometry)
    for(const m of [o.material].flat())materials.add(m)
    if(o instanceof T.InstancedMesh)o.dispose()
   }
  })
  for(const g of geometries)g.dispose()
  for(const m of materials)m.dispose()
  this.scene.clear()
 }
}

import * as T from 'three'
import type {Painter} from './shade'

const vertexShader=`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const prelude=`
varying vec2 vUv;
uniform sampler2D picture,depthMap,glare,shadowField;
uniform float nearZ,farZ,night,mist,dusk,room,clock;
uniform mat4 inverseProjection,world,sunMatrix;
uniform vec2 px;
float noise(vec2 st){return fract(52.982*fract(dot(st,vec2(.06711056,.00583715))));}
float depth(vec2 uv) {
 float d=texture2D(depthMap,clamp(uv,vec2(.001),vec2(.999))).x;
 return (nearZ*farZ)/(farZ-d*(farZ-nearZ));
}
vec3 sampleC(vec2 uv){return texture2D(picture,uv).rgb;}
`
const scattering=prelude+/*glsl*/`
void main(){
 vec2 uv=vUv;
 vec3 col=vec3(0.);
 for(int j=0;j<4;j++){
   vec2 J=vec2((j==1||j==3)?1.:-1.,j>=2?1.:-1.);
   vec3 c=sampleC(uv+J*px*1.05);
   float strength=dot(c,vec3(.46,.44,.1));
   col+=c*.25*smoothstep(.56-.17*night,1.44-.66*night,strength);
 }
 // Low resolution integration of the sun's visibility along the eye ray.
 vec4 v=inverseProjection*vec4(uv*2.-1.,1.,1.);
 vec3 V=v.xyz / -v.z;
 float endZ=min(24.,depth(uv));
 vec3 origin=(sunMatrix*world[3]).xyz*.5+.5;
 vec3 stepV=mat3(sunMatrix)*mat3(world)*V*endZ*.5/14.;
 float d=noise(gl_FragCoord.xy);
 vec3 ray=origin+stepV*d;
 float shaft=0.;
 for(int i=0;i<14;i++){
    float v=step(ray.z-.00012,texture2D(shadowField,ray.xy).x);
    shaft+=v*(1.-float(i)*.035);
    ray+=stepV;
 }
 float t=shaft*.071*endZ*.047;
 t*=1.-room;
 gl_FragColor=vec4(col,t);
}`
const blur=prelude+/*glsl*/`
uniform vec2 direction;
void main(){
 vec4 a=texture2D(glare,vUv)*.227027;
 a+=.3162162*(texture2D(glare,vUv+direction*1.38461538)+texture2D(glare,vUv-direction*1.38461538));
 a+=.0702703*(texture2D(glare,vUv+direction*3.23076923)+texture2D(glare,vUv-direction*3.23076923));
 gl_FragColor=a;
}`
const pigment=prelude+/*glsl*/`
uniform float throughGlass;
uniform float remaining;
uniform sampler2D earlier;
#ifdef CLOSE_FOCUS
uniform vec2 focusPlane;
// Keep near petals, antennae and droplets sharp. Reject closer samples in
// the defocused panes to keep the blue wing margin from bleeding outwards.
vec3 falloff(vec2 uv,vec3 front,float z){
 float radius=focusPlane.y*smoothstep(.14,1.72,z-focusPlane.x);
 if(radius<.00042)return front;
 vec2 stepUV=px*min(8.5,radius/max(px.x,px.y));
 vec3 sum=front;
 float weight=1.;
 vec2 dir=vec2(.989,.148);
 for(int i=0;i<14;i++){
   vec2 point=uv+dir*stepUV*sqrt((.5+float(i))/14.);
   float w=smoothstep(.07,.38,depth(point)-focusPlane.x);
   sum+=w*sampleC(point);
   weight+=w;
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 return sum/weight;
}
#endif
void main(){
 vec2 uv=vUv;
 float n=noise(gl_FragCoord.xy);
 vec4 corona=texture2D(glare,uv);
 vec3 color=sampleC(uv);
 float z=depth(uv);
 #ifdef CLOSE_FOCUS
 color=falloff(uv,color,z);
 #endif
 #ifdef CONTACT
 if(z<49.){
  // Opposite tap pairs suppress false occlusion on slopes.
  float ao=0.;
  float edge=0.;
  float radius=clamp(.062*float(1./px.y)/z,2.4,18.);
  float rad=.65+n*.45;
  vec2 t=vec2(cos(1.571*n),sin(1.571*n));
  for(int j=0;j<6;j++){
   vec2 k=px*t*radius*(.27+float(j)*.203)*rad;
   float a=z-depth(uv+k), b=z-depth(uv-k);
   float A=(a+b)*.5;
   float q=smoothstep(.003*z,.033*z+.061,A);
   ao+=q*(1.-smoothstep(.135,.47,abs(A)));
   edge+=step(.039*z,min(abs(a),abs(b)));
   t=mat2(.309,.951,-.951,.309)*t;
  }
  float k=1.-smoothstep(9.,48.,z);
  color*=vec3(1.)-k*min(.46,ao*.117+edge*.027)*vec3(1.,.89,.63);
 }
 #endif
 float pool=clamp(corona.a,0.,1.);
 float sunlit=pool*pool*(.19+.34*mist)*(1.-night)*(1.-.69*smoothstep(8.,12.9,world[3].y));
 color+=vec3(1.,.73,.31)*sunlit;
 color+=corona.rgb*(.33+.59*night+room*.16);
 // Protect dark blue shadows while rolling off direct amber highlights.
 vec2 frame=uv*(1.-uv);
 float border=pow(clamp(frame.x*frame.y*16.,0.,1.),.64);
 float dark=1.-smoothstep(.018,.36,dot(color,vec3(.33,.56,.11)));
 color*=mix(vec3(.95,.98,1.12),vec3(1.04,1.025,.99),1.-dark);
 color+=dark*vec3(.001,.004,.009);
 color*=.71+.29*border;
 color=color*(vec3(1.15)+color*.34)/(1.+color*.73);
 color=pow(max(vec3(0.),color),vec3(1.064,1.05,1.05));
 color=mix(vec3(dot(color,vec3(.21,.71,.08))),color,1.064);
 color+=.0039*(n-.5);
 if(throughGlass>0.){
   float aspect=px.y/px.x;
   float r=length((uv-.5)*vec2(aspect,1.));
   float edge=mix(.57*max(1.,aspect)+.26,-.12,throughGlass);
   float clear=1.-smoothstep(edge-.021,edge+.037,r);
   color*=clear;
   color+=vec3(.115,.059,.015)*exp(-abs(r-edge-.026)*162.)*smoothstep(.0,.15,edge);
 }
 gl_FragColor=vec4(max(vec3(0.),color),1.);
 #include <colorspace_fragment>
 // Both complete views use display colour here. Each has its own
 // atmosphere, depth, sunlight and focus before the dissolve.
 if(remaining>0.)gl_FragColor=mix(gl_FragColor,texture2D(earlier,vUv),remaining);
}`

export class Finish{
 foreground?:{draw:(render:T.WebGLRenderer)=>void}
 quad:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
 scene=new T.Scene()
 cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:4})
 a=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
 b=this.a.clone()
 pass:T.ShaderMaterial[]
 private capture=false
 u
 constructor(art:Painter){
  this.u={...art.uniforms,focusPlane:{value:new T.Vector2()},throughGlass:{value:0},picture:{value:this.frame.texture},depthMap:{value:this.frame.depthTexture},glare:{value:null as T.Texture|null},
    earlier:{value:null as T.FramebufferTexture|null},remaining:{value:0},
    inverseProjection:{value:new T.Matrix4()},world:{value:new T.Matrix4()},px:{value:new T.Vector2(1,1)},direction:{value:new T.Vector2()},nearZ:{value:.045},farZ:{value:260}}
  this.pass=[scattering,blur,pigment].map((fragmentShader,i)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:this.u,depthTest:false,depthWrite:false,defines:i===2?{CONTACT:1}:{}}))
  this.pass.push(new T.ShaderMaterial({vertexShader,fragmentShader:pigment,uniforms:this.u,depthTest:false,depthWrite:false,defines:{CONTACT:1,CLOSE_FOCUS:1}}))
  this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.pass[0])
  this.quad.frustumCulled=false;this.scene.add(this.quad)
 }
 resize(w:number,h:number,glow=.36){
  if(this.frame.width!==w||this.frame.height!==h)this.clearCut()
  this.frame.setSize(w,h)
  this.a.setSize(Math.max(1,Math.floor(w*glow)),Math.max(1,Math.floor(h*glow)));this.b.setSize(this.a.width,this.a.height)
  this.u.px.value.set(1/w,1/h)
 }
 // Copy the outgoing view once, on the GPU, while the frame is valid.
 // The incoming view stays live. No second landscape or CPU readback.
 hold(){this.capture=true}
 reveal(u:number){
  if(u>=1)this.clearCut()
  else if(this.u.earlier.value)this.u.remaining.value=1-u
 }
 clearCut(){
  this.capture=false
  this.u.remaining.value=0
  this.u.earlier.value?.dispose()
  this.u.earlier.value=null
 }
 draw(renderer:T.WebGLRenderer,scene:T.Scene,cam:T.PerspectiveCamera,focus?:[number,number]){
  this.u.world.value.copy(cam.matrixWorld);this.u.inverseProjection.value.copy(cam.projectionMatrixInverse)
  this.u.nearZ.value=cam.near;this.u.farZ.value=cam.far
  const render=(idx:number,target:T.WebGLRenderTarget|null)=>{
   this.quad.material=this.pass[idx];this.quad.material.uniformsNeedUpdate=true
   renderer.setRenderTarget(target);renderer.render(this.scene,this.cam)
  }
  renderer.setRenderTarget(this.frame);renderer.render(scene,cam)
  this.foreground?.draw(renderer)
  render(0,this.a)
  this.u.glare.value=this.a.texture;this.u.direction.value.set(1.74/this.a.width,0);render(1,this.b)
  this.u.glare.value=this.b.texture;this.u.direction.value.set(0,1.74/this.b.height);render(1,this.a)
  if(focus)this.u.focusPlane.value.set(...focus)
  this.u.glare.value=this.a.texture;render(focus?3:2,null)
  if(this.capture){
   this.clearCut()
   const copy=new T.FramebufferTexture(this.frame.width,this.frame.height)
   renderer.copyFramebufferToTexture(copy)
   this.u.earlier.value=copy
  }
 }
}

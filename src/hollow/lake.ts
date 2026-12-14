import * as T from 'three'
import {random} from '../geo'
import {P,Brush,rgb} from '../world/mesh'
import {bath} from './path'
import type {CavernPaint} from './pigment'

const {sin,PI}=Math
const surface=/* glsl */`
 varying vec4 rp;
 varying vec3 p;
 uniform float seconds,hot;
 uniform vec3 wake,ripple;
 uniform mat4 reflected;
 void main(){
  vec3 a=(modelMatrix*vec4(position,1.)).xyz;
  a.y+=.007*sin(a.x*1.71+a.z*.91+seconds*.93)+.004*sin(a.z*1.61-a.x*.73-seconds*.88);
  // Displace the water itself where the keeper pushes through. Let the
  // swell travel past the banks and die away before it reaches the spring.
  if(hot<.5&&wake.z>.01){
   vec2 q=a.xz-wake.xy;
   float d=length(q)+.164*sin(q.x*1.83+q.y*.518)+.093*sin(q.y*2.3-q.x*.393);
   float push=.086*exp(-.279*d)*sin(d*2.72-seconds*3.96);
   float front=d-ripple.z;
   float lift=ripple.z<0.?0.:.053*exp(-front*front*1.15-.062*d);
   a.y+=wake.z*(push+lift);
  }
  p=a;rp=reflected*vec4(p,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
const depth=/* glsl */`
 varying vec4 rp;
 varying vec3 p;
 uniform float seconds,hot,ring,glasses;
 uniform vec3 hook,origin,bather,wake,ripple,threshold;
 uniform sampler2D lakeView,fiber;
 float ringlet(vec2 q,float time){
  float t=fract(time);
  return exp(-abs(length(q)-t*1.67)*44.)*(1.-smoothstep(.0,.89,t));
 }
 void main(){
  float t=seconds;
  // Follow intersecting ripples in world space. The reflection only
  // moves a few pixels at a time and fades with the viewing angle.
  vec2 x=p.xz;
  vec3 ray=normalize(cameraPosition-p);
  float grazing=1.-clamp(abs(ray.y),0.,1.);
  float fresnel=grazing*grazing*grazing;
  vec2 a=texture2D(fiber,x*.077+vec2(.006,-.009)*t).rb-.5;
  vec2 b=texture2D(fiber,x*mat2(.141,-.226,.226,.141)+vec2(.02,.011)*t+.052*a).gb-.5;
  vec2 c=texture2D(fiber,x*.64+vec2(-.018,.019)*t+.051*b).rg-.5;
  float r=length(x-vec2(1.61,-21.31));
  vec3 swell=sin(vec3(1.39*x.x+.67*x.y+t,1.37*x.y-x.x*.739-t*.914,.68*r-1.2*t)+vec3(a,b.y)*3.4);
  float wave=dot(swell,vec3(.41,.29,.3));
  vec2 obs=x-wake.xy;
  float front=length(obs)+.164*sin(obs.x*1.83+obs.y*.518)+.093*sin(obs.y*2.3-obs.x*.393);
  float wakeWave=sin(7.27*front-t*4.+3.72*a.y)*exp(-front*.352)*wake.z;
  float surf=front-ripple.z+.23*b.x;
  float surge=ripple.z<0.?0.:exp(-2.75*surf*surf-.065*front)*sin(6.4*surf+1.43*b.x);
  float bathDistance=length(x-bather.xy);
  float soak=hot*bather.z*exp(-bathDistance*1.27)*sin(bathDistance*23.-t*3.84+1.9*b.x);
  float moving=wakeWave+.581*surge;
  vec2 normal=.379*a+.452*b+.219*c+.162*swell.xy;
  normal+=moving*obs/(.61+front)+.512*soak;
  vec2 uv=rp.xy/rp.w*.5+.5;
  vec2 slope=vec2(.008,.016)*normal*(.4+grazing*.67+.46*abs(moving));
  vec2 offset=vec2(.00096,.00181)*(.57+grazing);
  vec3 sky=texture2D(lakeView,clamp(uv+slope,.002,.998)).rgb;
  #ifndef SIMPLE
   sky=sky*.52+.24*(texture2D(lakeView,clamp(uv+slope+offset,.002,.998)).rgb+
    texture2D(lakeView,clamp(uv+slope-offset,.002,.998)).rgb);
  #endif
  vec3 pool=mix(vec3(.009,.061,.119),vec3(.018,.224,.214),hot);
  float shine=smoothstep(.37,.61,.59*b.x-.52*b.y+.31*c.y+wave*.19);
  float ridge=1.-smoothstep(.33,2.75,abs(length(x-vec2(-7.31,-5.849))-1.582));
  pool+=vec3(.014,.071,.107)*(ridge+.128*wave+.47*a.x+.37*b.y);
  vec3 color=mix(pool,sky*vec3(.75,.894,1.11),.287+.487*fresnel-.105*hot);
  color+=vec3(.255,.63,.825)*shine*(.138+.321*grazing);
  float silver=exp(-.48*abs(p.x-1.63+a.y*.36))*(.188+.213*wave+.39*b.x);
  color+=max(silver,0.)*vec3(.018,.218,.363);
  color+=vec3(.087,.28,.38)*abs(moving)+vec3(.011,.092,.095)*soak;
  float froth=smoothstep(.403,1.06,abs(moving)*.8+abs(surge)*.391+.51*b.y+.96*c.x);
  color+=vec3(.239,.541,.617)*froth*(1.-hot);
  float distance=length(x-origin.xz);
  color+=vec3(.175,.581,.73)*exp(-abs(distance-ring+a.x*.19)*6.)*.57;
  vec2 q=p.xz-hook.xy+a*.046;
  if(hook.z>=0.)color+=vec3(.36,.792,.88)*(ringlet(q,hook.z*.826)+.58*ringlet(q,hook.z*.826+.38));
  vec2 fall=(p.xz-vec2(1.643,-21.31))*vec2(.42,1.);
  float near=length(fall);
  color+=vec3(.33,.693,.81)*exp(-near*.883)*(.87+.48*sin(near*13.-4.*t+2.*a.y));
  if(hot>.5){
   float d=length((p.xz-vec2(-21.36,-7.056))*vec2(.91,1.063));
   color+=vec3(.044,.293,.217)*(.15+.71*smoothstep(1.7,3.,d+.42*a.x));
   color+=vec3(.52,.811,.72)*.447*ringlet(p.xz-vec2(-21.27,-7.296)+.072*b,seconds*.42);
   color+=vec3(.932,.682,.515)*.367*ringlet(p.xz-vec2(-22.87,-6.67)+.068*a,seconds*.59+.24);
   color+=vec3(.138,.31,.296)*shine*.29;
   color+=vec3(.29,.662,.572)*.53*ringlet(x-vec2(-21.038,-8.515)+.037*b,seconds*.842);
   color+=vec3(.38,.814,.678)*bather.z*.321*ringlet(x-bather.xy+.044*b,seconds*.318);
   float penumbra=smoothstep(1.411,3.595,d)*.21;
   color*=1.-penumbra;
  }
  float window=1.-smoothstep(1.96,4.63,length(p.xz-vec2(-7.193,2.004)));
  float crossing=threshold.z*(1.-hot);
  float halo=length(x-threshold.xy+.051*b);
  float aperture=(1.-smoothstep(.415,.669,halo))*crossing;
  float arc=exp(-abs(halo-.531*crossing)*36.);
  color+=crossing*(arc*vec3(.216,.91,1.37)+exp(-8.*halo*halo)*vec3(.231,.412,.526));
  // Polarised lenses cut reflected glare over the shoal. Preserve the
  // ripples and the reflection across the rest of the lake.
  float lens=(1.-hot)*glasses*window;
  color=mix(color,color*vec3(.51,.76,.81)+vec3(.009,.041,.047),lens);
  gl_FragColor=vec4(color,(.782+.18*fresnel-.04*hot-.093*window-.194*lens)*(1.-.873*aperture));
 }`

export class Lake{
 private image:T.WebGLRenderTarget
 private camera=new T.PerspectiveCamera()
 private mirror=new T.Matrix4()
 private readonly surfaceGroup=new T.Group()
 private readonly look=P()
 // The tide pool and the upper chamber are mutually exclusive. Their
 // reflections can reuse the same texture, even on the first frame back.
 glimpse(canopy:T.Scene,eye:T.PerspectiveCamera,height:number){
  this.inGarden=true
  this.drawMirror(canopy,eye,height)
  return {texture:this.image.texture,transform:this.mirror}
 }
 private frame=0
 private inGarden=false
 constructor(private paint:CavernPaint){
  const {scene,uniforms}=paint
  this.image=new T.WebGLRenderTarget(16,16,{type:paint.w.finish.a.texture.type})
  for(const hot of [0,1]){
   const mat=new T.ShaderMaterial({
    name:hot?'Mineral spring':'Spore reflections',defines:paint.simple?{SIMPLE:1}:{},
    uniforms:{...uniforms,hot:{value:hot},reflected:{value:this.mirror},lakeView:{value:this.image.texture}},
    side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,vertexShader:surface,fragmentShader:depth
   })
   const g=hot?new T.CircleGeometry(1,96):new T.PlaneGeometry(68,64,paint.simple?62:134,paint.simple?64:128)
   const mesh=new T.Mesh(g,mat)
   mesh.rotation.x=-PI*.5
   if(hot){
    mesh.scale.set(3.52,2.711,1);mesh.position.copy(bath)
   }else mesh.position.set(-1,0,-6)
   mesh.name=mat.name;mesh.renderOrder=3
   this.surfaceGroup.add(mesh)
  }
  scene.add(this.surfaceGroup)
  this.cascade()
 }
 reflect(force=false){
  const {w,scene,camera:eye}=this.paint
  const hot=eye.position.x< -17.31
  if(!force&&!this.inGarden&&this.surfaceGroup.children[1].visible===hot&&this.frame++%(w.level==='low'?3:2))return
  this.inGarden=false
  this.surfaceGroup.children[0].visible=!hot
  this.surfaceGroup.children[1].visible=hot
  this.surfaceGroup.visible=false
  try{this.drawMirror(scene,eye,hot?bath.y:0)}
  finally{this.surfaceGroup.visible=true}
 }
 private drawMirror(scene:T.Scene,eye:T.PerspectiveCamera,y:number){
  const {w,uniforms}=this.paint
  const renderer=w.render
  const width=w.level==='low'?288:w.level==='high'?544:432
  const h=Math.round(width/Math.max(.641,Math.min(1.93,eye.aspect)))
  this.image.setSize(width,h)
  const cam=this.camera.copy(eye)
  const dir=eye.getWorldDirection(this.look)
  cam.position.y=y*2-eye.position.y
  cam.up.set(0,-1,0)
  dir.y=-dir.y
  cam.lookAt(dir.add(cam.position));cam.updateMatrixWorld()
  this.mirror.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const previous=renderer.getRenderTarget()
  uniforms.mirror.value=1+y
  try{
   renderer.setRenderTarget(this.image)
   renderer.render(scene,cam)
  }finally{
   uniforms.mirror.value=0
   renderer.setRenderTarget(previous)
  }
 }
 dispose(){this.image.dispose()}
 private cascade(){
  const r=random(4367),u=r.range,b=new Brush(),wet=new Brush()
  for(let i=0;i<19;i++){
   const x=(i-9)*.274,head=u(11.89,12.261)+.398*sin(x*3)+.146*x,w=u(.181,.469)
   const z=u(-26.043,-25.437)
   const pt=(f:number,k:number)=>P(1.69+x*(.861+.067*f+.303*f*f)+k*w*(1+f*.541)+.314*sin(3*f+x)-.636*f*f+.226*sin(9*f+x*3),
    head*(1-f*f*f),z+(4.737+.341*sin(7*x))*f)
   for(let j=0;j<24;j++){
    const a=j/24,d=(j+1)/24
    b.face(pt(a,-1),pt(a,1),pt(d,1),pt(d,-1),i%2?'#6dbaf2':'#7befeb',undefined,undefined,[x,a*a,x+w,d*d])
   }
  }
  const cradle=new Brush()
  for(const side of [-1,1]){
   for(let j=0;j<9;j++){
    const h=1.23+j*1.49
    const w=side*(3.45+u(.591,1.311)+.514*sin(j*2.31))
    cradle.rock(r.pick(['#334d70','#324570','#2c3559']),1.363+w,h,-22.648+u(-.59,.197),
     u(1.524,2.736),u(1.71,3.461),u(1.62,2.861),[.196,j,.122],-1)
   }
   for(let j=0;j<6;j++){
    const x=1.361+side*u(1.62,3.68),y=u(-.48,.32)
    cradle.rock('#324764',x,y,-20.385+u(-.476,1.673),u(.54,1.363),u(.43,1.736),u(.58,1.91),[.164,j,.357],-1)
   }
  }
  cradle.rock('#2c4166',.86,1.991,-21.341,.653,3.034,.917,[.182,.174,-.136],-1)
  cradle.rock('#263f5e',3.955,10.568,-22.673,1.362,2.273,1.637,[.54,.68,.163],-1)
  cradle.end(this.paint.shale,this.paint.scene,'Water-worn slate',false)
  const mat=new T.ShaderMaterial({uniforms:this.paint.uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
   vertexShader:`attribute vec3 color;varying vec3 dye;varying vec2 v;uniform float seconds;
    void main(){
     v=uv;dye=color;vec3 p=position;p.x+=.057*sin(p.y*.592+seconds*2.+uv.x*1.79);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`varying vec3 dye;varying vec2 v;uniform sampler2D fiber;uniform float seconds;
    void main(){
     float d=texture2D(fiber,vec2(v.x*.61,v.y*.26-seconds*.161)).g;
     float f=texture2D(fiber,vec2(v.x*1.441,v.y*1.14-seconds*.61)).b;
     float strands=sin(12.*v.x+.736*sin(5.2*v.x+3.44*v.y)+d*3.062);
     float plume=smoothstep(.897,1.,strands)*smoothstep(.6,1.1,f+d);
     float air=smoothstep(.644,1.,v.y+.236*f);
     vec3 water=vec3(.014,.089,.23)+.568*dye*d*d;
     vec3 color=mix(water,vec3(.35,.72,.91),clamp(plume*.86+f*d*.31+air*.485,0.,1.));
     gl_FragColor=vec4(color*(.426+.69*f),.158+.312*d+.193*v.y);
    }`})
  const falls=b.end(mat,this.paint.scene,'The high cascade',false)!
  falls.renderOrder=2
  for(let i=0;i<67;i++){
   const h=u(.141,.712)
   wet.rock(rgb('#97e0e9',u(.29,.786)),u(-1.34,4.47),.026,u(-22.104,-20.183),h,u(.06,.36),h*.91)
  }
  wet.end(this.paint.light,this.paint.scene,'Pale foam',false)
 }
}

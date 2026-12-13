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
 uniform mat4 reflected;
 void main(){
  vec3 a=(modelMatrix*vec4(position,1.)).xyz;
  a.y+=.016*sin(a.x*3.41+a.z*1.12+seconds*1.42)+.009*sin(2.14*a.z-seconds*1.36);
  p=a;rp=reflected*vec4(p,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
const depth=/* glsl */`
 varying vec4 rp;
 varying vec3 p;
 uniform float seconds,hot,ring;
 uniform vec3 hook,origin;
 uniform sampler2D lakeView,fiber;
 float ringlet(vec2 q,float time){
  float t=fract(time);
  return exp(-abs(length(q)-t*1.67)*44.)*(1.-smoothstep(.0,.89,t));
 }
 void main(){
  float t=seconds;
  vec2 a=texture2D(fiber,p.xz*vec2(.133,.077)+vec2(t*.011,-t*.024)).rb-.5;
  vec2 b=texture2D(fiber,p.zx*vec2(.74,.23)+vec2(t*.028,t*.046)).rg-.5;
  float wave=sin(p.z*13.51+p.x*4.7+1.45*t+3.*a.x);
  vec2 uv=rp.xy/rp.w*.5+.5;
  uv+=vec2(.011,.033)*(a+.48*b)+.004*vec2(wave,wave*.53);
  vec3 sky=texture2D(lakeView,clamp(uv,vec2(.002),vec2(.998))).rgb;
  vec3 ray=normalize(cameraPosition-p);
  float fresnel=pow(1.-abs(ray.y),3.);
  vec3 pool=mix(vec3(.006,.044,.105),vec3(.012,.163,.134),hot);
  float shine=smoothstep(.36,.62,a.x+.36*b.y+.08*wave);
  float ridge=1.-smoothstep(.33,2.75,abs(length(p.xz-vec2(-7.31,-5.849))-1.582));
  pool+=vec3(.017,.096,.107)*(ridge+.43*wave*a.y);
  vec3 color=mix(pool,sky*vec3(.65,.868,1.19),.44+.41*fresnel-.171*hot);
  color+=vec3(.3,.66,.97)*shine*(.15+.33*fresnel);
  float silver=exp(-.64*abs(p.x-1.63+a.y))*(.14+.26*wave+.45*b.x);
  color+=max(silver,0.)*vec3(.018,.34,.571);
  float distance=length(p.xz-origin.xz);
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
   color+=vec3(.138,.31,.386)*smoothstep(.73,.993,wave)*(.36+.34*sin(16.*d-1.896*t));
  }
  float window=1.-smoothstep(1.96,4.63,length(p.xz-vec2(-7.193,2.004)));
  gl_FragColor=vec4(color,.782+.18*fresnel-.04*hot-.133*window);
 }`

export class Lake{
 private image:T.WebGLRenderTarget
 private camera=new T.PerspectiveCamera()
 private mirror=new T.Matrix4()
 private readonly surfaceGroup=new T.Group()
 private readonly look=P()
 private frame=0
 constructor(private paint:CavernPaint){
  const {scene,uniforms}=paint
  this.image=new T.WebGLRenderTarget(16,16,{type:paint.w.finish.a.texture.type})
  for(const hot of [0,1]){
   const mat=new T.ShaderMaterial({
    name:hot?'Mineral spring':'Spore reflections',
    uniforms:{...uniforms,hot:{value:hot},reflected:{value:this.mirror},lakeView:{value:this.image.texture}},
    side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,vertexShader:surface,fragmentShader:depth
   })
   const g=hot?new T.CircleGeometry(1,96):new T.PlaneGeometry(68,64,paint.simple?37:81,paint.simple?38:81)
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
  const {w,uniforms,scene,camera:eye}=this.paint
  const renderer=w.render
  const width=w.level==='low'?288:w.level==='high'?544:432
  const h=Math.round(width/Math.max(.641,Math.min(1.93,eye.aspect)))
  const changed=width!==this.image.width||h!==this.image.height
  if(!changed&&!force&&this.frame++%(w.level==='low'?3:2))return
  this.image.setSize(width,h)
  const cam=this.camera.copy(eye)
  const dir=eye.getWorldDirection(this.look)
  const hot=eye.position.x< -17.31
  this.surfaceGroup.children[0].visible=!hot
  this.surfaceGroup.children[1].visible=hot
  cam.position.y=(hot?bath.y*2:0)-eye.position.y
  cam.up.set(0,-1,0)
  dir.y=-dir.y
  cam.lookAt(dir.add(cam.position));cam.updateMatrixWorld()
  this.mirror.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const previous=renderer.getRenderTarget()
  this.surfaceGroup.visible=false
  uniforms.mirror.value=hot?1+bath.y:1
  try{
   renderer.setRenderTarget(this.image)
   renderer.render(scene,cam)
  }finally{
   this.surfaceGroup.visible=true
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

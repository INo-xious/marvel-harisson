import * as T from 'three'
import {waterline} from './channels'
import type {Breach} from './breach'
import type {CavernPaint} from './pigment'
import type {Lake} from './lake'
import {canopy} from './canopy'

// One skin, lit through the underside and reflective from above. The
// pressure front left by each impact spreads from its actual world point.
const common=/* glsl */`
 varying vec3 p;
 varying vec4 reflection;
 uniform float t,above;
 uniform vec3 wake[2];
 uniform vec3 swimmer;
 float wave(vec3 mark,vec2 x){
  float r=length(x-mark.xy);
  float d=r-.17-mark.z*2.514;
  return exp(-d*d*3.611)*sin(7.831*d)*smoothstep(0.,.087,mark.z)*(1.-smoothstep(.097,1.811,mark.z));
 }
`
const vertex=common+/* glsl */`
 uniform mat4 mirror;
 void main(){
  vec3 q=(modelMatrix*vec4(position,1.)).xyz;
  q.y+=.021*sin(1.41*q.x+q.z*.71+t)+.017*cos(1.27*q.z-q.x*.81-t);
  q.y+=.057*wave(wake[0],q.xz)+.088*wave(wake[1],q.xz);
  p=q;
  reflection=mirror*vec4(p,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
const fragment=common+/* glsl */`
 uniform sampler2D water,lakeView;
 void main(){
  vec3 d=cameraPosition-p;
  float dist=length(d),angle=abs(d.y)/max(.0001,dist);
  vec2 x=p.xz;
  vec2 a=texture2D(water,.072*x+vec2(.011,-.009)*t).gb-.5;
  vec2 b=texture2D(water,x*mat2(.152,-.168,.168,.152)+.064*a+vec2(-.013,.009)*t).rg-.5;
  vec2 c=texture2D(water,x*.477+.072*b+vec2(.021,.018)*t).bg-.5;
  vec2 tilt=sin(vec2(1.341*x.x+.62*x.y+t,1.29*x.y-.761*x.x-t*.936)+3.42*b);
  vec2 ripple=.396*a+.411*b+.226*c+.173*tilt;
  float surf=wave(wake[0],x+.071*b)+wave(wake[1],x+.129*b);
  float f=.646+.422*a.y+.421*b.x+.178*sin(3.6*b.y+2.217*x.y-t+tilt.y);
  float gleam=smoothstep(.244,.547,.26*ripple.y+.318*b.x-.45*b.y+.48*c.x);
  float fresnel=pow(1.-clamp(angle,0.,1.),3.);
  float transition=smoothstep(6.13,7.291,cameraPosition.y);
  vec3 glow=mix(vec3(.076,.371,.408)*f,vec3(.313,.784,.872),smoothstep(.53,.97,angle)*(.49+.361*f));
  glow+=vec3(.047,.176,.18)*gleam;
  glow=mix(glow,vec3(.019,.169,.239),1.-exp(-.0052*dist*dist));
  float alpha=1.-.189*transition;
  if(above>.5){
   float lens=length(x-swimmer.xz);
   ripple+=surf*.754*(x-swimmer.xz)/(.46+lens);
   vec2 uv=reflection.xy/reflection.w*.5+.5;
   vec2 slope=.028*ripple*vec2(.623,.984)*(.53+.71*fresnel+.83*abs(surf));
   vec3 sky=texture2D(lakeView,clamp(uv+slope,.001,.999)).rgb;
   vec3 base=vec3(.005,.047,.103)+vec3(.009,.051,.093)*f;
   glow=mix(base,sky*vec3(.677,.893,1.1),.327+.524*fresnel);
   glow+=vec3(.156,.482,.629)*(.58*abs(surf)+.353*gleam);
   glow+=vec3(.493,.84,.89)*smoothstep(.527,1.,abs(surf)+.551*b.y+.43*a.x);
   alpha=.916+.08*fresnel;
   // Keep the descending tail visible through a little clear water.
   alpha-=.392*exp(-1.166*lens*lens)*smoothstep(6.313,7.272,swimmer.y);
  }
  float blink=1.-smoothstep(.0,.216,abs(cameraPosition.y-7.27));
  glow=mix(glow,vec3(.076,.349,.407)*(.86+.23*f),.51*blink);
  alpha*=mix(1.,smoothstep(.13,1.31,dist),transition);
  gl_FragColor=vec4(glow,alpha);
 }`
export class Waterline{
 private upper:T.Scene
 private mirror={value:new T.Matrix4()}
 private lakeView:{value:T.Texture|null}={value:null}
 private above={value:0}
 constructor(art:CavernPaint,scene:T.Scene,time:{value:number},swimmer:{value:T.Vector3},breach:Breach){
  this.upper=canopy(art,swimmer)
  this.upper.visible=false
  const skin=new T.ShaderMaterial({name:'Through the surface',side:T.DoubleSide,transparent:true,forceSinglePass:true,
   uniforms:{t:time,water:art.uniforms.fiber,swimmer,wake:breach.wake,mirror:this.mirror,lakeView:this.lakeView,above:this.above},
   vertexShader:vertex,fragmentShader:fragment})
  const roof=new T.Mesh(new T.PlaneGeometry(61,62,art.simple?68:141,art.simple?72:141),skin)
  roof.position.set(0,waterline,-9.4)
  roof.rotation.x=-Math.PI*.5
  roof.name='Daylight on the water'
  roof.renderOrder=2
  scene.add(roof,this.upper)
 }
 view(eye:T.PerspectiveCamera,lake:Lake){
  this.upper.visible=eye.position.y>waterline-1.199
  this.above.value=0
  if(eye.position.y<=waterline)return
  const {texture,transform}=lake.glimpse(this.upper,eye,waterline)
  this.mirror.value=transform
  this.lakeView.value=texture
  this.above.value=1
 }
}

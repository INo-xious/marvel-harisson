import * as T from 'three'
import {random,TAU} from '../geo'
import {Brush,P} from '../world/mesh'
import {bath,footing,path} from './path'
import type {CavernPaint} from './pigment'

// The filaments above the pools share one depth-tested draw. Light falls
// off in world units, including in the reflection pass below the water.
export function air(art:CavernPaint){
 const {uniforms,scene}=art
 const r=random(65731),u=r.range
 const seeds:number[]=[],kind:number[]=[]
 const dust=(x:number,y:number,z:number,warm:number,size:number)=>{
  seeds.push(x,y,z)
  kind.push(u(0,TAU),warm,size)
 }
 for(let i=0;i<452;i++)dust(u(-13,14),u(.11,12.8),u(-21,12),i%4===1?.54:0,u(.047,.194))
 for(let i=0;i<path.length;i++){
  const p=footing(path[i],u(-2.8,2.8),u(.25,4.2))
  dust(p.x,p.y,p.z,i>95?.7:i%2*.45,u(.038,.098))
 }
 for(let i=0;i<53;i++){
  const a=i*2.441,w=u(.3,2.982)
  dust(bath.x+w*Math.cos(a),u(1.898,3.886),bath.z+w*Math.sin(a)*.791,1.1,u(.094,.211))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(kind,3))
 const mat=new T.ShaderMaterial({uniforms,
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec3 seed;uniform float seconds,ring;uniform vec3 origin;
   varying vec3 dye;varying float brightness;
   void main(){
    float t=seconds*(.51+.079*seed.x),a=seed.x;
    float fly=smoothstep(.9,1.,seed.y);
    vec3 p=position+vec3(.414*sin(t+a)+.208*cos(t*.47-a),.228*cos(1.64*t-a),.293*sin(t*1.13-3.*a));
    p+=fly*vec3(.194*cos(t*2.+a),.161*sin(t*4.83+a),.314*cos(t*.924+a));
    float light=.5+.5*sin(t*2.937-7.*a);
    float wave=abs(length(p.xz-origin.xz)-ring);
    dye=mix(vec3(.19,.89,1.32),vec3(1.38,.799,.15),min(seed.y,1.));
    vec4 clip=viewMatrix*vec4(p,1.);
    float d=length(clip.xyz);
    brightness=smoothstep(.467,1.81,d)*(.096+pow(light,1.7)*.77+.692*exp(-wave))*(.69+.39*fly);
    gl_PointSize=clamp(seed.z*854./max(length(clip.xyz),1.2),3.57,61.);
    gl_Position=projectionMatrix*clip;
   }`,
  fragmentShader:`varying vec3 dye;varying float brightness;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float t=dot(p,p);
    float light=1.-smoothstep(.001,.009,t);
    float glow=exp(-t*23.);
    gl_FragColor=vec4(dye,brightness*(.457*glow+2.14*light));
   }`})
 const spores=new T.Points(g,mat)
 spores.name='Fireflies and drifting spores'
 spores.renderOrder=5
 scene.add(spores)

 // Sheer folds of steam. Width varies at the surface, so there is no
 // single plane of fog when the visitor sits level with the spring.
 const b=new Brush()
 const mist=(x:number,y:number,z:number,width:number,h:number,a:number,col:string)=>{
  const point=(s:number,k:number)=>P(x+Math.cos(a)*s*width,y+h*k,z+Math.sin(a)*s*width)
  b.face(point(-1,0),point(1,0),point(1,1),point(-1,1),col)
 }
 for(let i=0;i<11;i++){
  const a=i*2.418,w=u(.512,2.25)
  mist(bath.x+w*Math.cos(a),bath.y-.098,bath.z+w*Math.sin(a),u(.443,1.201),u(.861,2.27),a,'#ffefe9')
 }
 for(let i=0;i<7;i++){
  mist(-20+u(-1.469,.36),1.355,-3.74+u(-1.25,1.01),u(.57,1.27),u(1.79,2.61),u(.51,2.41),'#ffd3b2')
 }
 for(let i=0;i<26;i++)mist(u(-2.24,5.09),-.32,u(-22.23,-19.289),u(.93,2.577),u(1.46,4.081),u(-.76,.74),'#c6fbff')
 for(let i=0;i<7;i++)mist(u(-8,10),-.069,u(-15,-4),u(3,6.87),u(.614,1.485),u(-.28,.3),'#6fbbf3')
 const haze=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:`attribute vec3 color;varying vec3 dye;varying vec2 v;varying vec3 p;uniform float seconds;
   void main(){
    v=uv;dye=color;p=position;
    p.xz+=vec2(.233*sin(p.z*.61+seconds*.68+p.y*2.),.316*cos(p.x*.94+seconds*.61+p.y*3.))*v.y;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`varying vec3 dye;varying vec2 v;varying vec3 p;uniform sampler2D fiber;uniform float seconds;
   void main(){
    vec2 uv=v*.352+p.xz*.091-vec2(.012,.046)*seconds;
    float n=texture2D(fiber,uv).g;
    float f=texture2D(fiber,uv*2.75+vec2(.026,-.132)*seconds).r;
    float x=v.x+.189*(n-.5)+.062*sin(p.y*7.+seconds+5.*n);
    float density=4.*x*(1.-x)*smoothstep(.01,.178,v.y)*(1.-smoothstep(.14,1.,v.y));
    float steam=smoothstep(.39,.91,n+.287*f);
    float eye=smoothstep(.418,1.251,length(p-cameraPosition));
    gl_FragColor=vec4(dye*.66,eye*max(density,0.)*(.048+.233*steam));
   }`})
 const foam=b.end(haze,scene,'Breath of the spring',false)!
 foam.renderOrder=4
 // Reflected shafts converge above a fissure in the roof, throwing light
 // across the distant waterfall and the pollen that rises from it.
 const shafts=new Brush()
 for(let i=0;i<10;i++){
  const x=u(-6.716,6.393),s=u(.35,2.92),z=u(-20.812,-13.669)
  const foot=P(x-2.1,-.31,z)
  const high=P(2.861+x*.36,31.82,z-3.34)
  const spread=(p:T.Vector3,d:number)=>p.clone().add(P(s*d,0,s*d*.316))
  shafts.face(spread(foot,-1),spread(foot,1),spread(high,.241),spread(high,-.241),'#54adf6')
 }
 const beams=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform float seconds;
   void main(){
    float k=v.x*(1.-v.x)*4.;
    gl_FragColor=vec4(.13,.461,1.,.085*k*k*(.821+.176*sin(13.*v.x+seconds*.28))*(.326+v.y));
   }`})
 const ray=shafts.end(beams,scene,'Skylight',false)!
 ray.renderOrder=2
}

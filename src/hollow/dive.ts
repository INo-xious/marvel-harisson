import * as T from 'three'
import {random,smooth} from '../geo'

// Carry the same plume of air through both lenses. This sits between
// the wet scene and the normal bloom pass. No screenshot or second lake.
export class Dive{
 private scene=new T.Scene()
 private lens=new T.PerspectiveCamera(63,1,.04,7)
 private seconds={value:0}
 private opacity={value:0}
 private sign={value:1}
 private veil:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
 private air:T.InstancedMesh<T.SphereGeometry,T.ShaderMaterial>
 visible=false
 constructor(simple:boolean){
  const uniforms={age:this.seconds,cover:this.opacity,direction:this.sign}
  const water=new T.ShaderMaterial({
   name:'A glint through the water',uniforms,depthWrite:false,depthTest:false,transparent:true,
   vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
    uniform float age,cover,direction;
    varying vec2 v;
    void main(){
     vec2 p=v-vec2(.49,.64);
     float beam=p.x/(1.23-v.y*.69);
     float offset=.086*sin(4.4*beam+age*2.17)+.036*sin(7.31*beam-2.56*age);
     float light=sin((beam+offset)*18.6+.87*age+.617*p.y)*.5+.5;
     light=.32*light+.68*light*light*light;
     float sun=exp(-2.27*dot(p,p))*(.348+.68*v.y);
     vec3 tint=mix(vec3(.018,.086,.172),vec3(.083,.372,.427),sun);
     tint+=vec3(.079,.169,.18)*sun*light;
     tint+=vec3(.059,.233,.231)*exp(-23.*pow(abs(p.y-.35+.971*direction*age+.041*light),2.));
     gl_FragColor=vec4(tint,cover);
    }`
  })
  this.veil=new T.Mesh(new T.PlaneGeometry(2,2),water)
  this.veil.frustumCulled=false
  this.veil.renderOrder=1
  const bubble=new T.ShaderMaterial({
   name:'Lifted air',uniforms,depthWrite:false,depthTest:false,transparent:true,
   vertexShader:`
    uniform float age,direction;
    varying vec3 n,eye;
    varying float fade;
    void main(){
     vec4 seed=instanceMatrix[3];
     float depth=-seed.z;
     float phase=seed.x*17.+depth*2.79;
     float size=instanceMatrix[0].x;
     vec3 at=seed.xyz;
     float k=age*(1.43+.36*cos(phase));
     at.x+=.098*sin(k*3.8+phase)+.29*age*seed.x;
     at.y+=k*direction+.36*age+.053*sin(7.3*k-phase);
     at.z+=age*1.17+.07*sin(2.1*k+phase);
     float squash=.857+.119*cos(k*7.5+phase);
     vec3 axes=vec3(1.,squash,.967);
     vec3 q=at+position*axes*size;
     n=normal/axes;
     eye=-q;
     fade=smoothstep(-.71,-.23,age)*(1.-smoothstep(.27,1.06,age));
     fade*=smoothstep(.28,.74,-at.z)*(1.-smoothstep(2.1,5.6,-at.z));
     gl_Position=projectionMatrix*vec4(q,1.);
    }`,
   fragmentShader:`varying vec3 n,eye;
    varying float fade;
    void main(){
     vec3 N=normalize(n);
     vec3 R=reflect(-normalize(eye),N);
     float fresnel=1.-max(0.,dot(normalize(eye),N));
     float sparkle=pow(max(0.,dot(R,normalize(vec3(-.53,.83,.12)))),23.);
     float fringe=smoothstep(.17,.68,fresnel);
     float curl=smoothstep(.756,.941,-R.y);
     vec3 c=vec3(.047,.203,.293)+vec3(.386,.664,.733)*fringe;
     c+=vec3(.21,.601,.746)*curl+vec3(1.346,1.78,1.821)*sparkle;
     gl_FragColor=vec4(c,clamp(.187+.583*fringe+.363*curl+.781*sparkle,0.,1.)*fade);
    }`
  })
  const count=simple?117:216
  const air=this.air=new T.InstancedMesh(new T.SphereGeometry(1,10,8),bubble,count)
  air.frustumCulled=false
  air.renderOrder=2
  const m=new T.Matrix4(),u=random(7671).range
  for(let i=0;i<count;i++){
   const depth=4.08-3.27*i/count
   const x=depth*u(-1.12,1.12)
   const y=depth*u(-.91,.83)
   const size=.009+.051*u(0,1)**2.8
   m.makeScale(size,size,size).setPosition(x,y,-depth)
   air.setMatrixAt(i,m)
  }
  this.scene.add(this.veil,air)
 }
 at(seconds:number,up:boolean){
  this.visible=seconds>-.71&&seconds<1.06
  this.seconds.value=seconds
  this.sign.value=up?-1:1
  this.opacity.value=smooth(-.512,-.031,seconds)*(1-smooth(.037,.693,seconds))
 }
 compile(renderer:T.WebGLRenderer){
  renderer.compile(this.scene,this.lens)
 }
 draw(renderer:T.WebGLRenderer){
  const camera=this.lens,aspect=innerWidth/innerHeight
  if(camera.aspect!==aspect){
   camera.aspect=aspect
   camera.updateProjectionMatrix()
  }
  const old=renderer.autoClear
  renderer.autoClear=false
  try{
   if(this.opacity.value>.998)renderer.clearDepth()
   renderer.render(this.scene,camera)
  }finally{renderer.autoClear=old}
 }
 dispose(){
  this.veil.material.dispose()
  this.veil.geometry.dispose()
  this.air.material.dispose()
  this.air.geometry.dispose()
  this.air.dispose()
 }
}

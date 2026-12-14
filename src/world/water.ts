import * as T from 'three'
import {crest,crossesBore,fallLevel,height,stream,waterline,smooth,clamp,random,TAU} from '../geo'
import {type Painter,shadeSource} from './shade'
import {Brush,P,rgb} from './mesh'
import {charts} from '../play/model'
const vertex=/* glsl */`
uniform float clock;
attribute vec3 color;
varying vec3 vP,vCol;
varying vec4 mirror;
uniform mat4 reflected;
void main(){
 vP=position;vCol=color;
 float w=sin(vP.x*2.6-vP.z*4.1-clock)+sin(vP.z*5.9+vP.x*1.1+clock*.81);
 vP.y+=.011*w;
 mirror=reflected*vec4(vP,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}
`
// The high brook, vertical spill and lower river share their water and
// aerated foam colours. Atmospheric scattering is applied at each surface.
export const brookPaint=/* glsl */`
vec3 brookHue(float depth){
 return mix(mix(vec3(.115,.53,.423),vec3(.013,.244,.259),depth),vec3(.014,.065,.149),night);
}
vec3 brookFoam(){return vec3(.73,.98,.97)*(.94-.66*night);}
`
const fragment=shadeSource+brookPaint+/* glsl */`
uniform sampler2D riverView;
uniform float silver,mirrorOn,sketch;
uniform vec3 koiRings[2];
uniform vec2 riverFish[6];
uniform vec3 launches[3];
uniform vec3 ripples[5];
uniform vec3 rises[2];
uniform vec3 impact;
varying vec3 vP,vCol;
varying vec4 mirror;
float chord(vec2 p,vec2 a,vec2 b){
 vec2 v=b-a;
 return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
// A reflection in water coordinates, following both sets of river ripples.
// The vertices use the very same six landmarks as the score in the telescope.
vec3 echo(vec2 u,vec2 ripples,float wave,float feather){
 vec2 q=u+ripples*vec2(.087,.191)+vec2(.004,.029)*wave;
 float line=sketch>.9?chord(q,riverFish[1],mix(riverFish[1],riverFish[4],(sketch-.9)*10.)):9.;
 vec3 shine=vec3(0.);
 for(int i=0;i<6;i++){
  vec2 p=q-riverFish[i];
  float show=clamp(sketch*6.6667-float(i),0.,1.);
  if(show<=0.)continue;
  vec2 tip=mix(riverFish[i],riverFish[i==5?0:i+1],show);
  line=min(line,chord(q,riverFish[i],tip));
  float core=1.-smoothstep(.011,.041+feather,length(p));
  float sparkle=exp(-length(p*vec2(10.,14.)))+.27*exp(-length(p*vec2(5.,4.2)));
  float ray=exp(-abs(p.x*p.y)*486.-length(p)*5.);
  float twinkle=.91+.21*cos(clock*2.31+float(i)*3.37);
  shine+=(vec3(1.8,1.98,2.1)*core+vec3(.69,1.1,1.49)*(sparkle+.57*ray))*twinkle*smoothstep(0.,.27,show);
 }
 float hair=1.-smoothstep(.002,.011+feather,line);
 shine+=vec3(.44,.74,1.21)*(.42*hair+.141*exp(-23.*line))*(.81+.29*wave);
 return shine*.95;
}
void main(){
 vec2 p=vP.xz;
 float speed=vCol.b*.043+.014;
 vec2 a=texture2D(paper,p*vec2(.089,.17)-vec2(clock*speed,.012*clock)).rg-.5;
 vec2 b=texture2D(paper,p*vec2(.11,.42)+a*.097-vec2(.016*clock,-.008*clock)).rg-.5;
 float h=sin(34.*p.y-1.79*p.x+1.73*sin(p.x*2.7-clock*.54)+a.y*4.2+clock*1.14);
 float glints=smoothstep(.24,.48,b.y+a.y)*smoothstep(.68,.98,h);
 vec3 r=normalize(vP-cameraPosition);
 float f=pow(1.-abs(r.y),2.6);
 float wh=clamp(vCol.g,0.,1.);
 float depth=clamp(vCol.r,0.,1.);
 float rings=0.;
 bool pierWave=vCol.b>0.&&rises[0].z>=0.&&rises[1].z<1.65&&abs(p.x-2.68)<2.3&&abs(p.y-1.57)<1.64;
 if((vCol.b<0.&&ripples[0].z>=0.)||pierWave){
   for(int i=0;i<5;i++){
     if(pierWave&&i>=2)break;
     vec3 spot=pierWave?rises[min(i,1)]:ripples[i];
     float age=spot.z;
     if(age<0.||age>1.63)continue;
     vec2 q=p-spot.xy;
     float d=length(q);
     float moving=d-.86*age+.016*b.x;
     float outer=exp(-2490.*moving*moving);
     float inner=exp(-1940.*pow(abs(d-.51*age+.013*b.x),2.));
     float scale=(1.-smoothstep(.29,1.62,age))*(1.-float(i)*.104);
     if(pierWave)scale*=i==0?.84:1.15;
     float wave=(outer+.57*inner)*scale;
     a+=wave*.47*q/max(.02,d);
     rings+=(wave*(.61+.23*h)-.118*exp(-169.*moving*moving)*scale);
   }
 }
 float elapsed=clock-impact.z;
 if(elapsed>=0.&&elapsed<1.24){
   vec2 q=p-impact.xy;
   float r=length(q);
   float d=r-.221-elapsed*.81+.026*a.y;
   float crown=exp(-1250.*d*d)+.5*exp(-2200.*(d+.123)*(d+.123));
   float crest=crown*(1.-smoothstep(.27,1.19,elapsed));
   rings+=crest*(.78+b.x*.36);
   a+=q*crest*.37/max(r,.09);
 }
 vec3 water=brookHue(depth);
 water*=1.+a.r*.36+b.y*.16+.025*h;
 vec2 uv=mirror.xy/mirror.w*.5+.5+(a+b.yx)*vec2(.012,.048)+vec2(.002,.0041)*h;
 vec3 refl=mix(mix(haze,skyRim,.36+.32*a.x),texture2D(riverView,clamp(uv,.002,.998)).rgb,mirrorOn);
 float pier=smoothstep(.86,1.98,abs(p.x));
 water*=.65+.35*pier;
 vec3 tone=mix(water,refl,.115+.59*f+.12*night);
 tone+=smoothstep(.36,.77,glints)*vec3(1.,.99,.82)*(.43-.23*night)*(.41+.59*pier);
 tone+=glints*vec3(1.,.53,.18)*pow(max(dot(normalize(r.xz),normalize(sunDir.xz)),0.),22.)*(1.-night);
 float edge=1.-smoothstep(.0,.055,abs(depth-.052+.11*a.x));
 float froth=texture2D(paper,vec2(p.x*1.26-clock*.4+vP.y*.77,p.y*.38)+b*.23).r;
 float ribbon=sin((p.x-vP.y)*12.+3.2*sin(p.y*8.)-clock*6.4);
 float foam=mix(.23,.9,smoothstep(.27,.71,froth+.13*ribbon));
 tone=mix(tone,brookFoam(),max(.78*edge*smoothstep(-.02,.19,b.x+a.y),wh*foam));
 vec2 local=vCol.b<0.?p-vec2(24.62,-12.94):vec2(p.y-.53,8.31-p.x);
 float feather=clamp(.45*length(fwidth(local)),.002,.075);
 if(silver>0.&&max(abs(local.x),abs(local.y))<3.62){
   for(int i=0;i<2;i++){
    vec3 hit=koiRings[i];
    if(hit.z<0.||hit.z>1.56)continue;
    float dist=length(p-hit.xy)+a.x*.012;
    float fall=(1.-smoothstep(.09,1.56,hit.z));
    float edge=abs(dist-hit.z*1.136);
    tone+=vec3(.42,.71,.91)*fall*(exp(-edge*56.)+.41*exp(-abs(dist-.74*hit.z)*91.));
   }
   float moon=exp(-pow(abs(local.y-.65+sin(local.x*2.11+clock*.64)*.36)*.64,2.));
   float sheen=.104+.022*h+.29*glints+.22*b.y;
   tone+=silver*(echo(local,a+.55*b.yx,h,feather)+vec3(.24,.62,.92)*moon*sheen*(b.x+.58));
 }
 if(launches[0].z>0.){
   for(int i=0;i<3;i++){
    vec3 candle=launches[i];
    vec2 diff=p-candle.xy+b*.27;
    tone+=vec3(1.89,.64,.109)*candle.z*exp(-3.18*length(diff))*(.811+.24*h);
   }
 }
 if(drizzle>.02){
   // Rotate away from the banks. Successive drops land at different
   // positions and only a fraction of the cells carry a live crest.
   vec2 cell=mat2(.731,.682,-.682,.731)*p*1.58;
   float seed=hash(floor(cell));
   float age=seed*13.+clock*(.42+.36*seed);
   vec2 n=floor(cell)+floor(age)*42.;
   vec2 origin=(vec2(hash(n+8.),hash(n-45.))-.5)*.51;
   float pulse=fract(age)*mix(4.1,1.82,drizzle);
   float drop=abs(length(fract(cell)-.5-origin)-(.032+.171*pulse));
   float rim=(1.-smoothstep(.006,.037,drop))*max(0.,1.-pulse);
   tone+=rim*drizzle*mix(vec3(.37,.48,.57),vec3(.14,.19,.27),night);
 }
 tone=mix(tone,horizon(r),fogAmount(vP));
 tone+=rings*mix(vec3(.59,.73,.63),vec3(.26,.44,.81),night);
 gl_FragColor=vec4(tone,mix(.32,.90,smoothstep(.0,.84,depth))+.27*glints+.37*wh);
 #include <colorspace_fragment>
}`
export class Brook{
 group=new T.Group()
 map=new T.WebGLRenderTarget(576,330,{type:T.HalfFloatType})
 camera=new T.PerspectiveCamera()
 matrix=new T.Matrix4()
 private readonly frustum=new T.Frustum()
 private readonly viewProjection=new T.Matrix4()
 private readonly surfaces:{mesh:T.Mesh,boxes:T.Box3[]}[]=[]
 private lastView=0
 u={riverView:{value:this.map.texture},reflected:{value:this.matrix},silver:{value:0},sketch:{value:1},koiRings:{value:[P(0,0,-1),P(0,0,-1)]},mirrorOn:{value:0},
    riverFish:{value:charts[0].points.map(([x,y])=>new T.Vector2((x-74.5)*.034,(y-50)*.048))},
    impact:{value:P(0,0,-8)},
    rises:{value:[P(0,0,-1),P(0,0,-1)]},
    ripples:{value:Array.from({length:5},()=>P(0,0,-10))}}
 constructor(private art:Painter){
  this.group.name='Water';art.scene.add(this.group)
  const mat=new T.ShaderMaterial({uniforms:{...this.u,...art.uniforms},vertexShader:vertex,fragmentShader:fragment,side:T.FrontSide,transparent:true,depthWrite:false})
  for(const isLake of [false,true]){
   const W=isLake?80:440,H=isLake?72:53,pts:number[]=[],col:number[]=[],ix:number[]=[]
   for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
    const x=isLake?18+i/W*14:i/W*88-44,z=isLake?-20+j/H*12:stream(x)+j/H*12-6
    const y=isLake?.002:fallLevel(x,z)
    const depth=clamp((y-height(x,z))*.99)
    const froth=isLake?0:Math.max(...[-27.16,-24.62,-23.26].map(k=>1-smooth(.09,.97,Math.abs(crest(x,z)-k))))
    pts.push(x,y,z);col.push(depth,froth,isLake?-.25:1+froth*2)
    const k=j*(W+1)+i
    if(i<W&&j<H&&(isLake||!crossesBore(x+.1,z+6/H)))ix.push(k,k+W+1,k+1,k+1,k+W+1,k+W+2)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(ix)
   const mesh=new T.Mesh(geo,mat);mesh.name=isLake?'Still pool':'River';mesh.renderOrder=1
   this.group.add(mesh)
   // One bounding sphere covers almost the whole village. Keep the two
   // original draw calls and give each run of 20 × 20 faces a tighter box.
   // Include the far edge of every tile and both 11 mm sine waves above.
   const boxes:T.Box3[]=[],v=new T.Vector3(),position=geo.getAttribute('position')
   for(let i=0;i<W;i+=20)for(let j=0;j<H;j+=20){
    const box=new T.Box3()
    for(let z=j;z<=Math.min(j+20,H);z++)for(let x=i;x<=Math.min(i+20,W);x++){
     box.expandByPoint(v.fromBufferAttribute(position,z*(W+1)+x))
    }
    boxes.push(box.expandByScalar(.025))
   }
   mesh.frustumCulled=false
   this.surfaces.push({mesh,boxes})
  }
 }
 // Geometric visibility only. A reflection behind the trees still counts.
 // Refresh immediately when turning back, even between scheduled frames.
 needsReflection(eye:T.PerspectiveCamera,indoors:boolean,due:boolean){
  this.frustum.setFromProjectionMatrix(this.viewProjection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  let mask=0
  for(let i=0;i<this.surfaces.length;i++){
   const {mesh,boxes}=this.surfaces[i]
   mesh.visible=false
   for(const box of boxes)if(this.frustum.intersectsBox(box)){
    mesh.visible=true
    mask|=1<<i
    break
   }
  }
  const entering=(mask & ~this.lastView)!==0
  this.lastView=indoors?0:mask
  return this.lastView!==0&&(due||entering)
 }
 reflect(renderer:T.WebGLRenderer,eye:T.PerspectiveCamera,scale=1){
  const c=this.camera
  c.position.copy(eye.position);c.position.y*=-1
  const dir=eye.getWorldDirection(P());dir.y*=-1
  c.up.set(0,1,0).applyQuaternion(eye.quaternion);c.up.y*=-1
  c.lookAt(dir.add(c.position));c.updateMatrixWorld()
  c.projectionMatrix.copy(eye.projectionMatrix)
  this.matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  const plane=new T.Plane(P(0,1,0),-.016).applyMatrix4(c.matrixWorldInverse)
  const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
  const m=c.projectionMatrix.elements
  const q=new T.Vector4((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14])
  clip.multiplyScalar(2/clip.dot(q))
  m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
  this.art.regions.select(c,true,scale)
  this.group.visible=false
  this.u.mirrorOn.value=1
  const target=renderer.getRenderTarget()
  renderer.setRenderTarget(this.map);renderer.clear();renderer.render(this.art.scene,c)
  renderer.setRenderTarget(target);this.group.visible=true
 }
}

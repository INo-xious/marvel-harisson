import * as T from 'three'
import { P } from './mesh'

// Directional sunlight on the desk. Sample the depth of the actual
// cutting. Closely set petals make a tight contact shadow, a flower held
// above the paper makes a softer impression considerably farther away.
const vertex = /* glsl */ `
attribute vec3 color;
varying vec3 pos,ink,n;
varying vec2 st;
#include <common>
#include <morphtarget_pars_vertex>
void main() {
  #include <morphinstance_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  vec4 p = modelMatrix * vec4(transformed,1.);
  pos=p.xyz;
  n=normalize(vec3(vec4(normalMatrix*objectNormal,0.)*viewMatrix));
  ink=color;
  st=uv;
  gl_Position=projectionMatrix * viewMatrix * p;
}`
const fragment = /* glsl */ `
uniform mat4 lamp;
uniform vec3 sun;
uniform sampler2D impression,inscription;
uniform float alive,age;
varying vec3 pos,ink,n;
varying vec2 st;
float hash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+31.47);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 q=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
}
float separation(vec3 q,vec2 stepUV,vec2 slope,vec2 res){
  // Compare at the centre of the sampled texel on the receiving plane.
  // Otherwise a page at a slant lays a moving fringe over its own paper.
  vec2 uv=(floor((q.xy+stepUV)*res)+.5)/res;
  return q.z+dot(uv-q.xy,slope)-texture2D(impression,uv).x;
}
float shade(vec3 N) {
  vec3 q=(lamp*vec4(pos,1.)).xyz*.5+.5;
  vec2 res=vec2(textureSize(impression,0));
  vec2 slope=vec2(0.);
  #if defined(PAPER) || defined(DESK)
    vec3 plane=cross(dFdx(q),dFdy(q));
    if(abs(plane.z)>1.e-11)slope=clamp(-plane.xy/plane.z,-2.,2.);
  #endif
  if(max(abs(q.x-.5),abs(q.y-.5))>.495)return 0.;
  vec2 texel=vec2(.615,1.);
  float bias=.00034+.00086*(1.-abs(dot(N,sun)));
  #if defined(PAPER) || defined(DESK)
    bias=.00023;
  #endif
  vec2 v=vec2(.66,.75);
  mat2 stepV=mat2(-.73737,.67549,-.67549,-.73737);
  float dz=0.,w=0.;
  for(int i=0;i<8;i++){
    float dist=separation(q,texel*v*(.0004+.00245*float(i)),slope,res);
    if(dist>bias){dz+=dist;w+=1.;}
    v=stepV*v;
  }
  float blur=.00116+min(.027,dz/max(w,1.)*.146);
  float sh=0.;
  for(int i=0;i<18;i++){
    vec2 tap=texel*v*blur*sqrt((.18+float(i))/18.);
    sh+=smoothstep(bias*.75,bias*1.2,separation(q,tap,slope,res));
    v=stepV*v;
  }
  return sh*(1./18.);
}
void main() {
  vec3 N=normalize(n);
  vec3 V=normalize(cameraPosition-pos);
  if(dot(N,V)<0.)N=-N;
  float nf=dot(N,sun);
  float shadow=shade(N);
  float grain=hash(gl_FragCoord.xy);
  float direct=max(nf,0.);
  vec3 c=ink;
  vec3 sky=vec3(.54,.595,.64);
  vec3 light=vec3(.762,.667,.555);
  vec3 halfAngle=normalize(V+sun);
  float spec=max(0.,dot(N,halfAngle));
  float sparkle=0.;
  #ifdef PAPER
    // Fine laid lines follow the paper, including the curled edges.
    float line=sin(1256.*st.x+noise(st*32.))*(1.-smoothstep(.001,.0037,fwidth(st.x)));
    float fiber=noise(st*vec2(475.,87.));
    c*=.946+.047*(fiber-.5)+.041*(grain-.5)+.016*line+.041*noise(st*21.);
    c*=.67+.33*smoothstep(.005,.088,st.x);
    c*=1.-.11*smoothstep(.941,1.,st.x);
    if(gl_FrontFacing){
      vec4 letter=texture2D(inscription,st);
      c=mix(c,letter.rgb,letter.a);
    }else{
      // A green lining on the reverse. Stagger pairs of willow leaves
      // between the two lines of brass foil pressed into the board.
      vec2 edge=min(st,1.-st)*vec2(.713,.826);
      float border=min(edge.x,edge.y);
      vec2 tile=st*vec2(11.,14.);
      tile.x+=.5*mod(floor(tile.y),2.);
      vec2 p=fract(tile)-.5;
      vec2 leaf=vec2(abs(p.x)-.153,p.y-.05);
      leaf=mat2(.79,.61,-.61,.79)*leaf;
      float leafInk=(1.-smoothstep(.206,.237,length(leaf*vec2(2.3,1.))))*step(.026,abs(leaf.x));
      float rule=min(abs(border-.021),abs(border-.025));
      vec3 foil=vec3(.46,.243,.064);
      float stem=(1.-smoothstep(.006,.019,abs(p.x)))*step(-.24,p.y)*step(p.y,.01);
      float sprig=max(leafInk,stem);
      c*=mix(vec3(.036,.118,.133),vec3(.087,.19,.185),.51*sprig*smoothstep(.026,.04,border));
      c=mix(c,foil,.74*(1.-smoothstep(.00049,.0017,rule)));
    }
  #endif
  #ifdef DESK
    if(ink.b<.09){
      float z=noise(vec2(pos.x*1.6,pos.y*33.));
      float knot=length((pos.xy-vec2(-.72,.04))*vec2(3.,10.));
      c*=.77+.31*z+.045*sin(560.*pos.y+24.*z-39.*exp(-knot))+.077*grain;
    }else {
      c*=.95+.12*grain;
      sparkle=.29*pow(spec,68.)+.075*pow(1.-dot(N,V),3.);
    }
  #endif
  #ifdef PETAL
    float tint=dot(c,vec3(.29,.58,.13));
    vec3 pressed=mix(c,vec3(1.18,.84,.48)*tint,.24)*.81;
    c=mix(pressed,c*1.06,alive);
    c*=vec3(1.,.93,.93);
    direct=.21+.85*abs(nf);
    shadow*=.69;
    sparkle=.062*pow(spec,14.)+.11*pow(1.-dot(N,V),3.);
  #endif
  #ifdef BRASS
    sparkle=.036*spec + .29*pow(spec,26.)+.48*pow(spec,144.);
    sparkle+=.24*pow(1.-dot(N,V),2.);
    c*=.82+.4*direct;
  #endif
  vec2 ray=pos.xy+pos.z*vec2(.5,-.41);
  // Foliage outside the library throws soft islands of shade along the
  // margin. Keep the centre of the plate in the light from the window.
  float edge=smoothstep(.14,.76,length(ray*vec2(1.,1.24)));
  float d=noise(3.67*ray+vec2(.06*sin(age*.68),.018*sin(age*1.19)));
  float dapples=smoothstep(.19,.68,d+.09*noise(8.1*ray));
  float pool=1.-edge*(.11+.89*dapples);
  vec2 patchUV=(ray-vec2(.761,.293))*vec2(4.73,3.04);
  pool=max(pool,.79*exp(-dot(patchUV,patchUV)));
  vec3 result=c*(sky*(.61+.34*pool)+light*direct*(1.-.91*shadow)*pool)+
       vec3(1.,.87,.61)*sparkle*(1.-.78*shadow);
  result*=1.-.29*shadow;
  #ifdef DESK
    result*=1.-.34*(1.-pool)*edge*dapples;
  #endif
  gl_FragColor=vec4(result,1.);
}`

export class PressLight {
  private eye = new T.OrthographicCamera(-1.15, 1.08, 0.694, -0.694, 0.08, 2.96)
  private depth = new T.MeshDepthMaterial({ side: T.DoubleSide })
  private map: T.WebGLRenderTarget
  private pigments = new Map<string, T.ShaderMaterial>()
  private lamp = new T.Matrix4()
  life = { value: 0 }
  time = { value: 0 }
  private sun = P(-0.48, 0.39, 1).normalize()
  constructor(size: number) {
    const depthTexture = new T.DepthTexture(size, size, T.UnsignedShortType)
    this.map = new T.WebGLRenderTarget(Math.ceil(size * 1.61), size, { format: T.RedFormat, depthTexture })
    this.eye.position.copy(this.sun).multiplyScalar(1.43)
    this.eye.lookAt(0, 0, 0)
    this.eye.updateMatrixWorld()
    this.lamp.multiplyMatrices(this.eye.projectionMatrix, this.eye.matrixWorldInverse)
  }
  paint(name: 'DESK' | 'PAPER' | 'BRASS' | 'PETAL', imprint?: T.Texture) {
    const key = imprint?.uuid ?? name
    const prior = this.pigments.get(key)
    if (prior) return prior
    const mat = new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      side: T.DoubleSide,
      defines: { [name]: 1 },
      uniforms: {
        lamp: { value: this.lamp },
        sun: { value: this.sun },
        impression: { value: this.map.depthTexture },
        inscription: { value: imprint ?? null },
        alive: this.life,
        age: this.time,
      },
    })
    this.pigments.set(key, mat)
    return mat
  }
  cast(renderer: T.WebGLRenderer, stage: T.Scene) {
    const old = renderer.getRenderTarget()
    try {
      stage.overrideMaterial = this.depth
      renderer.setRenderTarget(this.map)
      renderer.render(stage, this.eye)
    } finally {
      stage.overrideMaterial = null
      renderer.setRenderTarget(old)
    }
  }
  dispose() {
    this.map.dispose()
    this.depth.dispose()
    this.pigments.forEach((v) => v.dispose())
    this.pigments.clear()
  }
}

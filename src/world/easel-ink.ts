import * as T from 'three'
import { original, parts, pigments, precision, type Finish, type Part } from '../play/paintbox'
import type { Painter } from './shade'
import { P, rgb } from './mesh'

const hues = pigments.map(([,h])=>rgb(h))
const width=528, height=352, ppm=640
const dry = new T.DataTexture(new Uint8Array(4),1,1)
dry.needsUpdate=true

// The transparent ground for a stroke belongs to its three-dimensional
// carving. A single 726 KiB sheet is allocated the first time a piece is
// drawn on. All later dabs reuse it, including while rewinding a drawing.
class Ground {
  private readonly data = new Uint8Array(width*height*4)
  readonly map = new T.DataTexture(this.data,width,height)
  constructor(){
    this.map.minFilter=this.map.magFilter=T.LinearFilter
    this.map.needsUpdate=true
  }
  clear(){
    this.data.fill(0)
    this.map.needsUpdate=true
  }
  paint(line:number[],colour:number,start=0) {
    const c=hues[colour],r=Math.round(c.r*255),g=Math.round(c.g*255),b=Math.round(c.b*255)
    const f=ppm/precision
    const data=this.data
    for(let i=start;i<line.length;i+=2){
      const x=width*.5+line[i]*f, y=height*.5+line[i+1]*f
      const X=i?(line[i-2]-line[i])*f:0, Y=i?(line[i-1]-line[i+1])*f:0
      const count=Math.max(1,Math.ceil(Math.hypot(X,Y)/2))
      for(let k=0;k<count;k++){
        const cx=x+X*k/count,cy=y+Y*k/count
        const radius=6.05+.31*Math.sin(.12*cx+.154*cy)
        const hiX=Math.min(width-1,Math.ceil(cx+7)),hiY=Math.min(height-1,Math.ceil(cy+7))
        for(let j=Math.max(0,Math.floor(cy-7));j<=hiY;j++){
          const dy=j+.5-cy
          for(let l=Math.max(0,Math.floor(cx-7));l<=hiX;l++){
            const d=Math.sqrt((l+.5-cx)**2+dy*dy)
            if(d>radius+.7)continue
            const m=(j*width+l)*4
            const alpha=Math.min(1,(radius+.7-d)*.7)
            const prior=data[m+3]/255
            const sum=alpha+(1-alpha)*prior
            const a=alpha/sum
            data[m]=Math.round(data[m]*(1-a)+r*a)
            data[m+1]=Math.round(data[m+1]*(1-a)+g*a)
            data[m+2]=Math.round(data[m+2]*(1-a)+b*a)
            data[m+3]=Math.round(255*sum)
          }
        }
      }
    }
    this.map.needsUpdate=true
  }
}

const vertex=/* glsl */`
attribute vec3 color;
uniform mat4 inverseStand;
varying vec3 pine, normalEye, local, xyz;
void main(){
  pine=color;
  normalEye=normalize(normalMatrix*normal);
  local=position;
  xyz=(inverseStand*modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragment=/* glsl */`
uniform sampler2D grain, lines;
uniform float mode, tick, lit, focus, paperLines;
uniform vec2 coat;
uniform vec3 colour, before, point, end;
uniform vec4 wash;
varying vec3 pine, normalEye, local, xyz;
float sq(float x){return x*x;}
float castShade(){
  vec3 tip=point-xyz;
  vec3 wand=end-point;
  vec2 pen=tip.xy-vec2(.48,.77)*tip.z;
  vec2 line=wand.xy-vec2(.48,.77)*wand.z;
  float t=clamp(-dot(pen,line)/max(.0001,dot(line,line)),0.,1.);
  float z=tip.z+t*wand.z;
  float d=length(pen+t*line);
  return .39*(1.-smoothstep(.0,.035+z*.21,d))*(1.-smoothstep(.003,.27,abs(z)));
}
void main(){
  vec3 n=normalize(normalEye);
  if(n.z<0.)n=-n;
  vec3 p=pine;
  vec2 uv=local.xy+vec2(.45,.21)*local.z;
  vec3 fibre=texture2D(grain,uv*1.82).rgb-.5;
  float flake=texture2D(grain,uv*6.8).g-.5;
  float rough=dot(fibre,vec3(.53,.27,.18))+.39*flake;
  float gloss=0.;
  if(mode<-.5||(mode>.5&&mode<6.5)){
    vec3 tint=colour;
    float line=paperLines;
    float ground=coat.x;
    if(wash.z<1.){
      vec2 delta=(local.xy-wash.xy);
      float d=length(delta)+rough*.072+sin(210.*delta.y)*.0024;
      float dab=wash.z*wash.w;
      float front=1.-smoothstep(dab-.035,dab+.026,d);
      tint=mix(before,tint,front);
      ground=mix(coat.y,ground,front);
      if(line<0.)line=1.-front;
      gloss=.47*(1.-smoothstep(.0,.07,abs(d-dab)))*(1.-wash.z);
    }
    vec4 ink=vec4(0.);
    if(line>.0){
      ink=texture2D(lines,vec2(.5)+local.xy*vec2(${ppm/width},${ppm/height}));
      tint=mix(tint,ink.rgb,ink.a*line);
      gloss+=.028*ink.a;
    }
    // Preserve the value of each cut edge under every pigment.
    vec3 blue=vec3(.009,.022,.055);
    p=pine*tint;
    if(mode<-.5){
      // A coat colours the sails deeply and tints the hull lightly. A hand
      // drawn stripe, by contrast, is opaque on both materials.
      float value=dot(pine,vec3(.299,.587,.114));
      p=mix(pine,tint*value*1.78,.19*ground);
      p=mix(p,ink.rgb*(.68+.57*value),ink.a*line);
    } else if(mode<1.5){
      float rim=1.-smoothstep(-.058,.223,local.y+rough*.022);
      p=mix(tint*1.14,vec3(1.0,.706,.339),rim*.824);
      p=mix(p,ink.rgb,ink.a*line);
      p*=pine;
    } else if(mode<2.5){
      p+=vec3(.088,.063,.008)*max(0.,pine.r-.59);
      p+=blue*(.87-.43*pine.r);
    } else if(mode<4.5){
      p+=vec3(.039,.017,.008)*max(.0,1.-pine.g);
    } else if(mode<5.5){
      float d=smoothstep(-.264,-.068,local.y);
      float run=31.*local.x+sin(local.y*185.+tick*.81+rough*2.8);
      p*=.56+.28*d+.1*sin(393.*local.y+run+tick);
      p=mix(p,vec3(.91,.66,.337),d*d*.34);
      p+=blue*.64;
    }
  } else if(mode>6.5&&mode<7.5){
    p*=.42+1.86*lit;
  } else if(mode>7.5){
    p*=colour;
    gloss+=.36;
  }
  float light=max(.0,dot(n,vec3(.456,.574,.681)));
  float bounce=max(.0,dot(n,vec3(-.59,.616,.524)));
  float face=.46+.58*light+.25*bounce;
  vec3 illum=vec3(1.06,.985,.883)*face+vec3(.025,.066,.133)*(1.-light);
  if(mode>.5&&mode<1.5)illum=vec3(1.);
  p*=illum;
  p*=1.+rough*.194;
  float shine=pow(max(.0,dot(n,vec3(.291,.411,.863))),29.);
  p+=vec3(1.,.8,.56)*shine*(.03+gloss*.52);
  p+=vec3(.86,.86,.68)*gloss*(.08+.14*rough);
  if(mode<8.5)p*=1.-castShade();
  p+=vec3(1.,.673,.273)*focus*(.086+.304*sq(1.-n.z));
  gl_FragColor=vec4(p,1.);
}`

export class Varnish {
  readonly clock={value:0}
  readonly lamps={value:0}
  readonly tip={value:P(0,0,3)}
  readonly handle={value:P(0,0,3)}
  readonly fixed:T.ShaderMaterial
  readonly flame:T.ShaderMaterial
  readonly gilt:T.ShaderMaterial
  readonly fur:T.ShaderMaterial
  readonly dip:T.ShaderMaterial
  readonly pieces:Record<Part,Panel>
  constructor(private stand:T.Matrix4,private paint:Painter) {
    this.fixed=this.material(0)
    this.flame=this.material(7)
    this.gilt=this.material(8)
    this.fur=this.material(9)
    this.dip=this.material(9)
    this.pieces=Object.fromEntries(parts.map((name,i)=>[name,new Panel(name,this.material(i+1))])) as Record<Part,Panel>
  }
  // Each piece has a richly coloured surface and some subtler relief. They
  // share the same wet edge, focus, stroke texture and history.
  detail(part:Part){
    const layer=this.material(-1)
    layer.uniforms={...this.pieces[part].mat.uniforms,mode:{value:-1}}
    return layer
  }
  private material(mode:number) {
    return new T.ShaderMaterial({
      name:'Carved and painted limewood',
      side:T.DoubleSide,
      uniforms:{
        mode:{value:mode},inverseStand:{value:this.stand},tick:this.clock,grain:this.paint.uniforms.paper,
        lit:this.lamps,point:this.tip,end:this.handle,
        focus:{value:0},colour:{value:rgb('#ffffff')},before:{value:rgb('#ffffff')},coat:{value:new T.Vector2()},
        wash:{value:new T.Vector4(0,0,1,1)},lines:{value:dry},paperLines:{value:0},
      },
      vertexShader:vertex,fragmentShader:fragment,
    })
  }
}

export class Panel {
  private map?:Ground
  private wash:T.Vector4
  private hue:T.Color
  private then:T.Color
  constructor(readonly part:Part,readonly mat:T.ShaderMaterial) {
    this.wash=mat.uniforms.wash.value
    this.hue=mat.uniforms.colour.value
    this.then=mat.uniforms.before.value
    this.hue.set(original[this.part])
  }
  load(face:Finish,from?:T.Vector3){
    const u=this.mat.uniforms
    u.coat.value.set(Number(face.colour>=0),u.coat.value.x)
    if(from){
      this.then.copy(this.hue)
      this.wash.set(from.x,from.y,.001,this.part==='boat'?.25:this.part==='sky'||this.part==='water'?.91:.59)
      if(u.paperLines.value!==0)u.paperLines.value=-1
    }else{
      this.wash.z=1
      u.paperLines.value=0
      this.map?.clear()
    }
    this.hue.set(face.colour<0?original[this.part]:pigments[face.colour][1])
    if(face.marks.length)for(const mark of face.marks)this.trace(mark.line!,mark.colour,0)
  }
  trace(points:number[],ink:number,start:number) {
    if(!this.map){
      this.map=new Ground()
      this.mat.uniforms.lines.value=this.map.map
    }else if(this.mat.uniforms.paperLines.value<=0)this.map.clear()
    this.map.paint(points,ink,start)
    this.mat.uniforms.paperLines.value=1
    this.wash.z=1
  }
  tick(dt:number){
    if(this.wash.z<1){
      this.wash.z=Math.min(1,this.wash.z+dt*1.54)
      if(this.wash.z===1&&this.mat.uniforms.paperLines.value<0)this.mat.uniforms.paperLines.value=0
    }
  }
  focus(amount:number){ this.mat.uniforms.focus.value=amount }
}

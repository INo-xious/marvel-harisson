import {archLight,domeUniforms} from './dome-light'
import {Visibility} from './visibility'
import {blank} from './sill-light'
import * as T from 'three'
import {leafPrint,pigment} from './pigment'
import {clamp,mix,smooth,type Vec} from '../geo'
import {P,rgb} from './mesh'

const vertex=/* glsl */`
#ifdef COPIES
attribute vec4 tint;
#else
attribute vec3 color;
#endif
uniform float clock;
uniform vec4 lights[5];
#ifdef ARTICULATED
 attribute float joint;
 uniform mat4 joints[16];
#endif
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float lamplight;
#include <morphtarget_pars_vertex>
void main(){
  vec3 transformed=position;
  #include <morphtarget_vertex>
  vec3 p=transformed;
  vec3 objectNormal=normal;
  #include <morphnormal_vertex>
  vec3 n=objectNormal;
  #ifdef ARTICULATED
    mat4 local=joints[int(joint)];
    p=(local*vec4(p,1.)).xyz;
    mat3 axes=mat3(local);
    n=axes*(n/vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])));
  #endif
  #ifdef USE_INSTANCING
    p=(instanceMatrix*vec4(p,1.)).xyz;
    mat3 basis=mat3(instanceMatrix);
    #ifdef COPIES
      // Inverse transpose for rotation followed by non-uniform scale.
      n/=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    #endif
    n=basis*n;
  #endif
  p=(modelMatrix*vec4(p,1.)).xyz;
  vUv=uv;
  #ifdef COPIES
    vColor=tint.rgb*(1.+position.y*tint.w);
  #else
    vColor=color;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vColor*=instanceColor;
  #endif
  #ifdef LILY
    // Same two ripples as the surface below each notched pad.
    p.xz+=.047*vec2(sin(clock*.84+p.x*.31),cos(clock*.47+p.z*.69));
    p.y+=.011*(sin(p.x*2.6-p.z*4.1-clock)+sin(p.z*5.9+p.x*1.1+clock*.81));
  #endif
  #if defined(LEAF) || defined(MEADOW)
    float bend=uv.y;
    #ifdef LEAF
      bend=uv.y>.5&&uv.x>.5?(1.-uv.y)*2.:fract(uv.y*2.);
    #endif
    float gust=sin(2.13*clock+p.x*.95-p.z*.59+sin(p.z*1.4+clock)*.8);
    float wind=sin(p.x*.36+p.z*.23+clock*1.43);
    #ifdef LEAF
      float a= (.043+.042*bend)*(.59*gust+wind);
    #else
      float a= (.035*bend)*(.64*gust+wind);
    #endif
    p+=vec3(a,.18*a,a*.55);
  #endif
  vP=p;
  vN=normalize(mat3(modelMatrix)*n);
  lamplight=0.;
  for(int i=0;i<5;i++){
    vec3 diff=p-lights[i].xyz;
    float r2=dot(diff,diff);
    lamplight+=lights[i].w*max(0.,1./(.38+r2)-.041)*(.59+.41*dot(vN,diff*(-inversesqrt(.01+r2))));
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const shared=/* glsl */`
uniform sampler2D paper;
uniform float clock,night,dusk,mist,room,drizzle,damp,atHelm,moonGlass;
uniform vec3 haze,skyTop,skyRim,sunDir,moonDir;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float fogAmount(vec3 p){
  float d=length(cameraPosition-p);
  float low=exp(-.29*max(p.y-.4,0.));
  float air=(.014+.017*mist+.004*dusk+.004*night)*(1.-.42*smoothstep(8.,13.,cameraPosition.y));
  float nearFog=(.057+.12*mist)*low*smoothstep(3.,19.,d);
  air+=drizzle*.011;
  return min(.98,1.-exp(-pow(max(d-2.6,0.)*air,1.57))+nearFog);
}
vec3 horizon(vec3 ray){
 float q=pow(max(0.,dot(ray,sunDir)),4.)*(1.-night);
 return haze+vec3(.36,.16,.024)*q;
}`
const frag=/* glsl */`
#if defined(SILL) || defined(GLAZE) || defined(SOIL) || defined(PETALS) || defined(PLANT) || (defined(PEARL) && defined(WINGS))
#define AT_WINDOW
uniform highp sampler2DShadow sillDepth;
uniform mat4 sillMatrix;
uniform vec3 sillDetail;
float localShade(vec3 w,vec3 N,float facing){
  // Width of one pixel in texture space and one in the scene, in metres.
  float dx=sillDetail.x,m=sillDetail.y;
  vec3 uv=(sillMatrix*vec4(w+N*m*.79,1.)).xyz*.5+.5;
  vec2 edge=abs(uv.xy-.5);
  float fade=1.-smoothstep(.423,.499,max(edge.x,edge.y));
  if(fade==0.||uv.z<=0.||uv.z>=1.)return 1.;
  uv.z-=m*(.46+1.08*(1.-facing))/6.;
  vec2 a=dx*vec2(1.17,.46),b=vec2(-a.y,a.x);
  float light=.22*texture(sillDepth,uv);
  light+=.195*(texture(sillDepth,uv+vec3(a,0.))+texture(sillDepth,uv-vec3(a,0.))
              +texture(sillDepth,uv+vec3(b,0.))+texture(sillDepth,uv-vec3(b,0.)));
  return mix(1.,light,fade);
}
#endif
#ifdef DOME
${archLight}
#endif
#ifdef BOOK
uniform sampler2D pageInk,oldInk;
uniform vec2 leafTurn;
uniform vec3 pins[5];
float stripShadow(vec2 p,vec3 a,vec3 b,float w){
 vec2 delta=b.xy-a.xy;
 float t=clamp(dot(p-a.xy,delta)/max(1.,dot(delta,delta)),0.,1.);
 vec3 joint=mix(a,b,t);
 float soft=1.4+.092*joint.z;
 return (1.-smoothstep(w-soft,w+soft,length(joint.xy-p)))*(.46-.00123*joint.z);
}
#endif
uniform sampler2D leaves,shadowField;
uniform vec3 moisture;
uniform vec3 direct,shade,earth;
uniform mat4 sunMatrix;
uniform vec2 texel;
uniform float veil;
uniform float nearTheWick;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float lamplight;
`+shared+/* glsl */`
float shadow(vec3 p,vec3 N){
 vec3 st=(sunMatrix*vec4(p+.033*N,1.)).xyz*.5+.5;
 if(max(abs(st.x-.5),abs(st.y-.5))>.497)return 1.;
 float bias=.00029+.00017*(1.-clamp(dot(N,sunDir),0.,1.));
 vec2 off=texel*1.03;
 vec2 J=vec2(sin(p.z+clock*.76),cos(p.x*1.24+clock*.66))*texel*.68;
 vec2 uv=st.xy+J;
 float z=st.z-bias;
 float f=step(z,texture2D(shadowField,uv).r)*.22;
 f+=step(z,texture2D(shadowField,uv+off*vec2(.91,-.45)).r)*.195;
 f+=step(z,texture2D(shadowField,uv+off*vec2(.45,.91)).r)*.195;
 f+=step(z,texture2D(shadowField,uv+off*vec2(-.91,.45)).r)*.195;
 f+=step(z,texture2D(shadowField,uv+off*vec2(-.45,-.91)).r)*.195;
 return f;
}
void main(){
  vec3 albedo=vColor;
  #if defined(LEAF) || defined(BARK) || defined(MEADOW)
   // Keep a small sight line through overhanging foliage as a boat
   // approaches the bank. This leaves the lake canopy intact on foot.
   if(atHelm>.5){
    vec3 sight=vP-cameraPosition;
    if(dot(sight,sight)<12.26)discard;
   }
  #endif
  #ifdef BOOK
    float panel=gl_FrontFacing?vUv.x:2.-vUv.x;
    // Both faces of the loose sheet, the right pad and the exposed left
    // page are four adjacent intervals. Back exchanges the two prints.
    bool forward=leafTurn.x>0.;
    bool back=leafTurn.x<0.;
    bool old=(forward&&(panel<1.||panel>=3.))||(back&&panel>=1.&&panel<3.);
    float inkU=panel;
    if(panel>=3.) inkU-=2.;
    else if(panel<1.&&(forward||back)) inkU+=2.;
    vec2 printUV=vec2(inkU/3.,vUv.y);
    albedo=old?texture2D(oldInk,printUV).rgb:texture2D(pageInk,printUV).rgb;
    if(panel>=2.&&(forward||back)){
      float outer=panel<3.?panel-2.:4.-panel;
      float along=panel<3.?leafTurn.y:1.-leafTurn.y;
      float pageShadow=1.-smoothstep(0.,.28+.56*abs(cos(along*3.14159)),outer);
      albedo*=1.-.26*sin(along*3.14159)*pageShadow;
    }
    if(panel>=2.&&panel<3.&&!old){
      vec2 p=vec2(3.+(panel-2.)*358.,240.5-vUv.y*481.);
      float a=max(stripShadow(p,pins[0],pins[1],17.),stripShadow(p,pins[1],pins[2],16.));
      float b=max(stripShadow(p,pins[2],pins[3],17.),stripShadow(p,pins[3],pins[4],19.));
      albedo*=1.-max(a,b)*vec3(1.,.84,.69);
    }
  #endif
  #ifdef LEAF
   vec4 blade=texture2D(leaves,vUv);
   if(blade.a<.38)discard;
   albedo*=blade.r*1.16;
  #endif
  vec3 ray=normalize(vP-cameraPosition);
  vec3 N=normalize(vN);
  vec3 w=vP;
  #if !defined(LEAF) && !defined(MEADOW)
   if(dot(ray,N)>0.)N=-N;
  #endif
  vec2 uv=w.xz+vec2(w.y*.43,w.y*.87);
  vec3 stain=texture2D(paper,uv*.193).rgb-.5;
  vec3 tooth=texture2D(paper,uv*1.295).rgb-.5;
  #ifdef BANK
    float pigment=dot(stain,vec3(.45,.24,.12))+dot(tooth,vec3(.16,.14,.075));
    albedo*=1.+pigment;
    float line=smoothstep(-.14,.06,w.y);
    albedo=mix(albedo*vec3(.5,1.08,1.07),albedo,line);
  #elif defined(BARK)
    vec2 G=vec2((w.x+w.z*.81)*.94+sin(w.y*1.8+w.x)*.084,w.y*.12);
    float grain=texture2D(paper,G+stain.rg*.04).g;
    albedo*=.72+grain*.61+stain.r*.32+tooth.g*.14;
  #elif defined(HOUSE)
    vec2 wood=vec2(w.x*.21+w.z*.23,w.y*1.3);
    float fibre=texture2D(paper,wood+stain.rg*.025).g-.5;
    albedo*=1.+stain.r*.18+stain.b*.14+tooth.g*.144+fibre*.206;
  #elif defined(GLAZE)
    albedo*=1.+stain.r*.29+tooth.r*.23+sin(417.*w.y+stain.g*2.)*.036;
  #elif defined(SOIL)
    float d=length(fract(vUv)-.5);
    float m=moisture[int(floor(vUv.x))];
    float wet=(1.-smoothstep(.01,.19,d+tooth.g*.13-m*.54))*step(.02,m);
    albedo*=mix(.54,1.,smoothstep(.0,.151,d))*(1.+tooth.r*.62+stain.r*.38);
    albedo*=mix(vec3(1.),vec3(.36,.42,.51),wet);
  #else
    albedo*=1.+stain.r*.19+stain.g*.23+tooth.r*.05;
  #endif
  float facing=clamp(dot(N,sunDir),0.,1.);
  float skyLight=clamp(N.y*.54+.50,.02,1.);
  float vis=shadow(w,N);
  float b=sin(uv.y+clock*.51);
  vec2 dp=(w.xz-w.y*sunDir.xz/max(.3,sunDir.y))*.069;
  float wind=texture2D(paper,dp+.018*vec2(b,cos(clock*.33+dp.x*12.))).r;
  float dapple=1.-(.54+.24*mist)*smoothstep(.49,.73,wind);
  vis*=dapple;
  #ifdef AT_WINDOW
    float local=1.;
    if(sillDetail.x>0.){
      local=localShade(w,N,facing);
      // Golden light reflected off the glazing reaches the little ledge
      // even where the overhead bars have screened the direct beam.
      #ifdef SILL
        vis=max(vis,.68*dapple);
      #endif
      #if defined(PETALS) || defined(PLANT)
        vis*=.24+.76*local;
      #else
        vis*=local;
      #endif
    }
  #endif
  vec3 lit=mix(earth,shade,skyLight)+direct*vis*facing;
  #if defined(LEAF) || defined(MEADOW)
    float back=pow(max(dot(ray,sunDir),0.),3.);
    lit+=direct*(.18+.18*back)*(.41+.59*vis);
    lit+=vis*vec3(.61,.27,.02)*back*(1.-night);
    albedo=mix(albedo,albedo*vec3(.48,.73,1.34),.7*(1.-vis));
  #endif
  #ifdef INSIDE
    lit=vec3(.41,.32,.28)+shade*.37+direct*vec3(.62,.48,.46)*vis*facing;
  #endif
  #ifdef DOME
    vec3 lowRay=eveningRay();
    float lightAtDusk=westWindow(w,lowRay)*(1.-.87*drizzle);
    vec3 toward=normalize(lowRay);
    float nearSun=max(.0,dot(N,toward));
    float cool=smoothstep(.51,.964,ridge);
    lit=mix(lit,lit*vec3(.196,.382,.826)+vec3(.02,.023,.064),cool);
    lit+=vec3(1.249,.516,.138)*(.26+.74*nearSun)*lightAtDusk;
    lit+=vec3(.304,.094,.023)*dusk*(1.-cool)*(.24+.76*nearSun);
  #endif
  #ifdef UNDER
    lit=vec3(.097,.197,.358)+vec3(.07,.438,.47)*(.14+.51*skyLight)*(.52+.48*abs(N.z));
  #endif
  vec3 col=albedo*lit;
  #ifdef GLAZE
    float shine=pow(max(dot(reflect(ray,N),sunDir),0.),20.);
    col+=vec3(.18,.15,.112)*vis*shine+.071*shade*pow(1.-abs(dot(ray,N)),2.);
  #elif defined(SOIL)
    col+=vec3(.12,.183,.21)*wet*pow(max(dot(reflect(ray,N),sunDir),0.),7.);
  #endif
  #ifdef PIERCED
    // Cut metal screens the paper. Keep its silhouette even close to the wick.
    col+=min(.19,lamplight)*(vec3(.079,.034,.009)+albedo*vec3(.71,.32,.12));
  #elif defined(BRASS)
    col+=min(1.44,lamplight)*(vec3(.068,.025,.005)+albedo*vec3(1.32,.72,.42));
  #elif defined(DOME)
    col+=lamplight*mix(.42,.88,smoothstep(.473,.886,ridge))*(vec3(.16,.048,.009)+albedo*vec3(1.45,.67,.22));
  #elif defined(VELVET)
    col+=lamplight*mix(.43,1.,room)*(vec3(.16,.048,.009)+albedo*vec3(1.45,.67,.22));
  #else
    col+=lamplight*(vec3(.16,.048,.009)+albedo*vec3(1.45,.67,.22));
  #endif
  #ifdef VELVET
    // Grazing light along the sleeping cat's coat picks up the mantel.
    float warm=pow(max(0.,1.-abs(dot(ray,N))),2.8);
    float tufts=smoothstep(-.39,.32,tooth.g+stain.r*.56);
    col+=warm*(.45+.55*tufts)*(.18+.82*skyLight)*(.14+lamplight*.61)*vec3(.42,.166,.096);
  #endif
  #ifdef DOME
    float burnish=pow(max(.0,dot(reflect(ray,N),toward)),16.);
    float edge=pow(1.-abs(dot(N,ray)),3.);
    col+=vec3(1.12,.61,.161)*lightAtDusk*(burnish*.69+edge*.176+.023);
    col+=vec3(.112,.194,.336)*smoothstep(.58,1.,ridge)*edge*skyLight;
  #endif
  #ifdef GLOW
    col=mix(vec3(1.,.52,.12),albedo,.42)*(.99+.82*night+.28*room+.023*sin(clock*5.6+3.*vP.x));
  #endif
  #ifdef WINDOW
    // Keep the painted top-to-bottom tint in the Blender window panes.
    // Beyond the leaded glass, light returns from a little way inside.
    vec3 reflection=reflect(ray,N);
    vec3 inward=w+ray*.72;
    vec2 roomPlane=vec2(inward.x+.37*inward.z,inward.y);
    vec2 glass=texture2D(paper,roomPlane*.213).rg;
    vec2 reflected=texture2D(paper,reflection.xy*.44+reflection.z*.34+w.xz*.037).gb;
    float sky=smoothstep(-.27,.18,reflection.y+.35*reflected.x-.245);
    float litPane=smoothstep(.32,.89,night+dusk*.61+glass.r*.36-.13);
    float tint=.78+.43*glass.g+.12*tooth.g;
    vec3 through=mix(albedo,vec3(1.07,.525,.104),.25)*tint;
    vec3 reflectedLight=mix(vec3(.054,.18,.153),skyRim,sky)*(.35+reflected.y*.39);
    col=through*mix(.53,1.66,litPane)+reflectedLight*(1.-.87*night)*(.42+.58*pow(1.-abs(dot(ray,N)),2.));
    col+=vec3(.32,.14,.02)*pow(max(0.,dot(reflection,sunDir)),11.)*vis*(1.-night);
  #endif
  #ifdef LAMP
    // Thin painted paper around a flame. Work in the plane of the actual
    // hexagonal face so the hot core stays behind its brass muntins.
    bool smallLamp=w.x>2.5;
    vec3 center=smallLamp?vec3(3.4,1.986,1.11):vec3(sign(w.x)*1.205,3.04,sign(w.z)*5.);
    vec3 local=(w-center)/(smallLamp?.579:.95);
    float index=smallLamp?4.:step(0.,-w.x)+step(0.,-w.z)*2.;
    float stage=night+.56*dusk;
    float kindle=smoothstep(.26+.058*index,.52+.065*index,stage);
    float t=clock*4.3+index*2.59;
    float wick=sin(t*.813+sin(t*1.354))*.14+.073*sin(t*1.7);
    float side=dot(local.xz,N.zx*vec2(1.,-1.))/.115;
    float h=local.y/.209;
    // Both round paper shades stand south of the last bridge lamp.
    // Their UVs wrap the cylinder in one turn, with a seam at +Z.
    bool wheel=w.z>10.;
    if(wheel){
      float angle=6.283185*vUv.x;
      side=1.21*dot(ray.xz,vec2(cos(angle),-sin(angle)));
      h=2.*vUv.y-1.;
    }
    vec2 core=vec2(side-.14*wick-.051*sin(t*.76)*h,h+.161-.20*wick);
    if(wheel)core.y+=.69*ray.y;
    float heat=exp(-dot(core*vec2(.83,1.38),core)*1.74);
    float edge=1.-.24*side*side-.42*h*h;
    float fiber=.068*sin(w.y*181.)+.27*tooth.r+.34*stain.g;
    vec3 glass=mix(vec3(.70,.161,.019),vec3(1.48,.619,.103),edge);
    glass+=vec3(1.43,1.01,.416)*heat*(.76+wick);
    glass*=.92+fiber*.46;
    col=mix(col*.43+glass*(.392+.09*N.y),glass*(.77+wick*.15),.09+.91*kindle);
    if(wheel){
      float taper=1.-.24*h;
      float hot=exp(-dot(core*vec2(3.12/taper,1.92),core));
      col=mix(.11*col+glass*.446,glass*.682,kindle);
      col+=vec3(1.52,.761,.28)*hot*(.81+.65*wick);
    }
  #endif
  #ifdef TOKEN
    // A long rectangular reflection at the window crosses each bevel.
    vec3 r=reflect(ray,N);
    float pane=pow(max(dot(r,normalize(vec3(-.84,.42,.24))),0.),13.);
    float rim=pow(max(0.,1.-abs(dot(N,ray))),2.6);
    float gilded=smoothstep(.085,.34,max(albedo.r,albedo.g));
    float flash=pow(max(0.,dot(r,normalize(vec3(.29,.54,.73)))),51.);
    vec3 grey=vec3(.54,.47,.38);
    col=mix(.66*col+albedo*.27,col*.59+albedo*grey,gilded);
    col+=gilded*(albedo+.19)*(.57*pane+.43*rim+.38*flash);
    col*=1.+.137*tooth.g;
  #endif
  #ifdef ENAMEL
    // Keep the slate pupil, brass ring, star and catchlight distinct.
    col=albedo*vec3(1.21,.94,.81)*(.61+.28*max(0.,dot(-ray,N)));
    col+=smoothstep(.47,.88,albedo.g)*vec3(.64,.45,.23);
  #endif
  #ifdef KRAFT
    float front=abs(dot(N,ray));
    col=col*.53+albedo*mix(vec3(.77,.59,.44),vec3(.49,.56,.66),night)*(.29+.81*front);
  #endif
  #if defined(PEARL) && defined(PETALS)
    col+=albedo*vec3(.26,.56,.94)*night*(.88+.12*sin(clock*1.7));
  #elif defined(PEARL)
    col+=albedo*vec3(.51,1.03,1.44)*night*(.83+.17*sin(clock*1.7));
  #endif
  #if defined(PETALS) || defined(PLANT) || defined(LILY)
    // Transmitted sunlight keeps the thin leaves distinct in the shade
    // of the sill. The flower opens toward the warm panes of the library.
    col+=albedo*(vec3(.25,.26,.18)+direct*(.19*max(dot(-N,sunDir),0.)))*(.96-.55*night);
    #ifdef PETALS
      col+=albedo*.19*pow(1.-abs(dot(N,ray)),2.);
    #endif
  #endif
  #ifdef WINGS
    float angle=abs(dot(ray,N));
    col+=albedo*(vec3(.43,.63,.71)+vec3(.01,.23,.4)*angle);
  #endif
  #ifdef AT_WINDOW
    if(sillDetail.x>0.){
      #ifdef PETALS
        // Light scatters through the corolla. The walls of the pot
        // take a much denser shadow than the rim of an open petal.
        col*=mix(vec3(.925,.842,.899),vec3(1.),local);
      #else
        col*=mix(vec3(.77,.81,.89),vec3(1.),local);
      #endif
      #ifdef SILL
        float glint=pow(max(0.,dot(reflect(ray,N),sunDir)),18.);
        col+=vec3(.33,.267,.148)*glint*vis;
      #endif
    }
  #endif
  #ifdef SILK
    float nap=pow(1.-min(abs(dot(ray,N)),1.),2.5);
    vec3 radiant=col*.34+albedo*vec3(1.075,.86,.48)*(.92+.32*night+.53*nap);
    #ifdef GUIDE
      // Up against the lamp the warm rim picks out the hairs and the
      // windows between the veins. Preserve the dark marks under the wing.
      vec3 warm=mix(vec3(.563,.431,.273),vec3(.382,.288,.197),night);
      vec3 scales=albedo*warm*(1.+.32*nap)+.057*min(col,vec3(1.,.74,.45));
      col=mix(radiant,scales,nearTheWick);
    #else
      col=radiant;
    #endif
  #endif
  #ifdef FEATHER
    col+=albedo*vec3(.52,.47,.43)*(1.-.71*night);
  #endif
  #ifdef WET
    col+=vec3(.094,.28,.34)*(.68+.32*sin(clock*11.+w.y*43.));
  #endif
  #ifdef PALE
    col=vec3(.61,1.34,1.52);
  #endif
  #ifdef BANK
    // Still water gathers in hollows in the dirt. Sample the same pigment
    // noise as the path and return more sky at a glancing angle.
    float wetPatch=smoothstep(.085,.236,stain.r+tooth.r*.093+stain.g*.27);
    float gloss=wetPatch*smoothstep(.76,.94,N.y)*damp;
    float incidence=1.-clamp(dot(N,-ray),0.,1.);
    col*=1.-damp*.13;
    col=mix(col,skyRim*.66+vec3(.052,.094,.134),gloss*(.15+.57*incidence*incidence));
    col+=vec3(.41,.24,.12)*gloss*lamplight;
  #endif
  float f=fogAmount(w);
  #ifdef INSIDE
    f*=.06;
  #endif
  // A blue glass lens tints only the pool of light at your feet.
  if(moonGlass>.5){
   float bluePool=1.-smoothstep(.6,3.4,length(vP-cameraPosition));
   col+=bluePool*min(1.,lamplight)*vec3(-.115,.144,.129);
  }
  #ifdef GEODE
    float rim=pow(1.-max(0.,min(1.,abs(dot(N,ray)))),2.);
    col=albedo*(.417+.248*skyLight+rim*.711)+vec3(.003,.047,.076);
  #endif
  #ifdef SKIFF
   col+=albedo*(.31-.13*night);
  #endif
  col=mix(col,horizon(ray),f);
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <colorspace_fragment>
}`
const skyFragment=/* glsl */`
varying vec3 vp;`+shared+/* glsl */`
void main(){
 vec3 r=normalize(vp-cameraPosition);
 float h=clamp(r.y,0.,1.);
 vec3 c=mix(skyRim,skyTop,pow(h,.54));
 float s=max(dot(r,sunDir),0.);
 float m=max(dot(r,moonDir),0.);
 float stars=0.;
 vec2 st=r.xz/(abs(r.y)+.5);
 for(int i=0;i<2;i++){
  vec2 tile=(st+float(i)*.53)*mix(95.,165.,float(i));
  float a=hash(floor(tile));
  stars+=step(.975,a)*(1.-smoothstep(.01,.096,length(fract(tile)-.5)))*(.76+.24*cos(clock*1.45+a*325.));
 }
 // The river's pale sweep continues across the night sky. Sample on the
 // sphere so that the sky stays fixed as the brass scope turns beneath it.
 vec2 dust=vec2(dot(r,vec3(.814,-.574,-.067)),dot(r,vec3(.48,.69,.54)));
 vec2 cloud=texture2D(paper,dust*.51).rg;
 vec2 veil=texture2D(paper,st*.67+cloud*.087).gb;
 float band=abs(dust.y+.19*cloud.x-.21);
 float nebula=exp(-band*band*10.)*smoothstep(.16,.78,.44*veil.x+.56*cloud.x);
 c+=night*smoothstep(.13,.54,h)*nebula*mix(vec3(.028,.069,.124),vec3(.18,.073,.15),veil.y);
 c+=stars*vec3(1.46,1.67,1.9)*smoothstep(.035,.26,h)*night;
 c+=vec3(1.27,.64,.23)*pow(s,10.)*(1.-night);
 c+=vec3(1.94,1.57,.64)*smoothstep(.9978,.9986,s)*(1.-night);
 float moon=smoothstep(.9987,.99905,m);
 vec2 lunar=(r.xy-moonDir.xy)*7.3;
 float mare=texture2D(paper,lunar).r*.63+texture2D(paper,lunar*.318).g*.37;
 float alb=1.18-.42*smoothstep(.47,.671,mare)-.28*length(lunar);
 c+=vec3(.4,.57,.94)*pow(m,42.)*night*.31+moon*vec3(1.15,1.13,1.28)*night*alb;
 vec2 uv=r.xz/max(.095,h+.062)*.077;
 float clouds=texture2D(paper,uv+vec2(clock*.00076,0.)).r*.77+texture2D(paper,uv*2.+.41).g*.23;
 c=mix(c,mix(vec3(1.12,.92,.72),vec3(.082,.09,.19),night)+vec3(.15,-.12,-.21)*dusk,smoothstep(.55,.69,clouds)*smoothstep(.03,.3,h)*(.7-.39*night));
 vec3 grey=mix(vec3(.42,.504,.579),vec3(.042,.064,.147),night);
 float cloudCover=drizzle*(.79+.17*smoothstep(.18,.83,clouds));
 c=mix(c,grey*(.56+.74*clouds),cloudCover);
 gl_FragColor=vec4(mix(horizon(r),c,smoothstep(-.08,.17,h)),1.);
 #include <colorspace_fragment>
}`
export type Season={day:number;mist:number;inside:boolean}
export const shadeSource=shared
const stop=(day:number,a:string,b:string,c:string)=>day<.5?rgb(a).lerp(rgb(b),day*2):rgb(b).lerp(rgb(c),(day-.5)*2)
export class Painter{
 regions=new Visibility()
 light=P(-.69,.78,.39).normalize()
 uniforms={
  ...domeUniforms(),
  nearTheWick:{value:0},moonGlass:{value:0},atHelm:{value:0},drizzle:{value:0},damp:{value:0},
  sunMatrix:{value:new T.Matrix4()},shadowField:{value:null as T.DepthTexture|null},
  sillDepth:{value:blank},sillMatrix:{value:new T.Matrix4()},sillDetail:{value:P()},
  sunDir:{value:this.light},moonDir:{value:P(.35,.27,-1).normalize()},texel:{value:new T.Vector2()},
  lights:{value:Array.from({length:5},()=>new T.Vector4(0,0,0,0))},
  paper:{value:pigment()},leaves:{value:leafPrint()},
  clock:{value:0},night:{value:0},dusk:{value:0},mist:{value:0},room:{value:0},veil:{value:1},
  launches:{value:[P(),P(),P()]},
  moisture:{value:P()},
  shade:{value:rgb('#b5c5f7')},earth:{value:rgb('#f4ccb3')},direct:{value:rgb('#ffddab')},
  haze:{value:rgb('#ffe2bc')},skyTop:{value:rgb('#69c9e0')},skyRim:{value:rgb('#ffdaa5')},
 }
 depth?:T.WebGLRenderTarget
 sunCam=new T.OrthographicCamera(-42,42,43,-43,1,148)
 depthMat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 sky:T.Mesh
 lamps: {p:T.Vector3,power:number,indoor:boolean}[]=[]
 materials:Record<string,T.ShaderMaterial>={}
 constructor(public scene:T.Scene){
  this.sky=new T.Mesh(new T.SphereGeometry(176,36,18),new T.ShaderMaterial({
   uniforms:this.uniforms,side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 vp;void main(){vp=position+cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(vp,1.);}',
   fragmentShader:skyFragment
  }))
  this.sky.name='The changing sky';this.sky.renderOrder=330;this.sky.frustumCulled=false
  scene.add(this.sky)
  this.sunCam.position.copy(this.light).multiplyScalar(76).add(P(0,1,-9))
  this.sunCam.lookAt(0,1,-9);this.sunCam.updateMatrixWorld()
  this.uniforms.sunMatrix.value.multiplyMatrices(this.sunCam.projectionMatrix,this.sunCam.matrixWorldInverse)
  this.time(0,{day:0,mist:0,inside:false},P())
 }
 ink(name='PLAIN',windowDetail=false){
  if(windowDetail)name+=' SILL'
  if(!this.materials[name]){
   const defs=Object.fromEntries(name.split(' ').map(k=>[k,1]))
   const m=new T.ShaderMaterial({defines:defs,uniforms:this.uniforms,vertexShader:vertex,fragmentShader:frag,side:T.DoubleSide})
   m.name='Pigment · '+name
   this.materials[name]=m
  }
  return this.materials[name]
 }
 lamp(p:Vec,power:number,indoor=false){const v={p:P(...p),power,indoor};this.lamps.push(v);return v}
 time(t:number,{day:d,mist,inside}:Season,eye:T.Vector3,forward?:T.Vector3){
  const u=this.uniforms,f=1-Math.abs(2*d-1),night=smooth(.43,1,d)
  u.ridge.value=d;u.clock.value=t;u.night.value=night;u.dusk.value=f;u.mist.value=mist;u.room.value=inside?1:0
  u.direct.value.copy(stop(d,'#ffe6b2','#ffb071','#8eabf3')).multiplyScalar(mix(1.77,.51,night)*(1-mist*.25))
  u.shade.value.copy(stop(d,'#bdcaef','#c19cd3','#819dea')).multiplyScalar(mix(.56,.232,night))
  u.earth.value.copy(stop(d,'#d3a58b','#b67670','#7868ac')).multiplyScalar(mix(.51,.21,night))
  u.haze.value.copy(stop(d,'#adc9d6','#e3a2a0','#343e70')).lerp(rgb('#55939c'),mist*.76*(1-night))
  u.skyTop.value.copy(stop(d,'#5ca7d7','#8c7cb9','#0e1a45'))
  u.skyRim.value.copy(stop(d,'#ffe8ba','#ffc493','#465b97'))
  const clouds=u.drizzle.value
  if(clouds>0){
   const weight=inside?.39:1
   u.direct.value.multiplyScalar(1-.69*clouds*weight)
   u.shade.value.multiplyScalar(1+.16*clouds*weight)
   u.haze.value.lerp(stop(d,'#87a1b6','#918b9b','#334562'),clouds*.78)
   u.skyRim.value.lerp(stop(d,'#9fb9c9','#aaa3b0','#455679'),clouds*.93)
  }
  // A lamp just behind the eye can still light the path. Further back
  // it should yield its slot to a visible lantern across the brook.
  const nearest=this.lamps.filter(l=>l.indoor===inside&&l.power>0).map(l=>{
   const behind=forward&&!inside?eye.dot(forward)-l.p.dot(forward):0
   return {l,reach:l.p.distanceTo(eye)+Math.max(0,behind-1.34)*2.4}
  }).sort((a,b)=>a.reach-b.reach)
  for(let i=0;i<5;i++){
   const slot=nearest[i],v=u.lights.value[i]
   if(!slot){v.w=0;continue}
   const {l,reach}=slot
   const fade=inside||!nearest[5]?1:smooth(0,.62,nearest[5].reach-reach)
   v.set(l.p.x,l.p.y,l.p.z,l.power*fade*(inside?1.07:.49+night*.85)*(.972+.026*Math.sin(7*t+l.p.x+2.*l.p.z)))
  }
 }
 bake(render:T.WebGLRenderer,res:number){
  if(this.depth?.width!==res){
   this.depth?.dispose()
   this.depth=new T.WebGLRenderTarget(res,res,{format:T.RedFormat,depthTexture:new T.DepthTexture(res,res,T.UnsignedShortType)})
  }
  this.regions.sunlight()
  const hide:T.Object3D[]=[]
  this.scene.traverseVisible(ob=>{if((ob as T.Mesh).isMesh&&!ob.castShadow||(ob as T.Points).isPoints||(ob as T.Sprite).isSprite||(ob as T.Line).isLine)hide.push(ob)})
  for(const ob of hide)ob.visible=false
  const target=render.getRenderTarget()
  this.scene.overrideMaterial=this.depthMat
  render.setRenderTarget(this.depth);render.clear();render.render(this.scene,this.sunCam)
  this.scene.overrideMaterial=null;render.setRenderTarget(target)
  this.uniforms.shadowField.value=this.depth.depthTexture;this.uniforms.texel.value.setScalar(1/res)
  for(const ob of hide)ob.visible=true
 }
}

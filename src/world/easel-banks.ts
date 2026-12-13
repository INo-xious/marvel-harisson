import * as T from 'three'
import { clamp, mix, random, type Pair } from '../geo'
import { Brush, P, rgb, type Paint } from './mesh'
import { bark, brass, cut, group, ink, leaf, light, stripe, stud, teal } from './easel-carving'
import type { Varnish } from './easel-ink'

const {sin,cos,PI}=Math
export const tide=(y:number)=>.059-.346*(y+.037)

export function distance(parent:T.Object3D,paint:Varnish) {
  const r=random(18781),b=new Brush(),horizon=-.035
  const sky=group(parent,'Clouds over the ridge')
  b.face(P(-.415,-.066,.031),P(.415,-.066,.031),P(.415,.269,.031),P(-.415,.269,.031),'#faefe1','#fff')
  const plane=b.end(paint.pieces.sky.mat,sky,'The open sky',false)!
  const sun=group(sky,'Gilded sun',.052,.135,.034)
  stud(b,'#ffdf83',0,0,.001,.038,56,.002)
  stud(b,rgb('#fff3ac',1.53),0,0,.002,.033,56,.002)
  for(let j=0;j<22;j++){
    const a=j*PI/11
    const x=cos(a),y=sin(a)
    b.bar(j%2?light:'#ffe1af',P(x*.041,y*.041,0),P(x*(j%2?.046:.05),y*(j%2?.046:.05),0),.0016)
  }
  b.end(paint.fixed,sun,'Embossed disk',false)
  const clouds=group(sky,'Thin clouds')
  function cloud(x:number,y:number,z:number,size:number,shade:string) {
    const shape:Pair[]=[[-1,-.034],[-.78,.014],[-.62,.118],[-.42,.135],[-.27,.184],[-.136,.19],[.014,.143],[.23,.174],[.43,.131],[.628,.083],[.769,.079],[1,.007],[.72,-.016],[.653,-.044],[.482,-.058],[.136,-.04],[-.12,-.1],[-.46,-.112],[-.745,-.061]]
    cut(b,shade,z,.001,shape.map(([u,v])=>[x+size*u,y+size*v]))
    b.face(P(x-.45*size,y-.037*size,z+.001),P(x+.52*size,y-.074*size,z+.001),P(x+.792*size,y-.014*size,z+.001),null,'#dec0a6')
  }
  for(const [x,y,w] of [[.122,.203,.062],[-.101,.154,.071],[.262,.141,.026],[-.063,.138,.043],[.357,.211,.108],[-.039,.224,.052],[.108,.083,.079],[-.156,.105,.09]]){
    cloud(x,y,.037,w,r.pick(['#ffd9ab','#ffedc9','#fff4db']))
  }
  b.end(paint.fixed,clouds,'Cut-paper wisps',false)
  function ridge(z:number,outline:Pair[],c:string,upper:string) {
    for(let i=0;i<outline.length-1;i++) {
      const [x,y]=outline[i],[u,v]=outline[i+1]
      const a=P(x,horizon,z),d=P(u,horizon,z)
      b.face(a,d,P(u,v,z),P(x,y,z),c,rgb(upper,r.range(.88,1.12)))
      b.face(P(x,y,z),P(u,v,z),P(u,v,z-.004),P(x,y,z-.004),upper)
    }
  }
  ridge(.041,[[-.411,.08],[-.282,.103],[-.161,.071],[-.12,.083],[-.063,.114],[-.046,.102],[-.028,.091],[.011,.061],[.082,.041],[.128,.061],[.187,.109],[.28,.074],[.365,.114],[.415,.098]],'#eebb8c','#a6959a')
  cut(b,'#ffe5c6',.0418,0,[[-.095,.096],[-.063,.114],[-.028,.091],[-.061,.101],[-.062,.096],[-.071,.104]])
  cut(b,'#d6968a',.0415,0,[[-.063,.114],[-.073,.091],[-.062,.063],[-.089,.021],[.04,.004],[.011,.061],[-.03,.092]])
  ridge(.048,[[-.412,.109],[-.221,.121],[-.155,.097],[-.081,.052],[-.036,.046],[.007,.019],[.086,.061],[.14,.069],[.191,.04],[.291,.071],[.375,.05],[.41,.081]],'#ccb494','#6d8792')
  ridge(.053,[[-.413,.011],[-.272,.065],[-.109,.05],[.017,.011],[.086,.031],[.21,.026],[.27,.035],[.337,.007],[.401,.046]],'#95a16f','#476967')
  for(let j=0;j<124;j++){
    const x=r.range(-.395,.395)
    const h=.007+.033*clamp(Math.abs(x)*4.62)+.009*sin(x*67)
    const w=r.range(.003,.015),y=h+r.range(-.011,.023)
    b.face(P(x-w,y-.035,.055),P(x+w,y-.035,.055),P(x,y,.055),null,'#708158',r.pick(['#577559','#385763','#5c735d']))
  }
  // The other side of the valley disappears behind the nearer buildings.
  for(const [x,y,s] of [[.1,-.022,.033],[.142,-.014,.052],[.185,-.023,.046],[.041,-.033,.035],[-.153,-.032,.056]]){
    b.box('#deb97d',x,y+s*.31,.06,s,.7*s,.008)
    cut(b,r.pick(['#b36143','#693735','#73443c']),.065,.004,[[x-.65*s,y+.62*s],[x-.41*s,y+s],[x+.41*s,y+s],[x+.61*s,y+.62*s]])
    for(const u of [-.23,.23])b.box('#755145',x+s*u,y+s*.37,.065,s*.182,s*.238,.003)
  }
  const hills=b.end(paint.detail('sky'),parent,'Three ridges and the far shore',false)!
  return {plane,sun,clouds,hills}
}

export function brook(parent:T.Object3D,paint:Varnish){
  const b=new Brush(),r=random(66457)
  const y=-.263,h=-.031
  const z=tide
  b.face(P(-.404,y,z(y)),P(.404,y,z(y)),P(.404,h,z(h)),P(-.404,h,z(h)),'#a3bad2','#fff6dd')
  function glint(b:Brush,c:Paint,x:number,y:number,w:number,h:number,dz:number){
    b.face(P(x-w,y,z(y)+dz),P(x-.19*w,y-h,z(y-h)+dz),P(x+w,y,z(y)+dz),P(x+.09*w,y+h,z(y+h)+dz),c)
  }
  for(let i=0;i<166;i++){
    const x=r.range(-.39,.39),y=r.range(-.25,-.052)
    glint(b,rgb('#fff',r.range(.44,1.55)),x,y,r.range(.006,.042),r.range(.0006,.004),.0011)
  }
  for(const s of [-1,1]){
    for(let i=0;i<26;i++){
      const x=s*r.range(.138,.378),y=r.range(-.175,-.096)
      glint(b,rgb('#9ba5c6',r.range(.56,.97)),x,y,r.range(.013,.055),r.range(.001,.0045),.0016)
    }
  }
  // A broken reflection of the arc. Each facet follows the sloping surface.
  for(let i=0;i<90;i++){
    const a=r.range(.07,PI-.07),y=-.104-.064*sin(a)+r.range(-.005,.012)
    glint(b,r.pick(['#8a8194','#786c75','#989296']),-.042+.17*cos(a),y,r.range(.003,.024),r.range(.0006,.0028),.0022)
  }
  const plane=b.end(paint.pieces.water.mat,parent,'Water and its currents',false)!
  const glints=group(parent,'Sun on the water')
  for(let i=0;i<72;i++){
    const y=r.range(-.245,-.069)
    const x=.047+r.range(-1,1)*(.013-.183*y)
    glint(b,r.pick(['#ffcc69',light,'#ff9363']),x,y,r.range(.003,.024),r.range(.0007,.0021),.0034)
  }
  for(let j=0;j<12;j++)glint(b,'#e0d199',r.range(-.3,.225),r.range(-.242,-.095),r.range(.005,.021),.0011,.002)
  b.end(paint.gilt,glints,'Short strokes of gold leaf',false)
  return {plane,glints}
}

function bloom(b:Brush,x:number,y:number,z:number,r:number,c:Paint,n=5){
  for(let i=0;i<n;i++){
    const a=i*2*PI/n
    leaf(b,c,x,y,z,cos(a)*r,sin(a)*r,r*.26,r*.23)
  }
  b.rock('#f7ac4e',x,y,z+.0018,.26*r,.26*r,.18*r)
}

export function banks(parent:T.Object3D,paint:Varnish){
  const b=new Brush(),r=random(95)
  for(const s of [-1,1]){
    const c=s<0?'#3a4b4a':'#526148'
    cut(b,c,.105,.037,[[s*.406,.016],[s*.31,.021],[s*.204,-.029],[s*.132,-.099],[s*.228,-.129],[s*.396,-.171]])
    cut(b,'#929758',.107,.008,[[s*.406,.021],[s*.267,-.003],[s*.166,-.043],[s*.135,-.094],[s*.236,-.072],[s*.31,-.109],[s*.409,-.132]])
    for(let i=0;i<26;i++){
      const x=r.range(.16,.382),y=-.095-(x-.16)*.25
      b.rock(r.pick(['#836650','#936b4e','#454745','#51716a','#987454']),s*x,y,.115,r.range(.009,.035),r.range(.006,.022),.012,[0,0,r.range(-.42,.42)],-1,.713)
    }
    for(let i=0;i<80;i++){
      const x=r.range(.16,.396),y=r.range(-.075,-.027)
      b.rock(r.pick(['#78873c','#a49634','#485e34','#bbac4b']),s*x,y,.118,.012,.009,.011,[0,0,r.range(-.49,.45)],0,.41)
    }
    for(let j=0;j<42;j++){
      const x=s*r.range(.198,.389),y=r.range(-.116,-.054)
      bloom(b,x,y,.139,r.range(.003,.008),r.pick(['#eb6446','#fcab31','#fff0bf','#f78291']))
    }
    // Shade the two corners of the lithograph with arrowhead leaves.
    for(let i=0;i<43;i++){
      const t=r.next(),x=.392-.162*t,y=-.256+.081*(1-t)**3,z=.163+.004*r.next()
      const angle=r.range(-.38,2.16)+.51*(1-t)
      const h=r.range(.022,.079)
      if(y+h*sin(angle)<-.255)continue
      leaf(b,r.pick(['#275756','#18403f','#1e6663','#3e8767','#99ab4c']),x*s,y,z,-s*h*cos(angle),h*sin(angle),h*.24,.007)
      if(r.next()>.71)bloom(b,s*x,y+.012,z+.008,.009,r.pick(['#ffe7be','#d94d46']))
    }
    for(let j=0;j<9;j++){
      const x=r.range(.31,.381),y=r.range(-.187,-.138)
      b.bar('#8d793d',P(s*x,-.24,.153),P(s*(x-.014),y,.151),.002)
      b.rock(r.pick(['#cb7640','#e99633','#b8662d']),s*(x-.014),y,.153,.0035,.011,.005,[0,0,.24*s])
    }
  }
  for(const [x,y,d] of [[-.225,-.179,.019],[-.184,-.208,.012],[-.261,-.19,.02],[.243,-.212,.015],[.207,-.229,.012],[.252,-.184,.018]]){
    const z=tide(y)+.008
    b.rock('#1f5656',x,y-.002,z-.001,d,.38*d,.003,undefined,1)
    b.rock('#92ae4b',x,y,z,d,.38*d,.003,undefined,1)
    b.face(P(x,y,z+.004),P(x+d*.95,y-.004,z+.004),P(x+d*.43,y-.008,z+.005),null,teal)
    if(d>.016)bloom(b,x-.003,y+.004,z+.008,.014,'#ffc3ac',7)
  }
  return b.end(paint.detail('water'),parent,'Cattails, water lilies and painted stones',false)!
}

export function willow(parent:T.Object3D,paint:Varnish){
  const b=new Brush(),r=random(348546)
  const stalk=[P(-.286,-.105,.124),P(-.303,-.056,.129),P(-.307,-.017,.137),P(-.292,.027,.136),P(-.269,.069,.142),P(-.271,.119,.137),P(-.311,.211,.135)]
  b.limb(bark,stalk,[.028,.023,.021,.025,.018,.016,.006],9)
  b.limb('#8b4f2e',[stalk[3],P(-.321,.053,.135),P(-.337,.124,.135),P(-.389,.16,.134)],[.023,.013,.009,.008],8)
  b.limb('#784126',[stalk[4],P(-.241,.081,.124),P(-.213,.127,.124),P(-.184,.14,.117),P(-.155,.154,.116)],[.019,.015,.011,.007,.003],7)
  for(const [x,y] of [[-.355,-.109],[-.318,-.126],[-.263,-.115],[-.236,-.101]]){
    b.limb('#67442c',[stalk[1],P(-.298,-.084,.139),P((x-.289)*.5,y+.012,.139),P(x,y,.143)],[.017,.014,.009,.002],7)
  }
  for(let j=0;j<12;j++){
    const x=r.range(-.014,.013),y=r.range(-.081,.054)
    const at=(v:number)=>-.31+.021*(1-cos((v+.023)*23))+x
    stripe(b,r.pick(['#9e6036','#482b27','#753831']),.159,[[at(y)-.002,y],[at(y+.012),y+.012],[at(y+.021)+.001,y+.021]],.00145)
  }
  // Roots run into the rockery in front of the foot of the tree.
  for(let j=0;j<38;j++){
    const x=r.range(-.364,-.225),y=r.range(-.12,-.102)
    const c=r.pick(['#6e8c41','#48673a','#95a649','#43624a'])
    b.rock(c,x,y,.145,.019,.012,.01,[0,0,r.range(-.2,.3)],-1)
    leaf(b,c,x,y,.154,r.range(-.014,.011),r.range(.012,.025),.004,.004)
    if(r.next()<.36)bloom(b,x,y+.013,.156,.007,r.pick(['#e99933','#ffeebe']))
  }
  const trunk=b.end(paint.detail('willow'),parent,'Knot and fork',false)!
  // Twig curtains follow scalloped lobes with distinct dark undersides.
  const tree=group(parent,'Willow')
  for(const [x,y,w,h] of [[-.365,.143,.088,.098],[-.328,.226,.117,.084],[-.336,.088,.064,.054],[-.275,.174,.126,.085],[-.207,.213,.11,.077],[-.188,.136,.067,.056],[-.141,.185,.068,.057]]){
    for(let j=0;j<15;j++){
      const n=j*2.395,x1=x+cos(n)*Math.sqrt(j/15)*w*.74,y1=y+sin(n)*Math.sqrt(j/15)*h*.78
      if(x1<-.391||y1>.258)continue
      const d=r.range(.39,.67)
      b.rock(rgb('#fff',clamp(.75+.37*sin(n)+r.range(-.21,.18),.28,1.31)),x1,y1,.119+.011*sin(n),w*d,h*d,.024,[0,0,r.range(-.81,.37)],0,.83)
    }
  }
  for(let j=0;j<81;j++){
    const a=r.range(-.394,-.101)
    const y=.148+.083*Math.sin((a+.389)*10.9)+r.range(-.029,.06)
    const span=.072+.069*Math.sin(8*(a+.612))**2
    let u=a,v=y
    const shade=r.range(.266,.964)
    const length=Math.floor(r.range(6,14))
    const z=.14+.025*r.next()
    const tip=r.range(-.007,.022)
    for(let i=1;i<=length;i++){
      const f=i/length
      const x=a+sin(5*f)*.009+f*tip,h=y-span*f
      if(x>-.391&&x<-.067&&v<.256){
        const value=shade*(.82+.86*r.next())+.18*f
        const c=rgb('#fff',value)
        if(j%3===0)b.bar(rgb(c,.61),P(u,v,z),P(x,h,z),.0011)
        leaf(b,c,u,v,z,(i%2?.005:-.008)+x-u,h-v-.008,.0045,.003)
      }
      u=x;v=h
    }
  }
  const leaves=b.end(paint.pieces.willow.mat,tree,'Layers of willow leaves',false)!
  return {trunk,leaves,tree}
}

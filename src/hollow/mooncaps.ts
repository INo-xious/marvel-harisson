import {Brush,P,rgb} from '../world/mesh'
import {TAU,random,mix} from '../geo'
import {footing,path,shore} from './path'
import type {CavernPaint} from './pigment'
import type {Vector3} from 'three'

const {PI,sin,cos,abs,sqrt}=Math
const colors=[
 ['#18577f','#187ca5','#4aded9','#99fff0','#5b759b'],
 ['#622777','#ad4985','#fb826b','#ffca90','#7d7091'],
 ['#3e337c','#7152af','#ac79fa','#ead8ff','#5e628c'],
 ['#93413f','#c85d54','#f3974d','#ffe59d','#906385'],
 ['#183e64','#2d609c','#5eaffb','#b1fcff','#566885']
]
// Height above the rim. Even a tilted crown keeps all its spots, folds and
// hanging threads on the same irregular profile.
const crown=[[0,.525],[.132,.52],[.326,.477],[.548,.381],[.776,.241],[.939,.117],[1,.051],[1.008,.014],[.983,-.021],[.823,-.027],[.591,-.013],[.357,-.046],[.21,-.106],[.1,-.177]]
// Both sides of the tide pool grow from the same family of profiles.
export function capBrushes(low:boolean,submerged=false){
 const dice=random(submerged?55166:241223),u=dice.range
 const shell=new Brush(),gill=new Brush(),wood=new Brush()
 const large=(x:number,y:number,z:number,h:number,R:number,style:number,ax=.1,az=.04)=>{
  const [dark,coat,belt,glow,stalk]=colors[style]
  const big=R>1.1,giant=R>2.81,N=low?(giant?34:big?18:11):giant?48:big?28:14
  const sx=R*u(-.23,.23),sz=R*u(-.16,.16)
  const X=x+sx,Y=y+h,Z=z+sz
  const lean=(a:number)=>ax*cos(a)+az*sin(a)
  const rim=(a:number)=>1+.028*sin(3*a+sx)+.018*cos(a*5+sz)+.014*sin(11*a+h)
  function cap(a:number,r:number,v:number){
   const f=r*rim(a),flute=.024*cos(a*5+R)+.009*cos(a*13)
   return P(X+R*f*cos(a),Y+R*(v+f*lean(a)+flute*r*r),Z+R*f*sin(a)*.951)
  }
  const tints=[dark,dark,coat,coat,coat,belt,glow,glow,belt,coat,belt,dark,stalk,stalk]
  const parts=big?crown.map((_,i)=>i):[0,2,4,6,8,10,13]
  for(let i=0;i<N;i++){
   const a=TAU*i/N,b=TAU*(i+1)/N
   const q=(a:number,j:number)=>cap(a,crown[j][0],crown[j][1])
   for(let k=1;k<parts.length;k++){
    const j=parts[k-1],l=parts[k]
    const material=j>=5&&j<8?gill:shell
    const factor=(j>=8?.47:.76)+.142*cos(a*11)
    if(j===0){
     material.face(q(a,j),q(b,l),q(a,l),null,dark,dark)
     continue
    }
    material.face(q(a,j),q(b,j),q(b,l),q(a,l),rgb(tints[j],factor),rgb(tints[l],factor),undefined,[i/N,j/9,(i+1)/N,l/9])
   }
   if(big||i%2===0){
    // Fine ribs radiate from the stem, then split near the lower lip.
    const inside=cap(a,.177,-.122),knee=cap(a+.024,.584,-.063),edge=cap(a,.98,-.023)
    const rib=cap(a+.051,.603,-.024)
    gill.face(inside,knee,rib,null,rgb(belt,.32),rgb(glow,.43))
    gill.face(rib,knee,edge,null,rgb(glow,.62),rgb(glow,.97))
    if(giant&&!low){
     gill.bar(rgb(glow,1.35),knee,edge,R*.0036)
     gill.bar(rgb(glow,1.24),knee,cap(a+.088,.975,-.038),R*.0027)
    }
   }
  }
  if(big){
   for(let j=0;j<(giant?79:28);j++){
    const a=u(0,TAU),r=sqrt(u(.009,.836)),i=crown.findIndex(([rr])=>rr>=r)
    const [low,yl]=crown[i-1],[high,yh]=crown[i],bump=(yh-yl)/(high-low)
    const v=mix(yl,yh,(r-low)/(high-low))
    const radius=R*u(.007,j%5?.027:.056)
    if(low&&j%3===1)continue
    const p=cap(a,r,v+.004)
    const normal=cap(a+.012,r,v).sub(p).cross(cap(a,r+.05,v+.05*bump).sub(p)).normalize()
    if(normal.y<0)normal.negate()
    const top=p.clone().addScaledVector(normal,.016*R)
    for(let i=0;i<6;i++){
     const at=(q:number)=>{
      const angle=TAU*q/6
      const delta=radius/R*cos(angle),turn=radius/R*sin(angle)/r
      return cap(a+turn,r+delta,v+delta*bump+.007)
     }
     gill.face(at(i),at(i+1),top,null,rgb(belt,.81),rgb(glow,1.37))
    }
   }
   for(let j=0;j<(giant?28:8);j++){
    const a=u(0,TAU),r=u(.688,.966)
    const tip=cap(a,r,-.046),length=R*u(.089,.669)
    const f=u(.009,.017)*R
    if(low&&j%3===1)continue
    const points=[tip]
    for(let i=1;i<6;i++){
     const spot=tip.clone().add(P(R*.014*sin(a+i*.779),-length*i/5,R*.018*cos(i*.451)))
     points.push(spot)
     if(!low&&i<5&&i%2===0)gill.rock(rgb(belt,1.12),spot.x,spot.y,spot.z,R*.006,R*.014,R*.006)
    }
    wood.limb('#5ab098',points,points.map((_,i)=>R*.005*(1-.117*i)),4)
    const p=points[5]
    gill.rock(rgb(glow,1.521),p.x,p.y,p.z,f,2.055*f,f,undefined,low?0:-1)
   }
  }
  // Sink the foot through the shoreline. A stem in the lake continues
  // all the way down past the submerged rock, even in a low reflection.
  const root=P(x,submerged?y-.968:Math.min(y-.273*R,y<.15?-2.94:y-.36),z)
  const trunk=[root,P(x-.089*sx,y+h*.212,z-.61*sz),P(x+sx*.19,y+h*.525,z+sz*.26),P(X,Y-.284*R,Z),P(X,Y+.044*R,Z)]
  wood.limb(stalk,trunk,(submerged?[.201,.192,.147,.156,.227]:[.382,.241,.118,.134,.222]).map(q=>q*R),big?15:8,.109,.21,.072)
  if(big){
   for(let i=0;i<12;i++){
    const a=i*TAU/12,t=R*u(.39,.896)
    if(!submerged)wood.limb(stalk,[P(x,y+h*.286,z),P(x+cos(a)*.221*R,y+.133*R,z+sin(a)*.221*R),P(x+cos(a)*t,y-.235*R,z+sin(a)*t)],[.078*R,.136*R,.016*R],low?4:7,.117,.176)
    if(!submerged&&!low&&i%2===0){
     const rig=(j:number,r:number)=>trunk[j].clone().add(P(R*r*cos(a+.036*j),0,R*r*sin(a+.036*j)))
     const threads=[rig(1,.219),rig(2,.123),rig(3,.147),rig(4,.182)]
     gill.limb(rgb(belt,.52),threads,[.001,.004,.009,.003].map(v=>R*v),4)
    }
   }
   const layers=[.157,.287,.413,.626,.814]
   for(let j=0;j<4;j++){
    const a=u(0,TAU)
    const base=trunk[1].clone().lerp(trunk[2],layers[j])
    // Bracket mushrooms grow from the centre of the same taper as
    // the parent. The inner end has to pierce even its narrowest flute.
    const dir=P(cos(a),0,sin(a))
    const radius=R*mix(.241,.118,layers[j])
    const seat=base.clone().addScaledVector(dir,.55*radius)
    const p=base.clone().addScaledVector(dir,1.154*radius)
    small(p,R*(.063+.061*dice.next()),style,false,seat)
   }
  }
 }
 // Low mushrooms have fewer sides, but the underside is still a separate
 // glowing surface so a seated view can look up under the cap.
 function small(p:Vector3,h:number,style:number,invisible=false,seat?:Vector3){
  const [dark,coat,belt,glow,stalk]=colors[style]
  const a=u(0,TAU),k=u(.183,.419),radius=h*u(.346,.814)
  if(invisible)return
  const c=p.clone().add(P(h*k*cos(a),h,h*k*sin(a)))
  const foot=seat??p.clone().add(P(0,-.215,0))
  if(seat)c.addScaledVector(p.clone().sub(seat).normalize(),h*.41)
  wood.limb(stalk,[foot,p.clone().lerp(c,.293),c.clone().lerp(p,-.094)],[h*.199,h*.161,h*.129],6,.023,.027)
  const point=(j:number,r:number,v:number)=>P(c.x+r*radius*cos(j*PI/4),c.y+radius*(v-.163*r*cos(j*PI/4-a)),c.z+r*radius*sin(j*PI/4))
  for(let j=0;j<8;j++){
   shell.face(point(j,.999,.03),point(j+1,.999,.03),point(j+1,.559,.531),point(j,.559,.531),belt,coat)
   shell.face(point(j,.559,.531),point(j+1,.559,.531),point(j,.001,.653),null,coat,dark)
   gill.face(point(j,.999,.061),point(j+1,.999,.061),point(j+1,.959,-.072),point(j,.959,-.072),glow,belt)
   gill.face(point(j,.959,-.072),point(j+1,.959,-.072),c,null,belt,glow)
  }
  const gem=point(1,.403,.604)
  if(!low)gill.rock(glow,gem.x,gem.y,gem.z,.113*radius,.059*radius,.097*radius)
 }
 return {shell,gill,wood,dice,u,large,small}
}
export function mooncaps(paint:CavernPaint){
 const low=paint.simple
 const {shell,gill,wood,dice,u,large,small}=capBrushes(low)
 const family:[number,number,number,number,number,number,number,number][]=[
  [-7.31,-.23,-5.849,8.563,5.159,0,-.064,.097],
  [-14.28,-.31,-3.82,12.58,6.393,2,.091,-.128],
  [9.117,-.37,-.619,6.576,4.254,1,.159,-.084],
  [13.44,-.28,-8.66,10.141,5.44,4,-.238,-.083],
  [6.128,-.123,-12.95,4.413,2.981,0,-.117,-.064],
  [-8.743,-.12,-17.474,6.336,3.857,1,.047,.134],
  [-5.407,-.261,-2.777,3.135,1.879,4,-.129,.222],
  [-9.779,-.053,-3.79,4.779,1.881,0,.112,.033],
  [-13.228,.03,5.574,4.497,2.587,2,.128,.066],
  [-15.282,1.018,3.506,1.495,1.199,1,.187,.055],
  [6.983,1.044,9.365,6.207,3.486,0,.112,.056],
  [-2.289,3.691,8.182,1.576,1.126,3,.14,-.112],
  [3.971,4.12,10.617,1.952,1.257,4,-.216,-.113],
  [-19.295,1.442,-7.942,2.311,1.661,3,.158,-.104],
  [-23.186,1.518,-10.818,1.795,1.624,1,.097,-.181],
  [-18.839,1.57,-5.478,1.251,.768,3,.217,-.129]
 ]
 for(const row of family)large(...row)
 const ground=(k:number)=>k>124?3:dice.pick([0,1,2,4])
 for(let i=3;i<165;i+=3){
  const s=i%2?1:-1
  const a=path[i]
  if((abs(a.length-shore)<2.9||i>=128)&&s>0)continue
  const center=footing(a,s*(a.width-.124),-.081)
  const H=u(.187,.619)
  for(let j=0;j<4;j++){
   // Scatter along the actual bank. No seed is placed in open air
   // on the outside of a bend or beyond the end of the path.
   const lateral=u(-.263,.263),rise=u(-.045,.007),along=u(-.188,.188)
   const p=center.clone().add(P(along*a.dx-lateral*.32*a.dz,rise,along*a.dz+lateral*.32*a.dx))
   small(p,H*(j===0?1:u(.31,.628)),ground(i),low&&j>1)
  }
 }
 wood.end(paint.shale,paint.scene,'Striated stems and roots',false)
 shell.end(paint.cap,paint.scene,'Mooncaps',false)
 gill.end(paint.light,paint.scene,'Gills and beads of dew',false)
}

export function outcrops(paint:CavernPaint){
 const r=random(622311),u=r.range
 const b=new Brush(),c=new Brush(),rim=new Brush()
 const hue=['#70f5ec','#5578fe','#a067e4','#50c4ea','#937ff5']
 function cluster(x:number,y:number,z:number,scale:number,k:number){
  for(let i=0;i<k;i++){
   const a=i*2.4,h=scale*(i===0?1:u(.11,.74)),w=h*u(.079,.157)
   const root=P(x+w*cos(a),y-w*.68,z+w*sin(a)),ink=r.pick(hue)
   const lean=i===0?.091:u(.21,.889)
   const spine=P(lean*cos(a),1,lean*sin(a)).normalize()
   const X=P().crossVectors(spine,P(0,0,1)).normalize(),Z=P().crossVectors(spine,X)
   const tip=root.clone().addScaledVector(spine,h),cut=u(.661,.861)
   const at=(j:number,f:number,radius:number)=>{
    const v=j*TAU/6
    return root.clone().addScaledVector(spine,h*f).addScaledVector(X,w*radius*cos(v)).addScaledVector(Z,w*radius*sin(v))
   }
   for(let j=0;j<6;j++){
    const m=at(j,cut,1),d=at(j+1,cut,1)
    const fac=u(.21,.94)
    c.face(at(j,0,.79),at(j+1,0,.79),d,m,rgb(ink,fac*.132),rgb(ink,fac))
    c.face(m,d,tip,null,rgb(ink,fac*.69),'#bce9fe')
    if(j%2===0&&(!paint.simple||i===0)){
     rim.bar(rgb(ink,1.127),m,tip,w*.023)
     if(i===0)rim.bar(rgb(ink,.736),at(j,.137,.816),m,w*.016)
    }
   }
  }
 }
 for(const [x,y,z,h] of [
  [-5.364,-.44,-22.11,12.11],[8.248,-.33,-18.77,9.678],[19.83,-.15,-6.816,13.496],
  [-1.047,-.179,-13.721,2.921],[-11.628,-.16,-7.38,7.283],[12.224,-.29,4.137,5.018],
  [5.042,-.22,7.033,1.889],[5.351,3.96,12.38,4.711],[-5.168,3.069,13.259,3.152],
  [-12.961,-.642,1.845,2.439],[-18.968,1.36,-8.958,2.771],[-22.873,1.355,-9.058,1.637],
  [-24.602,1.486,-1.51,2.857],[15.091,1.243,-17.796,15.281],[-28.391,1.001,-6.531,4.317]
 ])cluster(x,y,z,h,11)
 for(let i=0;i<27;i++){
  const a=u(-2.931,.591),x=23.161*cos(a),z=23.29*sin(a)-5.23
  if(abs(x)<3.3||x<-15&&z>-13)continue
  cluster(x,-.541,z,u(2.7,14.66),u(4,9))
 }
 for(let i=2;i<path.length-1;i++){
  const q=path[i],s=i%2?1:-1
  if((abs(q.length-shore)<2.48||i>=128)&&s>0)continue
  const p=footing(q,(q.width-.093)*s,-.077)
  if(i%10===4||i%13===1)cluster(p.x,p.y,p.z,u(.44,1.231),4)
  // Fronds bend away from the footpath. Lit tips pick up the cave colours.
  for(let j=0;j<11;j++){
   const a=u(0,TAU),h=u(.13,.704),size=h*u(.085,.21)
   const start=p.clone().add(P(u(-.18,.18),0,u(-.16,.16)))
   const right=P(cos(a)*size,0,-sin(a)*size)
   const mid=start.clone().add(P(sin(a)*h*.287,h*.587,cos(a)*h*.287))
   const tip=start.clone().add(P(sin(a)*h*.93,h*u(.587,1.24),cos(a)*h*.93))
   const color=i>123?'#ba9784':r.pick(['#51b5ae','#5791ab','#477b99','#7985ca'])
   if(paint.simple&&j%2===0)continue
   b.face(start,mid.clone().add(right),tip,mid.clone().sub(right),'#103547',color,P(0,1,0))
  }
 }
 // Mineral pools along the west wall. Delicate curled sprays and
 // spore bells are cut from the same facets as the tall crystals.
 for(let i=0;i<37;i++){
  const a=u(-1.76,1.234)
  const x=-21.361+3.731*cos(a),z=-7.056+2.975*sin(a)
  if(x< -20.1&&z> -6.86||z> -4.883)continue
  for(let j=0;j<(paint.simple?3:6);j++){
   const v=a+2.4319*j,r=u(.136,.384),h=u(.259,.822)
   const d=P(cos(v),0,sin(v)),s=P(-sin(v),0,cos(v))
   const root=P(x+r*d.x*.34,1.683,z+r*d.z*.34)
   const p=root.clone().addScaledVector(d,r*.38)
   p.y+=.56*h
   const tip=root.clone().addScaledVector(d,r*1.27)
   tip.y+=.91*h
   const col=j%2?'#ee946a':'#f4bc61'
   const p1=p.clone().addScaledVector(s,r*.327),p2=p.clone().addScaledVector(s,-r*.327)
   const ridge=p.clone().addScaledVector(d,.11*r)
   c.face(root,p1,tip,ridge,'#135969',col)
   c.face(root,ridge,tip,p2,'#175268','#54d9a7')
   if(j===0){
    const cap=tip.clone().add(P(d.x*.08,.31,d.z*.08))
    b.bar('#3b8271',tip,cap,.011)
    for(let v=0;v<6;v++){
     const u=TAU*v/6
     const c1=cap.clone().add(P(.059*cos(u),.061,.059*sin(u)))
     const c2=cap.clone().add(P(.053*cos(u+1),.062,.053*sin(u+1)))
     const high=cap.clone().add(P(.091*cos(u+.5),.136,.091*sin(u+.5)))
     rim.face(cap,c1,high,c2,'#a74072','#ffdab1')
    }
   }
  }
 }
 b.end(paint.shale,paint.scene,'Luminous last ferns',false)
 c.end(paint.prism,paint.scene,'Crystals in the basalt',false)
 rim.end(paint.light,paint.scene,'Prismatic edges',false)
}

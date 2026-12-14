import {fir} from './firs'
import {buttresses} from './undergrowth'
import * as T from 'three'
import {fork,crossesBore,segment,nearSeat,random,localXZ,boxEdge,path,noise,clamp,waterline,distance,height,houseEdge,houses,smooth,TAU,places,plans,toWorld} from '../geo'
import {type Trunk} from './land'
import {Brush,P,rgb,tiles} from './mesh'
import type {Painter} from './shade'

const {abs,sin,cos,PI,max,min,pow}=Math
const blue=['#204c46','#275746','#336644','#315f52','#386952']
const young=['#809e34','#6d9c3f','#76a84b','#a7bf43','#9db648']
const copper=['#c27631','#e18b35','#d35a26','#ecab3b']
const oldWood=['#573b37','#52323a','#603837','#674235','#5f3830']
// Trim the hanging fronds and grass without consuming another seeded draw
// or changing the older trees on either side of Lantern Bridge.
function glade(x:number,z:number){
 if(x>1.45||x< -15||z<4||z>16)return 0
 const trail=Math.min(segment(x,z,-.31,5.62,-4.6,7.6),segment(x,z,-4.6,7.6,-8,9.8))
 return Math.max(1-smooth(.48,1.41,trail),1-smooth(2.54,3.51,Math.hypot(x+9.34,z-10.37)))
}
export type Tree=Trunk & {h:number;kind:number;edge?:boolean}
export function locateTrees(){
 const out:Tree[]=[]
 const {range:u,pick}=random(194)
 function place(x:number,z:number,h:number,kind=0){
  out.push({x,z,h,kind,r:h/(kind===2?21:kind===1?14:16)})
 }
 // The framing branches are arranged by hand, followed by a less regular wood.
 for(const k of [
   [-3.18,18.64,11.55,1],[4.74,20.03,11.9],[10.67,15.1,9.5,1],[-1.28,12.84,9.08],
   [-4.28,10.51,10.3,1],[11.18,9.65,9.94,1],[-6.91,5.11,8.7,1],[14.83,5.87,7.75,1],
   [-9.5,11.18,7.22,3],[14.9,11.57,7.89],[9.54,17.26,11.2],[-5.8,21,12],[-3.78,16.11,6.77],
   [-1.09,-14.31,4.06],[-14.22,-4.49,6.97,1],[15.4,-18.82,5.62,3],
   [-21.81,-7.91,7.71,1],[15.8,12.2,7.3],[-20.36,5.07,7.93,3],
   [21.4,-8,7.18,1],[29.28,-8,6.22,1],[18.9,-18.6,7.2,3],[-11.54,-25.24,5.52],
   [9.41,-26.2,7.4,2],[-7.65,-32.54,10.4,2],[-27.74,-8.71,8.64,3]
 ] as number[][])place(k[0],k[1],k[2],k[3])
 for(let i=0;i<1120;i++){
  const x=u(-41,41),z=u(-47,32)
  if(waterline(x,z)<1.32||path(x,z)<1.47)continue
  if(x>-21&&x<21&&z<12&&z>-29)continue
  if(z>=10&&abs(x-1.4)<7)continue
  if(x>14&&z>2&&z<10&&x<26)continue
  if(z<-27&&x>-9&&x<12&&z>-40)continue
  if(houses.some(id=>houseEdge(id,x,z)<3.94))continue
  if(out.some(t=>distance(t.x,t.z,x,z)<u(2.7,4.8)))continue
  const h=u(5.4,11.48)
  place(x,z,h,pick([0,2,0,0,0,2,3,0,2]))
 }
 // A second line of trunks frames the hollow beyond the last bend. Keep
 // it independent of the seed for the trees between the houses.
 for(const [x,z,h,kind] of [
  [-3.87,25.66,9.82,1],[3.79,25.4,8.71,0],[8.03,23.64,9.82,2],
  [1.47,29.46,12.44,2],[-2.71,30.91,9.74,2],[6.77,29.11,11.03,0],
  [-6.62,28.53,10.71,2],[-.33,32.11,8.11,3],[4.57,32.08,7.11,2]
 ])out.push({x,z,h,kind,edge:true,r:h/(kind===2?21:kind===1?14:16)})
 // Let the beech frame the hollow without standing on the last stones.
 for(const tree of out)if(tree.x===-9.5&&tree.z===11.18){tree.x=-9.88;tree.z=13.859}
 return out
}
type Splits=[number,number,number,number]
const SPRAY:Splits=[.006,.507,.494,.991], HANG:Splits=[.505,.504,.995,.996], BUSH:Splits=[.006,.006,.494,.494], GRASS:Splits=[.507,.005,.996,.496]
function print(b:Brush,x:number,y:number,z:number,theta:number,span:number,h:number,out:number,colors:T.Color[],map:Splits,normal?:T.Vector3){
 const wi=span*.5,dx=wi*cos(theta),dz=wi*sin(theta),X=x+out*sin(theta),Z=z-out*cos(theta)
 b.face(P(x-dx,y,z-dz),P(x+dx,y,z+dz),P(X+dx,y+h,Z+dz),P(X-dx,y+h,Z-dz),colors[0],colors[1],normal||P(.45*sin(theta),.82,-.45*cos(theta)).normalize(),map)
}
export function wood(p:Painter,trees:Tree[]){
 const land=new T.Group();land.name='High canopy';p.scene.add(land)
 const trunks=tiles('Twisted trunks',p,'BARK',land,17)
 const boughs=tiles('Leaf mass',p,'MEADOW',land,16)
 const green=tiles('Wind in the willows',p,'LEAF',land,12,false)
 const {range:u,pick,next:r}=random(9207)
 const rim=random(7718)
 const root=P()
 function head(x:number,y:number,z:number,R:number,willow:boolean,autumn:boolean,detail:number){
  const col=rgb(pick(autumn?copper:young),u(.55,1.17))
  const base=rgb(pick(blue),u(.74,1.13)).lerp(col,.13)
  const bush=boughs.at(x,z)
  bush.rock(base.clone().lerp(col,.24),x,y,z,R*1.13,R*.77,R,[u(-.27,.24),u(0,6),u(-.22,.21)],detail?-1:0,.66)
  if(!detail){
   const B=green.at(x,z)
   for(let j=0;j<7;j++){
    const a=2.4*j,e=j/7
    const hue=base.clone().lerp(col,e)
    const X=x+R*cos(a)*.74,Y=y+R*(e-.29),Z=z+R*sin(a)*.78
    bush.rock(hue,X,Y,Z,R*.79,R*.54,R*.67,[0,-a,.08],0,.46)
    for(let k=0;k<2;k++){
     const angle=PI*.5+a+rim.range(-1.36,1.36)
     const L=R*rim.range(1.03,1.71)
     print(B,X,Y-.27*R,Z,angle,L,L*rim.range(.63,.96),L*rim.range(.67,.98),[rgb(hue,.53),rgb(hue,1.56)],SPRAY)
    }
   }
   return
  }
  const B=green.at(x,z)
  const turns=detail===2?20:10
  for(let i=0;i<turns;i++){
   const f=i/turns,a=i*2.4,R2=R*(1.12-.65*f),cx=x+cos(a)*R2*.82,cy=y+(f-.39)*R*1.22,cz=z+sin(a)*R2*.82
   const color=base.clone().lerp(col,clamp(.27+.79*f+u(-.23,.18)))
   const bright=rgb(color,1.3)
   bush.rock(color,cx,cy,cz,R*.47,R*.283,R*.42,[.23,-a,-.33],0,.64)
   const angle=-a+PI*.5
   for(let j=0;j<(detail===2?4:2);j++){
    const b=angle+u(-1.44,1.44),sz=R*u(.69,1.17)
    print(B,cx+sin(b)*R*.17,cy-.284*R,cz-cos(b)*R*.17,b,sz,sz*u(.36,.79),sz*u(.58,.94),[rgb(color,.53),rgb(bright,u(.8,1.47))],SPRAY)
   }
   if(willow&&f<.62){
    const N=detail===2?6:3
    for(let j=0;j<N;j++){
     const X=cx+u(-.55,.55)*R,Z=cz+u(-.53,.58)*R
     const cap=path(X,Z)<.85||Z>0&&X>.4&&X<8?3.9:1.28; const length=Math.min(R*u(.91,2.27),cy-height(X,Z)-cap)
     if(length<.45)continue
     let sx=X,sz=Z
     for(let k=0;k<3;k++){
      const F=k/3,h=length*.37
      const Y=cy+.03-k*length*.319
      const a=u(0,TAU),d=u(.07,.21)
      const end=rgb(color,u(1.08,1.86))
      const lift=(1-smooth(1.03,2.5,abs(sz-7.64)))*smooth(7.64,9.66,sx)*smooth(17.1,15.3,sx)
      const bottom=Y-h
      // Prune a window between the bench and the branch under the falls.
      // Keep the taller fringe, and the same seed stream for later trees.
      const window=sx<-18&&sx>-22?1-smooth(.94,1.51,distance(sx,sz,-20.22,-4.04)):0
      const skirt=Math.max(Math.abs(sx)-27,sz-18,-sz-35)
      const edge=skirt>0?smooth(0,2.5,skirt)*max(0,height(sx,sz)+2.38-bottom):0
      const clipped=bottom+edge+lift*max(0,4.12-bottom)+window*max(0,2.91-bottom)+glade(sx,sz)*max(0,3.48-bottom)
      // Open one window through the fringe below the fork of the old tree.
      let trim=0
      if(sx>-20&&sx< -6&&sz> -37&&sz< -27){
       const [u,v]=localXZ('tree',sx,sz)
       const gap=(1-smooth(1.62,2.57,abs(u-.21)))*smooth(-.83,.29,v)
       trim=gap*max(0,11.69+.15*sin(sx*1.37+sz*2.15)-clipped)
      }
      const len=h-(clipped+trim-bottom)
      const w=R*u(.137,.31)
      if(len>.04)print(B,sx-d*sin(a),clipped+trim,sz+d*cos(a),a,w,len,d,[end,rgb(color,.96)],HANG,P(.18*cos(a),.54,.2*sin(a)).normalize())
      sx-=d*sin(a);sz+=d*cos(a)
     }
    }
   }
  }
 }
 function trunk(tree:Tree){
  const {x,z,r:R,h,kind}=tree,y=height(x,z)-.27
  const detail=(abs(x)>32||z<-40||z>27)?0:(z>3&&abs(x)<14||kind===1||kind===3?2:1)
  const bark=rgb(pick(oldWood),u(.75,1.32)),W=trunks.at(x,z)
  const rad=u(0,TAU),X=cos(rad)*R,Z=sin(rad)*R
  root.set(x,y,z)
  const mid=P(x+X*.84,y+h*.36,z+Z*.84)
  const tip=P(x+X*.43,y+h*.71,z+Z*.43)
  const start=W.pos.length,sides=detail===2?13:7
  W.limb(bark,[root,P(x-X*.22,y+h*.12,z-Z*.22),mid,tip],[R*1.77,R,.85*R,R*.29],sides,.15,.17,.14)
  // The downhill side of a twisting buttress can clear steep ground
  // even if the centre is buried. Seat each foot below its own slope.
  for(let i=start;i<start+3*sides;i+=3)W.pos[i+1]=min(W.pos[i+1],height(W.pos[i],W.pos[i+2])-.17)
  if(detail){
   const hero=x===-21.81||x===11.18||x===-14.22
   const hand=hero||tree.edge||x===-27.74||z>21.5
   for(let i=0;i<8;i++){
    const a=rad+i*2.4,l=R*u(2.68,5.23),X=x+cos(a)*l,Z=z+sin(a)*l
    if(path(X,Z)<-.6)continue
    const tint=rgb(bark,u(.77,1.22)),rise=R*u(2.66,4.94)
    if(!hand)W.limb(tint,[P(x,y+rise,z),P(x+R*cos(a),y+R*1.11,z+R*sin(a)),P(x+.6*l*cos(a+.22),height(x+.6*l*cos(a+.22),z+.6*l*sin(a+.22))+.097,z+.6*l*sin(a+.22)),P(X,height(X,Z)-.18,Z)],[R*.42,R*.5,R*.27,.03],7)
   }
   if(hand)buttresses(W,bark,x,z,R,rad,hero)
  }
  if(kind===2){
   const swatches=Array.from({length:6},(_,i)=>rgb(pick(blue),.72+.52*i/6))
   fir(W,boughs.at(x,z),detail||x<37&&z<-5&&z>-34?green.at(x,z):undefined,mid,tip,y,h,bark,swatches)
   return
  }
  for(let j=0;j<(detail?7:5);j++){
   const a=j*2.4+rad,len=h*(j===0?.059:u(.17,.35)),cx=mid.x+len*cos(a),cy=y+h*(j===0?.94:u(.58,.89)),cz=mid.z+len*sin(a)
   if(detail){
    const elbow=P(x+len*.57*cos(a),cy-h*u(.134,.23),z+len*.57*sin(a))
    W.limb(bark,[mid,P().lerpVectors(mid,elbow,.55).add(P(.16,-.17,.11)),elbow,P(cx,cy,cz)],[R*.69,R*.53,R*.41,.096*R],detail===2?9:6,.105)
    if(detail===2)W.limb(bark,[elbow,P(cx+X,cy-.67,cz+Z),P(cx+X*1.44,cy+.084,cz+Z*1.44)],[R*.33,.13,.02],6)
   }
   head(cx,cy,cz,h*u(.185,.273),kind===1,kind===3,detail)
  }
 }
 for(const tree of trees)if(!tree.edge)trunk(tree)
 // Each limb of the elder has a painted tip in Blender. Draw crowns at the
 // sockets, with old gold catching the light at the very top of the tree.
 for(const [key,point] of Object.entries(plans.tree.anchors||{})){
  if(!key.startsWith('Canopy_'))continue
  const [x,y,z]=toWorld('tree',point)
  const top=point[1]>11
  head(x,y,z,top?2.32:2.01,!top,top,top?1:2)
 }
 for(const tree of trees)if(tree.edge)trunk(tree)
 trunks.finish();boughs.finish();green.finish(51,28)
 return land
}
export function meadows(p:Painter){
 const env=new T.Group();env.name='Riverside garden';p.scene.add(env)
 const {range:u,pick,next:r}=random(380601)
 const ground=tiles('Clovers',p,'MEADOW',env,9,false)
 const shrubs=tiles('Scrub',p,'LEAF',env,12,false)
 const blooms=tiles('Wildflowers',p,'MEADOW',env,11,false)
 const pigments=['#e1b12b','#ffb221','#fff4c9','#fff0bc','#ca9ad8','#9782dc','#f56937']
 const a=P(),b=P(),c=P(),d=P(),e=P(0,1,0)
 function petals(x:number,y:number,z:number,h:number,k:number){
  const B=blooms.at(x,z),dx=u(-.16,.16)*h,dz=u(-.16,.16)*h
  B.face(a.set(x-.01,y,z),b.set(x+.01,y,z),c.set(x+dx,y+h,z+dz),null,'#6c9430','#7c9d48',e)
  if(k===4||k===5){
   for(let i=0;i<9;i++){
    const f=.51+.061*i,t=i*2.4
    B.rock(rgb(pigments[k],u(.81,1.44)),x+dx*f+.013*cos(t),y+h*f,z+dz*f+.013*sin(t),.042-.002*i,.049-.002*i,.041-.002*i)
   }
  }else{
   x+=dx;y+=h;z+=dz
   const U=u(0,TAU),H=u(.042,.087)
   const NX=sin(U)*.57,NZ=cos(U)*.57
   for(let k0=0;k0<5;k0++){
    const w=k0*1.2566+U,xx=cos(w),zz=sin(w),hh=NX*xx+NZ*zz
    B.face(a.set(x,y,z),b.set(x+(xx*.67+zz*.45)*H,y+hh*H,z+(zz*.67-xx*.45)*H),c.set(x+xx*H,y+(.31+hh)*H,z+zz*H),d.set(x+(xx*.68-zz*.42)*H,y+hh*H,z+(zz*.68+xx*.42)*H),pigments[k],rgb(pigments[k],1.41),e)
   }
   B.rock('#ffc22b',x,y+.011,z,.027,.026,.027)
  }
 }
 for(let i=0;i<35600;i++){
  const x=u(-32,32),z=u(-39,23),edge=path(x,z)
  if(edge<-.36)continue
  const water=waterline(x,z),near=abs(x)<20&&z>-18
  if(water<.36||(!near&&r()<.51))continue
  if(z<0&&boxEdge(...localXZ("cottage",x,z),[-1.25,-.2,3.5,2.03])<.2)continue
  if(z<0&&houses.some(id=>houseEdge(id,x,z)<.47))continue
  if(x<-17&&x>-21&&boxEdge(...nearSeat(x,z),[-1.13,-.38,1.13,.39])<.38)continue
  const v=noise(x*.61,z*.59),w=noise(x*1.54,z*1.56),density=.57+.38*w+.48*v
  if(density<.2)continue
  const y=crossesBore(x,z)?0:height(x,z,edge)-.026
  const landing=abs(x-24.47)<1.04&&z>-19.36&&z<-17.88
  // Keep the near bank low along the little opening facing Moth's jetty.
  const gap=abs(x-2.7)<2&&abs(z-5.58)<2?1-smooth(.94,1.91,Math.hypot(x-2.7,z-5.58)):0
  const passage=1-.87*glade(x,z)
  const H=passage*u(.135,.412)*smooth(-.36,.18,edge)*clamp(.63+.48*density,.35,1.3)*(landing?.014:1-.24*gap)
  const light=rgb(pick(young),u(.96,1.44)).lerp(rgb('#e1d374'),clamp(.38*v+.21*w))
  const base=rgb(pick(blue),u(.66,.88)).lerp(light,.31)
  const l=shrubs.at(x,z)
  if(edge>.48&&water>.6&&r()<.033&&density>.62&&boxEdge(...localXZ("library",x,z),[1.03,-.49,5.73,2.86])>.3){
   const trim=passage*(.17+.83*smooth(.51,1.37,Math.hypot(x-fork.x,z-fork.z)))
   const R=u(.34,.91)*(1-.59*gap)*trim,n=u(0,TAU)
   const col=rgb(pick(blue),u(.84,1.04))
   const sunny=col.clone().lerp(light,.48)
   for(let j=0;j<9;j++){
    const t=j*2.4+n,m=R*(.25+.067*j)
    const X=x+cos(t)*m,Y=y+R*.84-m*.62,Z=z+sin(t)*m
    ground.at(x,z).rock(rgb(col,u(.63,1.23)),X,Y,Z,m*.71,R*.5,m*.71,undefined,0,.72)
    for(let g=0;g<3;g++)print(l,X,Y-.23*R,Z,t+g*2.11,R*u(.81,1.33),R*u(.38,.97),R*.42,[col,rgb(sunny,u(.76,1.35))],SPRAY)
   }
  }
  if(edge>.16){
   const reed=water<.79
   const L=H*(reed?2.24:1.26)
   for(let j=0;j<2;j++)print(l,x,y-.043,z,u(0,PI)+PI*j/2,L*u(1.21,2.16),L,.04,[base,light],GRASS)
   if(reed&&r()<.26){
    const B=ground.at(x,z)
    B.face(a.set(x-.014,y,z),b.set(x+.013,y,z),c.set(x+.04,y+H*2.8,z),d.set(x+.026,y+H*2.8,z),'#66813e','#c0a554',e)
    B.rock('#874733',x+.034,y+H*2.7,z,.033,.129,.031)
   }
  }
  if(near){
   const B=ground.at(x,z)
   for(let j=0;j<6;j++){
    const t=u(0,TAU),h=H*u(.57,1.25),X=x+u(-.15,.15),Z=z+u(-.15,.15)
    const lean=u(.14,.91)*h
    B.face(a.set(X-.029,y,Z-.013),b.set(X+.03,y,Z+.013),c.set(X+cos(t)*lean,y+h,Z+sin(t)*lean),null,base,light,e.set(.48*cos(t),.9,.48*sin(t)))
   }
  }
  if(r()<.079&&edge>.13&&water>.42&&density>.45){
   const k=Math.floor(clamp(.47+.51*noise(.213*x,.19*z)+u(-.11,.14))*6.995)
   for(let j=0;j<3;j++)petals(x+u(-.13,.12),y,z+u(-.11,.13),H+u(.061,.238),k)
  }
 }
 ground.finish(25,9);shrubs.finish(36,14);blooms.finish(25,8)
 return env
}
